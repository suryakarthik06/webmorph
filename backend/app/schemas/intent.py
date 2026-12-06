from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


IntentCategory = Literal[
    "financial_investigation",
    "sales_analysis",
    "project_management",
    "incident_monitoring",
    "executive_overview",
]

PriorityLevel = Literal["low", "medium", "high", "critical"]
DeviceType = Literal["desktop", "tablet", "mobile"]
AIMode = Literal["llm", "deterministic_fallback"]


class ExtractedEntities(BaseModel):
    metrics: List[str] = Field(default_factory=list)
    dimensions: List[str] = Field(default_factory=list)
    filters: Dict[str, Any] = Field(default_factory=dict)
    targets: List[str] = Field(default_factory=list)
    focus_keywords: List[str] = Field(default_factory=list)


class IntentAnalysisResult(BaseModel):
    raw_prompt: str
    intent_category: IntentCategory
    workspace_title: str
    entities: ExtractedEntities
    time_range: Optional[str] = None
    constraints: List[str] = Field(default_factory=list)
    priority: PriorityLevel = "medium"
    required_components: List[str] = Field(default_factory=list)
    expected_workflow: List[str] = Field(default_factory=list)
    confidence: float = Field(ge=0.0, le=1.0)
    ai_mode: AIMode = "deterministic_fallback"
    provider_name: str = "deterministic"
    reasoning: str = ""
    latency_ms: float = 0.0


class DeviceContextInput(BaseModel):
    device_type: DeviceType = "desktop"
    screen_width: int = Field(default=1440, ge=320, le=5120)
    screen_height: int = Field(default=900, ge=320, le=3000)
    viewport_breakpoint: Optional[str] = None


class ContextInterpretation(BaseModel):
    device_type: DeviceType
    screen_width: int
    screen_height: int
    grid_columns: int = Field(ge=1, le=12)
    recommended_density: Literal["compact", "comfortable", "spacious"]
    recommended_layout: Literal[
        "executive_grid",
        "split_focus",
        "triage_command",
        "compact_stream",
        "accessible_linear",
    ]
    max_visible_components: int = Field(ge=3, le=12)
    urgency_level: PriorityLevel
    chart_mode: Literal["full", "simplified", "tabular_first"]
    accessibility_flags: Dict[str, bool] = Field(default_factory=dict)
    recent_categories: List[str] = Field(default_factory=list)
    context_notes: List[str] = Field(default_factory=list)
