from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.intent import (
    AIMode,
    ContextInterpretation,
    DeviceContextInput,
    IntentAnalysisResult,
    IntentCategory,
    PriorityLevel,
)


ComponentType = Literal[
    "kpi_grid",
    "line_chart",
    "bar_chart",
    "pie_chart",
    "data_table",
    "search_panel",
    "filter_bar",
    "timeline",
    "transaction_list",
    "comparison_panel",
    "analytics_widget",
    "detail_panel",
    "action_panel",
    "notification_banner",
    "insight_card",
]

LayoutMode = Literal[
    "executive_grid",
    "split_focus",
    "triage_command",
    "compact_stream",
    "accessible_linear",
]

ComponentZone = Literal["hero", "primary", "secondary", "sidebar"]


class ScoreBreakdown(BaseModel):
    intent_relevance: float
    task_importance: float
    user_preference_boost: float
    urgency_alignment: float
    screen_fit: float
    accessibility_fit: float
    feedback_delta: float
    total_score: float
    rationale: str


class ComponentConfig(BaseModel):
    id: str
    component_type: ComponentType
    title: str
    subtitle: str = ""
    zone: ComponentZone = "primary"
    order: int = Field(ge=0)
    col_span: int = Field(ge=1, le=12, default=6)
    priority_score: float
    score_breakdown: ScoreBreakdown
    pinned: bool = False
    hidden: bool = False
    nav_section_id: str
    props: Dict[str, Any] = Field(default_factory=dict)


class AdaptiveNavItem(BaseModel):
    id: str
    label: str
    description: str
    step_order: int
    target_component_id: str
    badge: Optional[str] = None
    urgency: PriorityLevel = "medium"


class TransformationExplanation(BaseModel):
    summary: str
    intent_reasoning: str
    context_adjustments: List[str] = Field(default_factory=list)
    navigation_rationale: str
    components_added: List[str] = Field(default_factory=list)
    components_removed: List[str] = Field(default_factory=list)
    components_reordered: List[str] = Field(default_factory=list)
    layout_changed: bool = False
    previous_layout: Optional[str] = None
    new_layout: str


class WorkspaceConfigSchema(BaseModel):
    workspace_title: str
    objective: str
    intent_category: IntentCategory
    layout_mode: LayoutMode
    density: Literal["compact", "comfortable", "spacious"]
    urgency: PriorityLevel
    ai_mode: AIMode
    provider_name: str
    intent_analysis: IntentAnalysisResult
    context_applied: ContextInterpretation
    adaptive_navigation: List[AdaptiveNavItem]
    components: List[ComponentConfig]
    dataset_key: str
    dataset_snapshot: Dict[str, Any]
    explanation: TransformationExplanation
    stage_timings_ms: Dict[str, float] = Field(default_factory=dict)


class MorphRequest(BaseModel):
    objective: str = Field(min_length=3, max_length=1000)
    device_context: DeviceContextInput = Field(default_factory=DeviceContextInput)
    override_layout: Optional[LayoutMode] = None
    from_workspace_id: Optional[UUID] = None


class FetchDatasetUrlRequest(BaseModel):
    url: str = Field(min_length=8, max_length=1000)
    objective: str = Field(
        default="Analyze live external API metrics, top segments, and records.",
        min_length=3,
        max_length=1000,
    )
    device_context: DeviceContextInput = Field(default_factory=DeviceContextInput)


class WorkspaceActionRequest(BaseModel):
    action_id: str = Field(min_length=1, max_length=120)
    target_item_id: Optional[str] = Field(default=None, max_length=120)
    params: Dict[str, Any] = Field(default_factory=dict)


class WorkspaceLayoutUpdateRequest(BaseModel):
    layout_mode: Optional[LayoutMode] = None
    pinned_component_ids: Optional[List[str]] = None
    hidden_component_ids: Optional[List[str]] = None
    component_order: Optional[List[str]] = None


class WorkspaceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    title: str
    objective: str
    intent_category: IntentCategory
    layout_mode: LayoutMode
    is_active: bool
    is_restored: bool
    parent_workspace_id: Optional[UUID] = None
    created_at: datetime
    updated_at: datetime
    version: int = 1
    generation_latency_ms: float = 0.0
    config: WorkspaceConfigSchema


class WorkspaceSummary(BaseModel):
    id: UUID
    title: str
    objective: str
    intent_category: IntentCategory
    layout_mode: LayoutMode
    is_active: bool
    is_restored: bool
    component_count: int
    ai_mode: AIMode
    generation_latency_ms: float
    created_at: datetime


class TransformationHistoryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    from_workspace_id: Optional[UUID] = None
    to_workspace_id: UUID
    intent_summary: str
    from_category: Optional[str] = None
    to_category: str
    changes_summary: Dict[str, Any]
    total_latency_ms: float
    ui_transform_ms: Optional[float] = None
    created_at: datetime
