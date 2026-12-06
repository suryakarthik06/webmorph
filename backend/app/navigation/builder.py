from __future__ import annotations

from typing import Dict, List

from app.schemas.intent import IntentAnalysisResult
from app.schemas.workspace import AdaptiveNavItem, ComponentConfig


NAV_DESCRIPTIONS: Dict[str, Dict[str, str]] = {
    "financial_investigation": {
        "nav-overview": "Failure counts, at-risk dollar exposure, and recovery potential",
        "nav-breakdown": "Top failure drivers ranked by frequency and financial impact",
        "nav-trend": "Hourly surge correlation with EU gateway latency",
        "nav-records": "Filterable failed transaction log with retry eligibility",
        "nav-insights": "Automated root-cause findings across acquirers",
        "nav-timeline": "Chronological gateway and circuit-breaker telemetry",
        "nav-actions": "Execute batch retries and acquirer failover playbooks",
    },
    "sales_analysis": {
        "nav-overview": "Quarter-to-date gross revenue, NRR, and attainment KPIs",
        "nav-filters": "Slice regional and segment metrics interactively",
        "nav-regional": "Quota attainment across North America, EMEA, APAC, LATAM",
        "nav-comparison": "Side-by-side regional velocity and win-rate matrix",
        "nav-products": "Product line revenue share and YoY expansion",
        "nav-trends": "Weekly trajectory across global territories",
        "nav-table": "Granular territory & product performance ledger",
        "nav-actions": "Commercial acceleration & QBR export actions",
    },
    "project_management": {
        "nav-overview": "Overdue task totals, P0 blockers, and sprint forecast",
        "nav-matrix": "Urgency vs impact quadrant distribution (P0–P3)",
        "nav-workload": "Squad capacity vs assigned hours to spot bottlenecks",
        "nav-timeline": "Upcoming release freeze and test window milestones",
        "nav-tasks": "Prioritized overdue deliverable queue and task inspector",
        "nav-actions": "Escalate P0 blockers and rebalance overloaded squads",
    },
    "incident_monitoring": {
        "nav-banner": "Live SEV-1 incident alert status and blast radius",
        "nav-overview": "Availability SLA, error budget burn, and edge latency",
        "nav-actions": "Immediate one-click runbooks and failover triggers",
        "nav-health": "Cluster and microservice health matrix",
        "nav-severity": "Active incident distribution by severity tier",
        "nav-alerts": "Live firing alert stream and incident inspector",
        "nav-timeline": "Chronological incident propagation & recovery log",
    },
}


class AdaptiveNavigationEngine:
    """Engine 5: Generates dynamic, task-specific workspace navigation aligned to the objective."""

    def build(
        self,
        intent: IntentAnalysisResult,
        components: List[ComponentConfig],
    ) -> List[AdaptiveNavItem]:
        visible = [c for c in components if not c.hidden]
        if not visible:
            visible = components

        seen_sections: Dict[str, AdaptiveNavItem] = {}
        cat_desc = NAV_DESCRIPTIONS.get(intent.intent_category, {})

        for step_idx, comp in enumerate(visible, start=1):
            sec_id = comp.nav_section_id
            if sec_id in seen_sections:
                continue

            badge = self._compute_badge(comp, intent)
            label = self._resolve_label(comp, intent)
            description = cat_desc.get(sec_id) or comp.subtitle or f"Focus on {label}"

            seen_sections[sec_id] = AdaptiveNavItem(
                id=sec_id,
                label=label,
                description=description,
                step_order=len(seen_sections) + 1,
                target_component_id=comp.id,
                badge=badge,
                urgency=intent.priority if comp.zone == "hero" or comp.component_type == "action_panel" else "medium",
            )

        return list(seen_sections.values())

    def _resolve_label(self, comp: ComponentConfig, intent: IntentAnalysisResult) -> str:
        mapping = {
            "notification_banner": "Critical Alert Strip",
            "kpi_grid": {
                "financial_investigation": "Failure Overview",
                "sales_analysis": "Revenue Overview",
                "project_management": "Overdue Summary",
                "incident_monitoring": "SLA & Alert Pulse",
            }.get(intent.intent_category, "Executive Overview"),
            "filter_bar": "Context Filters",
            "search_panel": "Query Search",
            "bar_chart": {
                "financial_investigation": "Failure Breakdown",
                "sales_analysis": "Regional Analysis",
                "project_management": "Team Workload",
                "incident_monitoring": "Latency Comparison",
            }.get(intent.intent_category, "Metric Comparison"),
            "comparison_panel": "Territory Matrix",
            "pie_chart": {
                "sales_analysis": "Product Performance",
                "incident_monitoring": "Severity Distribution",
                "financial_investigation": "Failure Share",
            }.get(intent.intent_category, "Distribution"),
            "line_chart": {
                "financial_investigation": "Hourly Spike Trend",
                "sales_analysis": "Sales Trends",
                "incident_monitoring": "Latency & Error Rate",
            }.get(intent.intent_category, "Trend Trajectory"),
            "analytics_widget": {
                "project_management": "Priority Matrix",
                "incident_monitoring": "System Status",
            }.get(intent.intent_category, "Health Matrix"),
            "data_table": {
                "financial_investigation": "Transaction Log",
                "sales_analysis": "Performance Table",
                "project_management": "Overdue Tasks",
                "incident_monitoring": "Incident Table",
            }.get(intent.intent_category, "Detailed Records"),
            "transaction_list": "Live Incident Feed" if intent.intent_category == "incident_monitoring" else "Transaction Feed",
            "timeline": "Deadline Timeline" if intent.intent_category == "project_management" else "Event Timeline",
            "insight_card": "Root-Cause Insights",
            "detail_panel": "Record Inspector",
            "action_panel": "Resolution Actions",
        }
        return mapping.get(comp.component_type, comp.title)

    def _compute_badge(self, comp: ComponentConfig, intent: IntentAnalysisResult) -> str | None:
        if comp.pinned:
            return "Pinned"
        if comp.component_type == "notification_banner" and intent.priority == "critical":
            return "SEV-1"
        if comp.component_type == "action_panel" and intent.priority in ("critical", "high"):
            return "Action"
        return None
