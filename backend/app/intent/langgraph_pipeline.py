from __future__ import annotations

import time
from typing import Any, Awaitable, Callable, Dict, List, Optional, TypedDict

from langgraph.graph import END, START, StateGraph

from app.context.interpreter import ContextAwarenessEngine
from app.intent.classifier import IntentUnderstandingEngine
from app.models.feedback import InteractionHistory
from app.models.user import UserPreference
from app.navigation.builder import AdaptiveNavigationEngine
from app.prioritization.scorer import CandidateComponent, ComponentPrioritizationEngine
from app.schemas.intent import ContextInterpretation, DeviceContextInput, IntentAnalysisResult
from app.schemas.workspace import (
    AdaptiveNavItem,
    ComponentConfig,
    TransformationExplanation,
    WorkspaceConfigSchema,
)
from app.ui_generation.generator import DynamicUIGenerationEngine


StageCallback = Callable[[int, str, str], Awaitable[None]]


class MorphGraphState(TypedDict, total=False):
    objective: str
    device_context: DeviceContextInput
    preferences: Optional[UserPreference]
    recent_interactions: List[InteractionHistory]
    feedback_weights: Dict[str, float]
    feedback_weights_by_category: Dict[str, Dict[str, float]]
    override_layout: Optional[str]
    pinned_ids: List[str]
    hidden_ids: List[str]
    custom_order: List[str]
    previous_config: Optional[WorkspaceConfigSchema]
    dataset_override: Optional[Dict[str, Any]]
    intent_result: IntentAnalysisResult
    context_result: ContextInterpretation
    candidates: List[CandidateComponent]
    dataset_snapshot: Dict[str, Any]
    prioritized_components: List[ComponentConfig]
    adaptive_navigation: List[AdaptiveNavItem]
    final_config: WorkspaceConfigSchema
    stage_timings_ms: Dict[str, float]


class WebMorphLangGraphPipeline:
    """LangGraph-orchestrated 6-stage pipeline compiling user intent into a validated UI config."""

    def __init__(self) -> None:
        self.intent_engine = IntentUnderstandingEngine()
        self.context_engine = ContextAwarenessEngine()
        self.ui_generator = DynamicUIGenerationEngine()
        self.prioritizer = ComponentPrioritizationEngine()
        self.nav_builder = AdaptiveNavigationEngine()

    async def execute(
        self,
        initial_state: MorphGraphState,
        on_stage: Optional[StageCallback] = None,
    ) -> MorphGraphState:
        async def emit(step: int, stage: str, detail: str) -> None:
            if on_stage is not None:
                await on_stage(step, stage, detail)

        async def node_analyse_intent(state: MorphGraphState) -> Dict[str, Any]:
            await emit(1, "Analysing intent", "Classifying objective and extracting domain entities")
            t0 = time.perf_counter()
            prefs = state.get("preferences")
            override_provider = None
            override_model = None
            if prefs and prefs.ai_provider_preference and prefs.ai_provider_preference != "auto":
                override_provider = prefs.ai_provider_preference
            if prefs and getattr(prefs, "preferred_gemini_model", None):
                override_model = prefs.preferred_gemini_model
            intent_res = await self.intent_engine.analyze(
                state["objective"],
                override_provider=override_provider,
                override_model=override_model,
            )
            timings = dict(state.get("stage_timings_ms") or {})
            timings["intent_ms"] = round((time.perf_counter() - t0) * 1000.0, 2)
            return {"intent_result": intent_res, "stage_timings_ms": timings}

        async def node_understand_context(state: MorphGraphState) -> Dict[str, Any]:
            await emit(2, "Understanding context", "Evaluating device geometry, history, and accessibility")
            t0 = time.perf_counter()
            ctx = self.context_engine.interpret(
                intent=state["intent_result"],
                device_context=state["device_context"],
                preferences=state.get("preferences"),
                recent_interactions=state.get("recent_interactions") or [],
                override_layout=state.get("override_layout"),
            )
            timings = dict(state.get("stage_timings_ms") or {})
            timings["context_ms"] = round((time.perf_counter() - t0) * 1000.0, 2)
            return {"context_result": ctx, "stage_timings_ms": timings}

        async def node_select_components(state: MorphGraphState) -> Dict[str, Any]:
            await emit(3, "Selecting components", "Querying approved component registry and binding domain telemetry")
            t0 = time.perf_counter()
            candidates, dataset = self.ui_generator.build_candidates(
                intent=state["intent_result"],
                context=state["context_result"],
                dataset_override=state.get("dataset_override"),
            )
            timings = dict(state.get("stage_timings_ms") or {})
            timings["selection_ms"] = round((time.perf_counter() - t0) * 1000.0, 2)
            return {
                "candidates": candidates,
                "dataset_snapshot": dataset,
                "stage_timings_ms": timings,
            }

        async def node_prioritize_information(state: MorphGraphState) -> Dict[str, Any]:
            await emit(4, "Prioritizing information", "Running multi-factor scoring and feedback weight adjustments")
            t0 = time.perf_counter()
            cat = state["intent_result"].intent_category
            by_cat = state.get("feedback_weights_by_category") or {}
            effective_weights = by_cat.get(cat, state.get("feedback_weights") or {})
            components = self.prioritizer.prioritize(
                candidates=state["candidates"],
                intent=state["intent_result"],
                context=state["context_result"],
                preferences=state.get("preferences"),
                feedback_weights=effective_weights,
                pinned_ids=state.get("pinned_ids"),
                hidden_ids=state.get("hidden_ids"),
                custom_order=state.get("custom_order"),
            )
            timings = dict(state.get("stage_timings_ms") or {})
            timings["prioritization_ms"] = round((time.perf_counter() - t0) * 1000.0, 2)
            return {"prioritized_components": components, "stage_timings_ms": timings}

        async def node_reorganize_workspace(state: MorphGraphState) -> Dict[str, Any]:
            await emit(5, "Reorganizing workspace", "Synthesizing task-specific adaptive navigation and grid tracks")
            t0 = time.perf_counter()
            nav_items = self.nav_builder.build(
                intent=state["intent_result"],
                components=state["prioritized_components"],
            )
            timings = dict(state.get("stage_timings_ms") or {})
            timings["navigation_ms"] = round((time.perf_counter() - t0) * 1000.0, 2)
            return {"adaptive_navigation": nav_items, "stage_timings_ms": timings}

        async def node_finalize_interface(state: MorphGraphState) -> Dict[str, Any]:
            await emit(6, "Finalizing interface", "Validating strict UI configuration schema and transformation diff")
            t0 = time.perf_counter()
            intent = state["intent_result"]
            ctx = state["context_result"]
            comps = state["prioritized_components"]
            nav = state["adaptive_navigation"]
            prev = state.get("previous_config")

            explanation = _build_explanation(intent, ctx, comps, nav, prev)
            timings = dict(state.get("stage_timings_ms") or {})
            timings["validation_ms"] = round((time.perf_counter() - t0) * 1000.0, 2)
            timings["total_pipeline_ms"] = round(sum(timings.values()), 2)

            config = WorkspaceConfigSchema(
                workspace_title=intent.workspace_title,
                objective=intent.raw_prompt,
                intent_category=intent.intent_category,
                layout_mode=ctx.recommended_layout,
                density=ctx.recommended_density,
                urgency=ctx.urgency_level,
                ai_mode=intent.ai_mode,
                provider_name=intent.provider_name,
                intent_analysis=intent,
                context_applied=ctx,
                adaptive_navigation=nav,
                components=comps,
                dataset_key=str(state["dataset_snapshot"].get("dataset_key", intent.intent_category)),
                dataset_snapshot=state["dataset_snapshot"],
                explanation=explanation,
                stage_timings_ms=timings,
            )
            return {"final_config": config, "stage_timings_ms": timings}

        graph = StateGraph(MorphGraphState)
        graph.add_node("analyse_intent", node_analyse_intent)
        graph.add_node("understand_context", node_understand_context)
        graph.add_node("select_components", node_select_components)
        graph.add_node("prioritize_information", node_prioritize_information)
        graph.add_node("reorganize_workspace", node_reorganize_workspace)
        graph.add_node("finalize_interface", node_finalize_interface)

        graph.add_edge(START, "analyse_intent")
        graph.add_edge("analyse_intent", "understand_context")
        graph.add_edge("understand_context", "select_components")
        graph.add_edge("select_components", "prioritize_information")
        graph.add_edge("prioritize_information", "reorganize_workspace")
        graph.add_edge("reorganize_workspace", "finalize_interface")
        graph.add_edge("finalize_interface", END)

        compiled = graph.compile()
        return await compiled.ainvoke(initial_state)


def _build_explanation(
    intent: IntentAnalysisResult,
    ctx: ContextInterpretation,
    comps: List[ComponentConfig],
    nav: List[AdaptiveNavItem],
    prev: Optional[WorkspaceConfigSchema],
) -> TransformationExplanation:
    visible_titles = [c.title for c in comps if not c.hidden]
    if prev is None:
        return TransformationExplanation(
            summary=f"Generated '{intent.workspace_title}' with {len(visible_titles)} prioritized components in {ctx.recommended_layout.replace('_', ' ')} layout.",
            intent_reasoning=intent.reasoning,
            context_adjustments=ctx.context_notes,
            navigation_rationale=f"Constructed {len(nav)} sequential workflow steps tailored to {intent.intent_category.replace('_', ' ')}.",
            components_added=visible_titles,
            components_removed=[],
            components_reordered=[],
            layout_changed=True,
            previous_layout=None,
            new_layout=ctx.recommended_layout,
        )

    prev_visible = [c.title for c in prev.components if not c.hidden]
    prev_set = set(prev_visible)
    curr_set = set(visible_titles)
    added = [t for t in visible_titles if t not in prev_set]
    removed = [t for t in prev_visible if t not in curr_set]
    kept = [t for t in visible_titles if t in prev_set]
    layout_changed = prev.layout_mode != ctx.recommended_layout

    return TransformationExplanation(
        summary=(
            f"Morphed workspace from '{prev.intent_category.replace('_', ' ')}' to "
            f"'{intent.intent_category.replace('_', ' ')}': added {len(added)} targeted widgets, "
            f"retired {len(removed)} off-topic panels, and rewrote {len(nav)} task navigation steps."
        ),
        intent_reasoning=intent.reasoning,
        context_adjustments=ctx.context_notes,
        navigation_rationale=(
            f"Replaced {len(prev.adaptive_navigation)} previous navigation items with "
            f"{len(nav)} workflow-aligned sections."
        ),
        components_added=added,
        components_removed=removed,
        components_reordered=kept,
        layout_changed=layout_changed,
        previous_layout=prev.layout_mode,
        new_layout=ctx.recommended_layout,
    )
