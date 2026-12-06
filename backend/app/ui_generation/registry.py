from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, FrozenSet, List, Literal, Tuple

from app.schemas.workspace import ComponentType, ComponentZone


@dataclass(frozen=True)
class RegistryEntry:
    component_type: ComponentType
    display_name: str
    category: Literal["metrics", "visualization", "data", "controls", "intelligence", "actions"]
    min_col_span: int
    default_col_span: int
    max_col_span: int
    supported_zones: Tuple[ComponentZone, ...]
    accessibility_score: float  # Higher = better native screen-reader & keyboard friendliness
    mobile_friendly: bool
    allowed_prop_keys: FrozenSet[str]


COMPONENT_REGISTRY: Dict[ComponentType, RegistryEntry] = {
    "notification_banner": RegistryEntry(
        component_type="notification_banner",
        display_name="Alert Notification Banner",
        category="intelligence",
        min_col_span=6,
        default_col_span=12,
        max_col_span=12,
        supported_zones=("hero",),
        accessibility_score=14.0,
        mobile_friendly=True,
        allowed_prop_keys=frozenset({"severity", "headline", "message", "count", "action_label", "action_id"}),
    ),
    "kpi_grid": RegistryEntry(
        component_type="kpi_grid",
        display_name="KPI Summary Grid",
        category="metrics",
        min_col_span=6,
        default_col_span=12,
        max_col_span=12,
        supported_zones=("hero", "primary"),
        accessibility_score=13.0,
        mobile_friendly=True,
        allowed_prop_keys=frozenset({"dataset_field", "columns"}),
    ),
    "filter_bar": RegistryEntry(
        component_type="filter_bar",
        display_name="Interactive Context Filter Bar",
        category="controls",
        min_col_span=6,
        default_col_span=12,
        max_col_span=12,
        supported_zones=("hero", "primary"),
        accessibility_score=12.0,
        mobile_friendly=True,
        allowed_prop_keys=frozenset({"dataset_field", "searchable", "filter_keys"}),
    ),
    "search_panel": RegistryEntry(
        component_type="search_panel",
        display_name="Intent Query & Record Search",
        category="controls",
        min_col_span=4,
        default_col_span=6,
        max_col_span=12,
        supported_zones=("hero", "primary", "sidebar"),
        accessibility_score=12.5,
        mobile_friendly=True,
        allowed_prop_keys=frozenset({"placeholder", "search_fields", "quick_tags"}),
    ),
    "bar_chart": RegistryEntry(
        component_type="bar_chart",
        display_name="Comparative Bar Chart",
        category="visualization",
        min_col_span=4,
        default_col_span=6,
        max_col_span=12,
        supported_zones=("primary", "secondary"),
        accessibility_score=6.0,
        mobile_friendly=True,
        allowed_prop_keys=frozenset({"dataset_field", "x_key", "bars", "unit", "chart_summary"}),
    ),
    "line_chart": RegistryEntry(
        component_type="line_chart",
        display_name="Time-Series Trend Chart",
        category="visualization",
        min_col_span=4,
        default_col_span=6,
        max_col_span=12,
        supported_zones=("primary", "secondary"),
        accessibility_score=6.0,
        mobile_friendly=True,
        allowed_prop_keys=frozenset({"dataset_field", "x_key", "lines", "unit", "chart_summary"}),
    ),
    "pie_chart": RegistryEntry(
        component_type="pie_chart",
        display_name="Proportional Distribution Chart",
        category="visualization",
        min_col_span=4,
        default_col_span=5,
        max_col_span=12,
        supported_zones=("primary", "secondary"),
        accessibility_score=5.5,
        mobile_friendly=True,
        allowed_prop_keys=frozenset({"dataset_field", "name_key", "value_key", "unit", "chart_summary"}),
    ),
    "comparison_panel": RegistryEntry(
        component_type="comparison_panel",
        display_name="Segment Comparison Matrix",
        category="visualization",
        min_col_span=4,
        default_col_span=6,
        max_col_span=12,
        supported_zones=("primary", "secondary"),
        accessibility_score=10.5,
        mobile_friendly=True,
        allowed_prop_keys=frozenset({"dataset_field", "label_key", "metric_key", "target_key", "growth_key"}),
    ),
    "analytics_widget": RegistryEntry(
        component_type="analytics_widget",
        display_name="Operational Matrix & Status Grid",
        category="visualization",
        min_col_span=4,
        default_col_span=6,
        max_col_span=12,
        supported_zones=("primary", "secondary"),
        accessibility_score=11.0,
        mobile_friendly=True,
        allowed_prop_keys=frozenset({"dataset_field", "mode"}),
    ),
    "data_table": RegistryEntry(
        component_type="data_table",
        display_name="Interactive Data Grid",
        category="data",
        min_col_span=6,
        default_col_span=8,
        max_col_span=12,
        supported_zones=("primary", "secondary"),
        accessibility_score=15.0,
        mobile_friendly=True,
        allowed_prop_keys=frozenset({"dataset_field", "columns", "default_sort", "selectable"}),
    ),
    "transaction_list": RegistryEntry(
        component_type="transaction_list",
        display_name="Focused Event & Alert Feed",
        category="data",
        min_col_span=4,
        default_col_span=6,
        max_col_span=12,
        supported_zones=("primary", "secondary", "sidebar"),
        accessibility_score=13.5,
        mobile_friendly=True,
        allowed_prop_keys=frozenset({"dataset_field", "item_type", "selectable"}),
    ),
    "timeline": RegistryEntry(
        component_type="timeline",
        display_name="Chronological Event Timeline",
        category="data",
        min_col_span=4,
        default_col_span=5,
        max_col_span=12,
        supported_zones=("primary", "secondary", "sidebar"),
        accessibility_score=12.5,
        mobile_friendly=True,
        allowed_prop_keys=frozenset({"dataset_field", "orientation"}),
    ),
    "insight_card": RegistryEntry(
        component_type="insight_card",
        display_name="Root-Cause & Strategic Insights",
        category="intelligence",
        min_col_span=4,
        default_col_span=5,
        max_col_span=12,
        supported_zones=("primary", "secondary", "sidebar"),
        accessibility_score=14.0,
        mobile_friendly=True,
        allowed_prop_keys=frozenset({"dataset_field", "highlight_top"}),
    ),
    "detail_panel": RegistryEntry(
        component_type="detail_panel",
        display_name="Contextual Record Inspector",
        category="data",
        min_col_span=4,
        default_col_span=4,
        max_col_span=12,
        supported_zones=("primary", "secondary", "sidebar"),
        accessibility_score=13.5,
        mobile_friendly=True,
        allowed_prop_keys=frozenset({"dataset_field", "empty_message", "fields"}),
    ),
    "action_panel": RegistryEntry(
        component_type="action_panel",
        display_name="Workflow Resolution Actions",
        category="actions",
        min_col_span=4,
        default_col_span=5,
        max_col_span=12,
        supported_zones=("hero", "primary", "secondary", "sidebar"),
        accessibility_score=14.5,
        mobile_friendly=True,
        allowed_prop_keys=frozenset({"dataset_field", "urgent_only"}),
    ),
}


def is_registered_component(component_type: str) -> bool:
    return component_type in COMPONENT_REGISTRY


def sanitize_component_props(component_type: ComponentType, raw_props: Dict[str, Any]) -> Dict[str, Any]:
    """Strip any disallowed or arbitrary props outside the component registry schema."""
    entry = COMPONENT_REGISTRY[component_type]
    sanitized: Dict[str, Any] = {}
    for key, val in raw_props.items():
        if key in entry.allowed_prop_keys:
            sanitized[key] = _sanitize_value(val)
    return sanitized


def _sanitize_value(val: Any) -> Any:
    if isinstance(val, (str, int, float, bool)) or val is None:
        return val
    if isinstance(val, list):
        return [_sanitize_value(item) for item in val[:50]]
    if isinstance(val, dict):
        return {str(k): _sanitize_value(v) for k, v in list(val.items())[:30]}
    return str(val)


def list_registry_metadata() -> List[Dict[str, Any]]:
    return [
        {
            "component_type": e.component_type,
            "display_name": e.display_name,
            "category": e.category,
            "default_col_span": e.default_col_span,
            "accessibility_score": e.accessibility_score,
        }
        for e in COMPONENT_REGISTRY.values()
    ]
