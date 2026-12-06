from __future__ import annotations

import asyncio
import base64
import json
import re
import time
from dataclasses import dataclass
from typing import Any, AsyncIterator, Dict, List, Optional, Tuple

import httpx
from google import genai
from google.genai import types

from app.core.config import get_settings
from app.core.logging import logger
from app.schemas.chat import ChatUICommand


SUPPORTED_GEMINI_MODELS: List[str] = [
    "gemini-4-hydrogen",
    "gemini-3.5-flash-lite",
    "gemini-4-neon",
    "gemini-4-argon",
]

ALLOWED_LAYOUT_MODES = {
    "executive_grid",
    "split_focus",
    "triage_command",
    "compact_stream",
    "accessible_linear",
}


def normalize_gemini_model(model_name: Optional[str], default: str = "gemini-4-hydrogen") -> str:
    """Resolve current Gemini model tier, replacing deprecated legacy IDs cleanly."""
    candidate = (model_name or "").strip()
    if not candidate:
        return default
    lower = candidate.lower()
    if lower.startswith(("gemini-1.", "gemini-2.0", "gemini-2.5")):
        return "gemini-4-hydrogen"
    if candidate in SUPPORTED_GEMINI_MODELS:
        return candidate
    return candidate


@dataclass
class AIStatus:
    configured_provider: str
    active_mode: str  # "llm" | "deterministic_fallback"
    model: str
    has_api_key: bool
    status_message: str


@dataclass
class ChatGenerationResult:
    reply: str
    model_name: str
    ai_mode: str  # "llm" | "deterministic_fallback"
    ui_commands: List[ChatUICommand]
    latency_ms: float


class ProviderIndependentLLM:
    """Provider-independent LLM gateway with official Google GenAI SDK & deterministic fallback."""

    def __init__(self) -> None:
        self.settings = get_settings()

    def get_status(
        self,
        override_provider: Optional[str] = None,
        override_model: Optional[str] = None,
    ) -> AIStatus:
        provider = (override_provider or self.settings.llm_provider or "deterministic").lower()
        if provider == "auto":
            if self.settings.google_api_key:
                provider = "gemini"
            elif self.settings.openai_api_key:
                provider = "openai"
            elif self.settings.anthropic_api_key:
                provider = "anthropic"
            else:
                provider = "deterministic"

        if provider == "gemini" and self.settings.google_api_key:
            model = normalize_gemini_model(
                override_model or self.settings.gemini_model,
                default="gemini-4-hydrogen",
            )
            return AIStatus(
                configured_provider="gemini",
                active_mode="llm",
                model=model,
                has_api_key=True,
                status_message=f"Google Gemini ({model}) live AI reasoning & chat active",
            )
        if provider == "openai" and self.settings.openai_api_key:
            return AIStatus(
                configured_provider="openai",
                active_mode="llm",
                model=self.settings.llm_model or "gpt-4o-mini",
                has_api_key=True,
                status_message="OpenAI structured JSON reasoning active",
            )
        if provider == "anthropic" and self.settings.anthropic_api_key:
            return AIStatus(
                configured_provider="anthropic",
                active_mode="llm",
                model=self.settings.llm_model or "claude-3-5-sonnet-latest",
                has_api_key=True,
                status_message="Anthropic Claude structured reasoning active",
            )
        if provider == "ollama":
            return AIStatus(
                configured_provider="ollama",
                active_mode="llm",
                model=self.settings.llm_model or "llama3.1",
                has_api_key=False,
                status_message=f"Ollama local endpoint configured ({self.settings.ollama_base_url})",
            )

        reason = (
            "No external LLM API key configured; running workspace-grounded deterministic AI & intent engine"
            if provider != "deterministic"
            else "Deterministic rule-and-telemetry engine active (add GOOGLE_API_KEY in .env to enable live Gemini)"
        )
        return AIStatus(
            configured_provider=provider,
            active_mode="deterministic_fallback",
            model="webmorph-deterministic-v1",
            has_api_key=bool(self.settings.google_api_key),
            status_message=reason,
        )

    async def extract_intent_json(
        self,
        prompt: str,
        override_provider: Optional[str] = None,
        override_model: Optional[str] = None,
    ) -> tuple[Optional[Dict[str, Any]], AIStatus]:
        """Attempt structured JSON extraction via configured LLM provider."""
        status = self.get_status(override_provider=override_provider, override_model=override_model)
        if status.active_mode != "llm":
            return None, status

        system_prompt = (
            "You are the WebMorph Intent Understanding Engine. "
            "Classify the user's workspace objective strictly into one of: "
            "financial_investigation, sales_analysis, project_management, incident_monitoring, executive_overview. "
            "Return ONLY valid JSON with keys: intent_category, workspace_title, entities "
            "(object with metrics, dimensions, filters, targets, focus_keywords), "
            "time_range (string or null), constraints (array of strings), "
            "priority (low|medium|high|critical), required_components (array from allowed registry: "
            "kpi_grid, line_chart, bar_chart, pie_chart, data_table, search_panel, filter_bar, "
            "timeline, transaction_list, comparison_panel, analytics_widget, detail_panel, "
            "action_panel, notification_banner, insight_card), expected_workflow (array of short step titles), "
            "confidence (0..1), reasoning."
        )

        try:
            if status.configured_provider == "gemini":
                client = genai.Client(api_key=self.settings.google_api_key)
                response = await client.aio.models.generate_content(
                    model=status.model,
                    contents=f"User objective: {prompt}",
                    config=types.GenerateContentConfig(
                        system_instruction=system_prompt,
                        temperature=self.settings.llm_temperature,
                        response_mime_type="application/json",
                    ),
                )
                return _parse_json_block(response.text or "{}"), status

            async with httpx.AsyncClient(timeout=self.settings.llm_timeout_seconds) as client:
                if status.configured_provider == "openai":
                    resp = await client.post(
                        "https://api.openai.com/v1/chat/completions",
                        headers={
                            "Authorization": f"Bearer {self.settings.openai_api_key}",
                            "Content-Type": "application/json",
                        },
                        json={
                            "model": status.model,
                            "temperature": self.settings.llm_temperature,
                            "response_format": {"type": "json_object"},
                            "messages": [
                                {"role": "system", "content": system_prompt},
                                {"role": "user", "content": prompt},
                            ],
                        },
                    )
                    resp.raise_for_status()
                    content = resp.json()["choices"][0]["message"]["content"]
                    return json.loads(content), status

                if status.configured_provider == "anthropic":
                    resp = await client.post(
                        "https://api.anthropic.com/v1/messages",
                        headers={
                            "x-api-key": self.settings.anthropic_api_key,
                            "anthropic-version": "2023-06-01",
                            "content-type": "application/json",
                        },
                        json={
                            "model": status.model,
                            "max_tokens": 900,
                            "temperature": self.settings.llm_temperature,
                            "system": system_prompt,
                            "messages": [{"role": "user", "content": prompt}],
                        },
                    )
                    resp.raise_for_status()
                    text = resp.json()["content"][0]["text"]
                    return _parse_json_block(text), status

                if status.configured_provider == "ollama":
                    resp = await client.post(
                        f"{self.settings.ollama_base_url.rstrip('/')}/api/chat",
                        json={
                            "model": status.model,
                            "stream": False,
                            "format": "json",
                            "messages": [
                                {"role": "system", "content": system_prompt},
                                {"role": "user", "content": prompt},
                            ],
                        },
                    )
                    resp.raise_for_status()
                    text = resp.json()["message"]["content"]
                    return _parse_json_block(text), status

        except Exception as exc:
            logger.warning("LLM provider %s unavailable (%s); activating deterministic fallback", status.configured_provider, exc)
            fallback_status = AIStatus(
                configured_provider=status.configured_provider,
                active_mode="deterministic_fallback",
                model="webmorph-deterministic-v1",
                has_api_key=status.has_api_key,
                status_message=f"Provider '{status.configured_provider}' unreachable; safely switched to deterministic fallback",
            )
            return None, fallback_status

        return None, status

    def _prepare_chat_payload(
        self,
        *,
        user_message: str,
        workspace_title: str,
        objective: str,
        intent_category: str,
        layout_mode: str,
        explanation_summary: str,
        dataset_snapshot: Dict[str, Any],
        history_messages: List[Dict[str, str]],
        override_provider: Optional[str] = None,
        override_model: Optional[str] = None,
        focused_context: Optional[Dict[str, Any]] = None,
    ) -> Tuple[str, List[types.Tool], List[types.Content], AIStatus]:
        effective_provider = override_provider
        if (effective_provider in (None, "auto", "")) and self.settings.google_api_key:
            effective_provider = "gemini"

        status = self.get_status(override_provider=effective_provider, override_model=override_model)
        system_instruction = _build_workspace_chat_system_prompt(
            workspace_title=workspace_title,
            objective=objective,
            intent_category=intent_category,
            layout_mode=layout_mode,
            explanation_summary=explanation_summary,
            dataset_snapshot=dataset_snapshot,
            focused_context=focused_context,
        )
        tools = [
            types.Tool(
                function_declarations=[
                    types.FunctionDeclaration(
                        name="morph_workspace",
                        description="Reconfigure the entire WebMorph workspace around a new operational objective.",
                        parameters_json_schema={
                            "type": "object",
                            "properties": {
                                "objective": {"type": "string", "description": "Natural-language objective to morph into."},
                                "layout_mode": {
                                    "type": "string",
                                    "enum": sorted(ALLOWED_LAYOUT_MODES),
                                },
                            },
                            "required": ["objective"],
                        },
                    ),
                    types.FunctionDeclaration(
                        name="customize_layout",
                        description="Switch the current workspace grid topology without changing the dataset.",
                        parameters_json_schema={
                            "type": "object",
                            "properties": {
                                "layout_mode": {
                                    "type": "string",
                                    "enum": sorted(ALLOWED_LAYOUT_MODES),
                                }
                            },
                            "required": ["layout_mode"],
                        },
                    ),
                    types.FunctionDeclaration(
                        name="filter_workspace",
                        description="Filter records and charts across the workspace by keyword or field value.",
                        parameters_json_schema={
                            "type": "object",
                            "properties": {
                                "query": {"type": "string", "description": "Search text to apply across tables and lists."},
                                "field": {"type": "string", "description": "Optional column key."},
                                "value": {"type": "string", "description": "Optional value to isolate."},
                            },
                        },
                    ),
                    types.FunctionDeclaration(
                        name="execute_workspace_action",
                        description="Run an available workspace action ID from dataset actions.",
                        parameters_json_schema={
                            "type": "object",
                            "properties": {
                                "action_id": {"type": "string"},
                            },
                            "required": ["action_id"],
                        },
                    ),
                ]
            )
        ]

        contents: List[types.Content] = []
        for turn in history_messages[-8:]:
            role = "model" if turn.get("role") == "assistant" else "user"
            contents.append(
                types.Content(
                    role=role,
                    parts=[types.Part.from_text(text=str(turn.get("content", "")))],
                )
            )
        contents.append(
            types.Content(
                role="user",
                parts=[types.Part.from_text(text=user_message)],
            )
        )
        return system_instruction, tools, contents, status

    async def chat_with_workspace(
        self,
        *,
        user_message: str,
        workspace_title: str,
        objective: str,
        intent_category: str,
        layout_mode: str,
        explanation_summary: str,
        dataset_snapshot: Dict[str, Any],
        history_messages: List[Dict[str, str]],
        override_provider: Optional[str] = None,
        override_model: Optional[str] = None,
        focused_context: Optional[Dict[str, Any]] = None,
    ) -> ChatGenerationResult:
        """Conversational Gemini Co-Pilot grounded in the live workspace telemetry & UI tools."""
        started = time.perf_counter()
        system_instruction, tools, contents, status = self._prepare_chat_payload(
            user_message=user_message,
            workspace_title=workspace_title,
            objective=objective,
            intent_category=intent_category,
            layout_mode=layout_mode,
            explanation_summary=explanation_summary,
            dataset_snapshot=dataset_snapshot,
            history_messages=history_messages,
            override_provider=override_provider,
            override_model=override_model,
            focused_context=focused_context,
        )

        if status.active_mode == "llm" and status.configured_provider == "gemini":
            try:
                client = genai.Client(api_key=self.settings.google_api_key)
                response = await client.aio.models.generate_content(
                    model=status.model,
                    contents=contents,
                    config=types.GenerateContentConfig(
                        system_instruction=system_instruction,
                        temperature=0.25,
                        max_output_tokens=700,
                        tools=tools,
                    ),
                )

                commands = _extract_tool_commands(response)
                reply_text = (response.text or "").strip()
                if not reply_text and commands:
                    labels = ", ".join(cmd.label for cmd in commands)
                    reply_text = f"Applied workspace updates ({labels}) based on your request."
                elif not reply_text:
                    reply_text = "Analyzed your active workspace telemetry. Let me know if you want to filter records or morph the layout."

                return ChatGenerationResult(
                    reply=reply_text,
                    model_name=status.model,
                    ai_mode="llm",
                    ui_commands=commands,
                    latency_ms=round((time.perf_counter() - started) * 1000.0, 2),
                )
            except Exception as exc:
                logger.warning("Gemini chat failed (%s); falling back to workspace-grounded co-pilot", exc)

        # Deterministic workspace-grounded fallback (works 100% offline with zero external keys)
        reply_text, commands = _deterministic_workspace_chat(
            user_message=user_message,
            workspace_title=workspace_title,
            intent_category=intent_category,
            layout_mode=layout_mode,
            dataset_snapshot=dataset_snapshot,
            focused_context=focused_context,
        )
        return ChatGenerationResult(
            reply=reply_text,
            model_name="webmorph-copilot-v1",
            ai_mode="deterministic_fallback",
            ui_commands=commands,
            latency_ms=round((time.perf_counter() - started) * 1000.0, 2),
        )

    async def stream_chat_with_workspace(
        self,
        *,
        user_message: str,
        workspace_title: str,
        objective: str,
        intent_category: str,
        layout_mode: str,
        explanation_summary: str,
        dataset_snapshot: Dict[str, Any],
        history_messages: List[Dict[str, str]],
        override_provider: Optional[str] = None,
        override_model: Optional[str] = None,
        focused_context: Optional[Dict[str, Any]] = None,
    ) -> AsyncIterator[Dict[str, Any]]:
        """Stream incremental text chunks followed by the final ChatGenerationResult."""
        started = time.perf_counter()
        system_instruction, tools, contents, status = self._prepare_chat_payload(
            user_message=user_message,
            workspace_title=workspace_title,
            objective=objective,
            intent_category=intent_category,
            layout_mode=layout_mode,
            explanation_summary=explanation_summary,
            dataset_snapshot=dataset_snapshot,
            history_messages=history_messages,
            override_provider=override_provider,
            override_model=override_model,
            focused_context=focused_context,
        )

        if status.active_mode == "llm" and status.configured_provider == "gemini":
            try:
                client = genai.Client(api_key=self.settings.google_api_key)
                stream = await client.aio.models.generate_content_stream(
                    model=status.model,
                    contents=contents,
                    config=types.GenerateContentConfig(
                        system_instruction=system_instruction,
                        temperature=0.25,
                        max_output_tokens=700,
                        tools=tools,
                    ),
                )
                collected_text = ""
                commands: List[ChatUICommand] = []
                async for chunk in stream:
                    chunk_cmds = _extract_tool_commands(chunk)
                    if chunk_cmds:
                        commands.extend(chunk_cmds)
                    chunk_txt = getattr(chunk, "text", None) or ""
                    if chunk_txt:
                        collected_text += chunk_txt
                        yield {"type": "delta", "text": chunk_txt}

                reply_text = collected_text.strip()
                if not reply_text and commands:
                    labels = ", ".join(cmd.label for cmd in commands)
                    reply_text = f"Applied workspace updates ({labels}) based on your request."
                    yield {"type": "delta", "text": reply_text}
                elif not reply_text:
                    reply_text = "Analyzed your active workspace telemetry."
                    yield {"type": "delta", "text": reply_text}

                yield {
                    "type": "final",
                    "result": ChatGenerationResult(
                        reply=reply_text,
                        model_name=status.model,
                        ai_mode="llm",
                        ui_commands=commands,
                        latency_ms=round((time.perf_counter() - started) * 1000.0, 2),
                    ),
                }
                return
            except Exception as exc:
                logger.warning("Gemini streaming failed (%s); streaming deterministic fallback", exc)

        reply_text, commands = _deterministic_workspace_chat(
            user_message=user_message,
            workspace_title=workspace_title,
            intent_category=intent_category,
            layout_mode=layout_mode,
            dataset_snapshot=dataset_snapshot,
            focused_context=focused_context,
        )
        words = reply_text.split(" ")
        step = 4
        for idx in range(0, len(words), step):
            piece = " ".join(words[idx : idx + step])
            if idx + step < len(words):
                piece += " "
            yield {"type": "delta", "text": piece}
            await asyncio.sleep(0.012)

        yield {
            "type": "final",
            "result": ChatGenerationResult(
                reply=reply_text,
                model_name="webmorph-copilot-v1",
                ai_mode="deterministic_fallback",
                ui_commands=commands,
                latency_ms=round((time.perf_counter() - started) * 1000.0, 2),
            ),
        }

    async def synthesize_speech(self, text: str) -> Tuple[str, Optional[str], Optional[str]]:
        """Optional Gemini 3.8 TTS synthesis returning (mode, mime_type, base64_audio)."""
        if not self.settings.google_api_key:
            return "browser_fallback", None, None

        try:
            client = genai.Client(api_key=self.settings.google_api_key)
            response = await client.aio.models.generate_content(
                model="gemini-3.8-flash-tts",
                contents=text[:900],
                config=types.GenerateContentConfig(
                    response_modalities=["AUDIO"],
                ),
            )
            candidates = getattr(response, "candidates", None) or []
            for cand in candidates:
                content = getattr(cand, "content", None)
                for part in getattr(content, "parts", None) or []:
                    inline = getattr(part, "inline_data", None)
                    if inline and getattr(inline, "data", None):
                        raw = inline.data
                        encoded = base64.b64encode(raw).decode("ascii") if isinstance(raw, (bytes, bytearray)) else str(raw)
                        mime = getattr(inline, "mime_type", None) or "audio/wav"
                        return "gemini_tts", mime, encoded
        except Exception as exc:
            logger.debug("Gemini TTS unavailable (%s); using browser speech synthesis", exc)

        return "browser_fallback", None, None


def _build_workspace_chat_system_prompt(
    *,
    workspace_title: str,
    objective: str,
    intent_category: str,
    layout_mode: str,
    explanation_summary: str,
    dataset_snapshot: Dict[str, Any],
    focused_context: Optional[Dict[str, Any]],
) -> str:
    compact_snapshot = {
        "kpis": dataset_snapshot.get("kpis", [])[:6],
        "insights": dataset_snapshot.get("insights", [])[:4],
        "actions": [
            {"id": a.get("id"), "label": a.get("label"), "executed": a.get("executed")}
            for a in (dataset_snapshot.get("actions") or [])[:6]
        ],
        "records_sample": (dataset_snapshot.get("records") or [])[:12],
    }
    for extra_key in (
        "failure_distribution",
        "regional_comparison",
        "workload_by_squad",
        "service_health",
        "category_breakdown",
    ):
        if extra_key in dataset_snapshot:
            compact_snapshot[extra_key] = dataset_snapshot[extra_key][:8]

    focus_line = f"\nUser currently selected/focused UI element: {json.dumps(focused_context)}" if focused_context else ""

    return (
        "You are WebMorph AI Co-Pilot powered by Gemini. Be concise, analytical, and directly grounded in the workspace telemetry below.\n"
        f"Active Workspace: {workspace_title} (category={intent_category}, layout={layout_mode})\n"
        f"Current Objective: {objective}\n"
        f"Adaptive Summary: {explanation_summary}{focus_line}\n\n"
        f"Live Telemetry JSON:\n{json.dumps(compact_snapshot, default=str)}\n\n"
        "Use concrete numbers from the telemetry when answering. If the user asks to focus on a slice, switch layout, morph to a new topic, or execute a workflow action, invoke the matching tool."
    )


def _extract_tool_commands(response: Any) -> List[ChatUICommand]:
    commands: List[ChatUICommand] = []
    fcs = getattr(response, "function_calls", None) or []
    for fc in fcs:
        name = getattr(fc, "name", "")
        args = dict(getattr(fc, "args", None) or {})
        if name == "morph_workspace" and args.get("objective"):
            layout = args.get("layout_mode") if args.get("layout_mode") in ALLOWED_LAYOUT_MODES else None
            commands.append(
                ChatUICommand(
                    action="morph",
                    label=f"Morph: {str(args['objective'])[:38]}",
                    objective=str(args["objective"]),
                    layout_mode=layout,  # type: ignore[arg-type]
                )
            )
        elif name == "customize_layout" and args.get("layout_mode") in ALLOWED_LAYOUT_MODES:
            lm = str(args["layout_mode"])
            commands.append(
                ChatUICommand(
                    action="layout",
                    label=f"Layout: {lm.replace('_', ' ')}",
                    layout_mode=lm,  # type: ignore[arg-type]
                )
            )
        elif name == "filter_workspace":
            q = str(args.get("query") or args.get("value") or "").strip()
            commands.append(
                ChatUICommand(
                    action="filter",
                    label=f"Filter: {q or 'Reset'}",
                    filter_query=q,
                    filter_key=str(args["field"]) if args.get("field") else None,
                    filter_value=str(args["value"]) if args.get("value") else None,
                )
            )
        elif name == "execute_workspace_action" and args.get("action_id"):
            commands.append(
                ChatUICommand(
                    action="execute_action",
                    label=f"Run Action: {args['action_id']}",
                    action_id=str(args["action_id"]),
                )
            )
    return commands


def _deterministic_workspace_chat(
    *,
    user_message: str,
    workspace_title: str,
    intent_category: str,
    layout_mode: str,
    dataset_snapshot: Dict[str, Any],
    focused_context: Optional[Dict[str, Any]],
) -> Tuple[str, List[ChatUICommand]]:
    lower = user_message.lower().strip()
    kpis = dataset_snapshot.get("kpis") or []
    insights = dataset_snapshot.get("insights") or []
    records = dataset_snapshot.get("records") or []
    actions = dataset_snapshot.get("actions") or []
    commands: List[ChatUICommand] = []

    kpi_summary = "; ".join(
        f"{k.get('label')}: {k.get('value')} ({k.get('delta', '')})" for k in kpis[:4]
    )

    # Detect explicit UI intent commands in chat
    for layout_key in ALLOWED_LAYOUT_MODES:
        readable = layout_key.replace("_", " ")
        if layout_key in lower or readable in lower:
            commands.append(
                ChatUICommand(
                    action="layout",
                    label=f"Switch to {readable.title()}",
                    layout_mode=layout_key,  # type: ignore[arg-type]
                )
            )

    if any(w in lower for w in ("switch to incident", "critical alerts", "sev-1", "show incidents")):
        commands.append(
            ChatUICommand(
                action="morph",
                label="Morph: Critical Incident Command",
                objective="Show critical system alerts that require immediate attention.",
            )
        )
    elif any(w in lower for w in ("switch to sales", "compare sales", "regional sales")):
        commands.append(
            ChatUICommand(
                action="morph",
                label="Morph: Regional Sales Comparison",
                objective="Compare this quarter's sales across different regions.",
            )
        )
    elif any(w in lower for w in ("failed transaction", "payment failure", "show payments")):
        commands.append(
            ChatUICommand(
                action="morph",
                label="Morph: Payment Failure Triage",
                objective="Investigate today's failed transactions and identify the most common failure reasons.",
            )
        )
    elif any(w in lower for w in ("overdue task", "sprint blocker", "project status")):
        commands.append(
            ChatUICommand(
                action="morph",
                label="Morph: Sprint Overdue Triage",
                objective="Show overdue tasks and prioritize what needs immediate attention.",
            )
        )

    # Check if asking to filter a region/term
    filter_match = re.search(r"(?:filter|focus|isolate|show only)\s+(?:on\s+|to\s+|by\s+)?([a-z0-9\-_ ]{2,28})", lower)
    if filter_match and not commands:
        term = filter_match.group(1).strip().strip(".")
        if term and term not in ("me", "this", "all", "everything", "records"):
            commands.append(
                ChatUICommand(
                    action="filter",
                    label=f"Filter Workspace: {term}",
                    filter_query=term,
                )
            )

    if "clear filter" in lower or "reset filter" in lower:
        commands.append(
            ChatUICommand(action="filter", label="Reset Workspace Filters", filter_query="")
        )

    lines: List[str] = []
    if focused_context and focused_context.get("value"):
        focus_val = str(focused_context["value"])
        matching = [
            r for r in records
            if focus_val.lower() in json.dumps(r, default=str).lower()
        ]
        lines.append(
            f"**Focused Cohort (`{focus_val}`):** Found **{len(matching)}** matching rows in `{workspace_title}`."
        )
        if matching:
            sample = matching[0]
            lines.append(
                "Top matching record: "
                + ", ".join(f"{k}={v}" for k, v in list(sample.items())[:5])
            )

    if kpi_summary:
        lines.append(f"**Live KPIs:** {kpi_summary}.")

    if insights:
        top_ins = insights[0]
        lines.append(f"**Primary Insight:** {top_ins.get('title')} — {top_ins.get('summary')}")

    if ("retry" in lower or "run" in lower or "recover" in lower) and actions:
        first_action = actions[0]
        commands.append(
            ChatUICommand(
                action="execute_action",
                label=f"Trigger: {first_action.get('label', first_action.get('id'))}",
                action_id=str(first_action.get("id")),
            )
        )

    if not commands and records:
        # Surface one helpful follow-up action pill even on general Q&A
        first_filter = (
            records[0].get("reason")
            or records[0].get("region")
            or records[0].get("service")
            or records[0].get("status")
        )
        if first_filter:
            lines.append(
                f"Tip: You can ask me to filter by `{first_filter}`, switch layout (`split focus` / `triage command`), or morph into another domain. _(Running grounded co-pilot; add `GOOGLE_API_KEY` in `.env` for live Gemini 4 Hydrogen responses.)_"
            )

    if not lines:
        lines.append(
            f"Workspace `{workspace_title}` ({intent_category.replace('_', ' ')}, {layout_mode.replace('_', ' ')}) is ready with {len(records)} active records."
        )

    return "\n\n".join(lines), commands


def _parse_json_block(raw_text: str) -> Dict[str, Any]:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        cleaned = "\n".join(line for line in lines if not line.strip().startswith("```"))
    return json.loads(cleaned)
