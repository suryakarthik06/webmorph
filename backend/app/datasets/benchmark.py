from __future__ import annotations

from typing import Dict, List, TypedDict


class BenchmarkCase(TypedDict):
    prompt: str
    expected_category: str
    expected_priority: str
    expected_components: List[str]


BENCHMARK_DATASET: List[BenchmarkCase] = [
    {
        "prompt": "Investigate today's failed transactions and identify the most common failure reasons.",
        "expected_category": "financial_investigation",
        "expected_priority": "high",
        "expected_components": ["kpi_grid", "bar_chart", "data_table", "insight_card", "action_panel", "timeline"],
    },
    {
        "prompt": "Audit payment gateway declines, 3DS timeouts, and chargeback spikes from the last 24 hours.",
        "expected_category": "financial_investigation",
        "expected_priority": "high",
        "expected_components": ["kpi_grid", "pie_chart", "transaction_list", "insight_card"],
    },
    {
        "prompt": "Which merchants had the highest failed settlement volume and recoverable webhook errors?",
        "expected_category": "financial_investigation",
        "expected_priority": "medium",
        "expected_components": ["kpi_grid", "data_table", "bar_chart", "action_panel"],
    },
    {
        "prompt": "Compare this quarter's sales across different regions.",
        "expected_category": "sales_analysis",
        "expected_priority": "medium",
        "expected_components": ["kpi_grid", "bar_chart", "comparison_panel", "line_chart", "filter_bar", "data_table"],
    },
    {
        "prompt": "Compare the sales performance of our top five products this quarter.",
        "expected_category": "sales_analysis",
        "expected_priority": "medium",
        "expected_components": ["kpi_grid", "bar_chart", "pie_chart", "data_table", "comparison_panel"],
    },
    {
        "prompt": "Review APAC and EMEA revenue growth, target attainment, and enterprise win rates.",
        "expected_category": "sales_analysis",
        "expected_priority": "medium",
        "expected_components": ["kpi_grid", "comparison_panel", "line_chart", "filter_bar"],
    },
    {
        "prompt": "Show overdue tasks and prioritize what needs immediate attention.",
        "expected_category": "project_management",
        "expected_priority": "high",
        "expected_components": ["kpi_grid", "analytics_widget", "bar_chart", "timeline", "data_table", "action_panel"],
    },
    {
        "prompt": "Inspect sprint bottlenecks, team workload imbalance, and release blockers before freeze.",
        "expected_category": "project_management",
        "expected_priority": "high",
        "expected_components": ["kpi_grid", "bar_chart", "data_table", "insight_card"],
    },
    {
        "prompt": "List all P0 engineering deliverables past deadline and reassign squad capacity.",
        "expected_category": "project_management",
        "expected_priority": "critical",
        "expected_components": ["kpi_grid", "analytics_widget", "data_table", "action_panel"],
    },
    {
        "prompt": "Show critical system alerts that require immediate attention.",
        "expected_category": "incident_monitoring",
        "expected_priority": "critical",
        "expected_components": ["notification_banner", "kpi_grid", "pie_chart", "timeline", "analytics_widget", "detail_panel", "action_panel"],
    },
    {
        "prompt": "Triage active SEV-1 production outages, Redis timeouts, and API latency spikes right now.",
        "expected_category": "incident_monitoring",
        "expected_priority": "critical",
        "expected_components": ["notification_banner", "kpi_grid", "line_chart", "data_table", "action_panel"],
    },
    {
        "prompt": "Monitor SLA uptime burn rate and service health status across production clusters.",
        "expected_category": "incident_monitoring",
        "expected_priority": "high",
        "expected_components": ["kpi_grid", "analytics_widget", "timeline", "detail_panel"],
    },
    {
        "prompt": "Give me an executive overview across revenue, payments, delivery, and system uptime.",
        "expected_category": "executive_overview",
        "expected_priority": "medium",
        "expected_components": ["kpi_grid", "bar_chart", "line_chart", "data_table"],
    },
    {
        "prompt": "Summarize company operations and highlight top risks across departments.",
        "expected_category": "executive_overview",
        "expected_priority": "medium",
        "expected_components": ["kpi_grid", "data_table", "insight_card"],
    },
]
