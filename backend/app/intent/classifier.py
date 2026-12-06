from __future__ import annotations

import re
import time
from typing import Any, Dict, List, Optional, Tuple

from app.intent.llm_provider import ProviderIndependentLLM
from app.schemas.intent import ExtractedEntities, IntentAnalysisResult, IntentCategory, PriorityLevel


CATEGORY_RULES: Dict[IntentCategory, Dict[str, Any]] = {
    "financial_investigation": {
        "keywords": {
            "transaction": 3.5,
            "transactions": 3.5,
            "failed": 3.0,
            "failure": 3.0,
            "failures": 3.0,
            "payment": 3.0,
            "payments": 3.0,
            "decline": 3.2,
            "declines": 3.2,
            "3ds": 3.8,
            "chargeback": 3.5,
            "settlement": 3.0,
            "webhook": 2.4,
            "refund": 2.5,
            "gateway": 2.8,
            "acquirer": 3.0,
            "fraud": 2.6,
            "invoice": 2.2,
            "merchant": 2.4,
            "recoverable": 2.5,
            "audit": 1.6,
        },
        "phrases": ["failed transactions", "failure reasons", "payment gateway", "root cause"],
        "default_title": "Failed Transaction & Root-Cause Investigation",
        "default_components": [
            "kpi_grid",
            "bar_chart",
            "line_chart",
            "filter_bar",
            "data_table",
            "insight_card",
            "timeline",
            "action_panel",
            "detail_panel",
        ],
        "default_workflow": [
            "Failure Overview",
            "Failure Reason Breakdown",
            "Hourly Anomaly Trend",
            "Failed Transaction Queue",
            "Root-Cause Insights",
            "Event Timeline",
            "Recovery Actions",
        ],
    },
    "sales_analysis": {
        "keywords": {
            "sales": 3.5,
            "revenue": 3.4,
            "quarter": 2.8,
            "quarterly": 2.8,
            "q1": 2.5,
            "q2": 2.5,
            "q3": 2.5,
            "q4": 2.5,
            "region": 3.2,
            "regions": 3.2,
            "regional": 3.2,
            "product": 2.6,
            "products": 2.8,
            "compare": 2.4,
            "comparison": 2.4,
            "quota": 2.8,
            "attainment": 2.8,
            "win": 2.0,
            "nrr": 3.0,
            "pipeline": 2.4,
            "apac": 2.8,
            "emea": 2.8,
            "latam": 2.8,
            "growth": 2.0,
            "performance": 1.8,
        },
        "phrases": ["sales across", "top five products", "regional comparison", "this quarter"],
        "default_title": "Quarterly Regional & Product Sales Intelligence",
        "default_components": [
            "kpi_grid",
            "filter_bar",
            "bar_chart",
            "comparison_panel",
            "pie_chart",
            "line_chart",
            "data_table",
            "insight_card",
            "action_panel",
        ],
        "default_workflow": [
            "Revenue Overview",
            "Regional Comparison",
            "Product Performance",
            "Sales Trends",
            "Regional Filters",
            "Performance Table",
        ],
    },
    "project_management": {
        "keywords": {
            "task": 3.2,
            "tasks": 3.5,
            "overdue": 4.0,
            "deadline": 3.2,
            "deadlines": 3.2,
            "sprint": 3.4,
            "blocker": 3.4,
            "blockers": 3.4,
            "workload": 3.4,
            "team": 2.2,
            "squad": 3.0,
            "deliverable": 3.0,
            "deliverables": 3.0,
            "prioritize": 3.2,
            "priority": 2.4,
            "release": 2.6,
            "milestone": 2.8,
            "assign": 2.4,
            "reassign": 2.8,
            "capacity": 2.8,
            "bottleneck": 3.0,
            "bottlenecks": 3.0,
            "backlog": 2.6,
        },
        "phrases": ["overdue tasks", "immediate attention", "team workload", "release blockers"],
        "default_title": "Overdue Deliverables & Release Triage",
        "default_components": [
            "kpi_grid",
            "analytics_widget",
            "bar_chart",
            "filter_bar",
            "data_table",
            "timeline",
            "insight_card",
            "action_panel",
            "detail_panel",
        ],
        "default_workflow": [
            "Overdue Summary",
            "Priority Matrix",
            "Team Workload",
            "Deadline Timeline",
            "Deliverable Queue",
            "Rebalance Actions",
        ],
    },
    "incident_monitoring": {
        "keywords": {
            "incident": 3.8,
            "incidents": 3.8,
            "alert": 3.8,
            "alerts": 3.8,
            "outage": 4.0,
            "outages": 4.0,
            "critical": 3.2,
            "sev-1": 4.0,
            "sev1": 4.0,
            "sev-2": 3.4,
            "system": 2.4,
            "uptime": 3.2,
            "sla": 3.2,
            "latency": 3.2,
            "error": 2.4,
            "redis": 3.0,
            "cluster": 2.8,
            "service": 2.0,
            "firing": 3.4,
            "triage": 3.2,
            "remediation": 3.0,
            "mitigate": 3.0,
            "health": 2.4,
            "p95": 3.0,
        },
        "phrases": ["system alerts", "critical system", "production outages", "error budget"],
        "default_title": "Critical Incident & SLA Command Center",
        "default_components": [
            "notification_banner",
            "kpi_grid",
            "action_panel",
            "analytics_widget",
            "pie_chart",
            "line_chart",
            "transaction_list",
            "timeline",
            "detail_panel",
            "insight_card",
        ],
        "default_workflow": [
            "Critical Alert Triage",
            "Immediate Remediation",
            "System Health Matrix",
            "Severity Distribution",
            "Incident Timeline",
            "Alert Inspector",
        ],
    },
    "executive_overview": {
        "keywords": {
            "overview": 3.0,
            "executive": 3.2,
            "summary": 2.8,
            "summarize": 2.8,
            "operations": 2.2,
            "company": 2.5,
            "pulse": 2.8,
            "dashboard": 2.0,
            "status": 1.6,
            "all": 1.4,
        },
        "phrases": ["executive overview", "company operations", "high level"],
        "default_title": "Executive Operations Pulse",
        "default_components": [
            "kpi_grid",
            "bar_chart",
            "line_chart",
            "data_table",
            "insight_card",
            "action_panel",
        ],
        "default_workflow": [
            "Executive KPIs",
            "Regional Pulse",
            "Weekly Trajectory",
            "Cross-Domain Signals",
            "Quick Drills",
        ],
    },
}

TIME_PATTERNS: List[Tuple[str, str]] = [
    (r"\btoday'?s?\b", "Today (last 24h)"),
    (r"\blast\s+24\s*hours?\b|\b24h\b", "Last 24 hours"),
    (r"\bthis\s+quarter\b|\bq[1-4]\b|\bquarterly\b", "Current Quarter (QTD)"),
    (r"\bthis\s+week\b|\blast\s+7\s*days?\b", "Last 7 days"),
    (r"\bthis\s+month\b|\blast\s+30\s*days?\b", "Last 30 days"),
    (r"\bright\s+now\b|\bimmediate(ly)?\b|\blive\b|\breal[- ]time\b", "Real-time / Live window"),
]

ALLOWED_CATEGORIES = set(CATEGORY_RULES.keys())
ALLOWED_PRIORITIES = {"low", "medium", "high", "critical"}


class IntentUnderstandingEngine:
    """Engine 1: Extracts intent category, entities, constraints, priority, and workflow."""

    def __init__(self, llm_client: Optional[ProviderIndependentLLM] = None) -> None:
        self.llm = llm_client or ProviderIndependentLLM()

    async def analyze(
        self,
        prompt: str,
        override_provider: Optional[str] = None,
        override_model: Optional[str] = None,
    ) -> IntentAnalysisResult:
        started = time.perf_counter()
        cleaned_prompt = prompt.strip()

        llm_payload, ai_status = await self.llm.extract_intent_json(
            cleaned_prompt,
            override_provider=override_provider,
            override_model=override_model,
        )

        if llm_payload is not None:
            result = self._merge_and_validate_llm_output(cleaned_prompt, llm_payload, ai_status)
        else:
            result = self._deterministic_analyze(cleaned_prompt, ai_status)

        result.latency_ms = round((time.perf_counter() - started) * 1000.0, 2)
        return result

    def _deterministic_analyze(self, prompt: str, ai_status) -> IntentAnalysisResult:
        lower = prompt.lower()
        tokens = set(re.findall(r"[a-z0-9\-]+", lower))

        scores: Dict[IntentCategory, float] = {}
        matched_keywords: Dict[IntentCategory, List[str]] = {}

        for category, rules in CATEGORY_RULES.items():
            score = 0.0
            hits: List[str] = []
            for kw, weight in rules["keywords"].items():
                if kw in tokens or (len(kw) > 4 and kw in lower):
                    score += weight
                    hits.append(kw)
            for phrase in rules["phrases"]:
                if phrase in lower:
                    score += 4.5
                    hits.append(phrase)
            scores[category] = score
            matched_keywords[category] = hits

        best_category: IntentCategory = max(scores.keys(), key=lambda c: scores[c])
        best_score = scores[best_category]
        if best_score < 2.2:
            best_category = "executive_overview"

        second_score = sorted(scores.values(), reverse=True)[1] if len(scores) > 1 else 0.0
        margin = max(0.0, best_score - second_score)
        confidence = round(min(0.97, max(0.58, 0.62 + (best_score * 0.028) + (margin * 0.02))), 2)

        priority = self._infer_priority(lower, best_category)
        time_range = self._extract_time_range(lower)
        entities = self._extract_entities(lower, best_category, matched_keywords[best_category])
        constraints = self._extract_constraints(lower)
        required_components = self._select_required_components(lower, best_category, priority)
        workflow = list(CATEGORY_RULES[best_category]["default_workflow"])
        title = self._build_title(lower, best_category, entities)

        reasoning = (
            f"Classified as '{best_category.replace('_', ' ')}' "
            f"(confidence {int(confidence * 100)}%) from signals: "
            f"{', '.join(matched_keywords[best_category][:5]) or 'general operational cues'}."
        )

        return IntentAnalysisResult(
            raw_prompt=prompt,
            intent_category=best_category,
            workspace_title=title,
            entities=entities,
            time_range=time_range,
            constraints=constraints,
            priority=priority,
            required_components=required_components,
            expected_workflow=workflow,
            confidence=confidence,
            ai_mode=ai_status.active_mode,
            provider_name=ai_status.configured_provider,
            reasoning=reasoning,
        )

    def _merge_and_validate_llm_output(
        self,
        prompt: str,
        payload: Dict[str, Any],
        ai_status,
    ) -> IntentAnalysisResult:
        baseline = self._deterministic_analyze(prompt, ai_status)
        category = payload.get("intent_category")
        if category not in ALLOWED_CATEGORIES:
            category = baseline.intent_category

        priority = payload.get("priority")
        if priority not in ALLOWED_PRIORITIES:
            priority = baseline.priority

        raw_entities = payload.get("entities") if isinstance(payload.get("entities"), dict) else {}
        entities = ExtractedEntities(
            metrics=_str_list(raw_entities.get("metrics")) or baseline.entities.metrics,
            dimensions=_str_list(raw_entities.get("dimensions")) or baseline.entities.dimensions,
            filters=raw_entities.get("filters") if isinstance(raw_entities.get("filters"), dict) else baseline.entities.filters,
            targets=_str_list(raw_entities.get("targets")) or baseline.entities.targets,
            focus_keywords=_str_list(raw_entities.get("focus_keywords")) or baseline.entities.focus_keywords,
        )

        workflow = _str_list(payload.get("expected_workflow")) or baseline.expected_workflow
        req_components = _str_list(payload.get("required_components")) or baseline.required_components

        try:
            confidence = float(payload.get("confidence", baseline.confidence))
            confidence = max(0.0, min(1.0, confidence))
        except (TypeError, ValueError):
            confidence = baseline.confidence

        return IntentAnalysisResult(
            raw_prompt=prompt,
            intent_category=category,
            workspace_title=str(payload.get("workspace_title") or baseline.workspace_title)[:180],
            entities=entities,
            time_range=payload.get("time_range") or baseline.time_range,
            constraints=_str_list(payload.get("constraints")) or baseline.constraints,
            priority=priority,
            required_components=req_components,
            expected_workflow=workflow,
            confidence=confidence,
            ai_mode="llm",
            provider_name=ai_status.configured_provider,
            reasoning=str(payload.get("reasoning") or baseline.reasoning),
        )

    def _infer_priority(self, lower: str, category: IntentCategory) -> PriorityLevel:
        if any(w in lower for w in ("critical", "sev-1", "sev1", "outage", "emergency", "p0", "urgent", "immediate")):
            if category == "incident_monitoring" or "sev-1" in lower or "critical" in lower or "outage" in lower or "p0" in lower:
                return "critical"
            return "high"
        if any(w in lower for w in ("failed", "failure", "overdue", "blocker", "spike", "escalate", "at risk")):
            return "high"
        if category == "incident_monitoring":
            return "critical"
        if category in ("financial_investigation", "project_management"):
            return "high"
        return "medium"

    def _extract_time_range(self, lower: str) -> Optional[str]:
        for pattern, label in TIME_PATTERNS:
            if re.search(pattern, lower):
                return label
        return "Current operational window"

    def _extract_entities(self, lower: str, category: IntentCategory, hits: List[str]) -> ExtractedEntities:
        metrics: List[str] = []
        dimensions: List[str] = []
        filters: Dict[str, Any] = {}
        targets: List[str] = []

        if "failed" in lower or "failure" in lower:
            metrics.extend(["failure_count", "failure_rate", "at_risk_volume"])
        if "revenue" in lower or "sales" in lower:
            metrics.extend(["quarterly_revenue", "target_attainment", "qoq_growth"])
        if "overdue" in lower or "task" in lower:
            metrics.extend(["overdue_count", "blocker_count", "squad_utilization"])
        if "alert" in lower or "latency" in lower or "uptime" in lower:
            metrics.extend(["active_sev1_alerts", "uptime_sla", "p95_latency"])

        for region in ("north america", "emea", "apac", "latam", "eu", "us"):
            if re.search(rf"\b{re.escape(region)}\b", lower):
                dimensions.append(region.upper() if len(region) <= 4 else region.title())
                filters["region"] = region.upper() if len(region) <= 4 else region.title()

        for dim in ("region", "regions", "product", "products", "reason", "reasons", "squad", "team", "severity", "service"):
            if dim in lower:
                dimensions.append(dim.rstrip("s"))

        if "top five" in lower or "top 5" in lower:
            targets.append("top_5_items")
        if "3ds" in lower:
            targets.append("3DS verification")
        if "redis" in lower:
            targets.append("redis-session-us-east")

        return ExtractedEntities(
            metrics=list(dict.fromkeys(metrics)) or ["primary_kpi"],
            dimensions=list(dict.fromkeys(dimensions)) or [category.split("_")[0]],
            filters=filters,
            targets=targets,
            focus_keywords=list(dict.fromkeys(hits))[:8],
        )

    def _extract_constraints(self, lower: str) -> List[str]:
        constraints: List[str] = []
        if "top five" in lower or "top 5" in lower:
            constraints.append("limit:top_5")
        if "most common" in lower or "root cause" in lower:
            constraints.append("sort:frequency_desc")
        if "immediate" in lower or "urgent" in lower or "prioritize" in lower:
            constraints.append("sort:urgency_desc")
        if "compare" in lower or "across" in lower:
            constraints.append("view:comparative")
        if "search" in lower or "find" in lower:
            constraints.append("include:search_controls")
        if "filter" in lower:
            constraints.append("include:facet_filters")
        return constraints

    def _select_required_components(
        self,
        lower: str,
        category: IntentCategory,
        priority: PriorityLevel,
    ) -> List[str]:
        base = list(CATEGORY_RULES[category]["default_components"])
        if ("search" in lower or "find" in lower) and "search_panel" not in base:
            base.insert(2, "search_panel")
        if ("compare" in lower or "top five" in lower or "top 5" in lower) and "comparison_panel" not in base:
            base.insert(2, "comparison_panel")
        if priority == "critical" and "notification_banner" not in base:
            base.insert(0, "notification_banner")
        if ("reason" in lower or "distribution" in lower or "breakdown" in lower) and "pie_chart" not in base:
            base.append("pie_chart")
        return list(dict.fromkeys(base))

    def _build_title(
        self,
        lower: str,
        category: IntentCategory,
        entities: ExtractedEntities,
    ) -> str:
        if category == "sales_analysis" and ("product" in lower or "top five" in lower or "top 5" in lower):
            return "Top Products & Regional Sales Comparison"
        if category == "financial_investigation" and "3ds" in lower:
            return "3DS Timeout & Failed Transaction Triage"
        if entities.filters.get("region") and category == "sales_analysis":
            return f"{entities.filters['region']} Commercial & Revenue Deep Dive"
        return CATEGORY_RULES[category]["default_title"]


def _str_list(val: Any) -> List[str]:
    if not isinstance(val, list):
        return []
    return [str(x).strip() for x in val if str(x).strip()]
