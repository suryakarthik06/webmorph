from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.intent import IntentCategory


FeedbackType = Literal[
    "pin",
    "unpin",
    "hide",
    "unhide",
    "reorder",
    "reject",
    "upvote",
    "layout_change",
]


class ComponentFeedbackCreate(BaseModel):
    workspace_id: Optional[UUID] = None
    intent_category: IntentCategory
    component_id: str = Field(min_length=1, max_length=120)
    component_type: str = Field(min_length=1, max_length=60)
    feedback_type: FeedbackType
    reason: Optional[str] = Field(default=None, max_length=255)
    meta: Dict[str, Any] = Field(default_factory=dict)


class ComponentFeedbackRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    workspace_id: Optional[UUID] = None
    intent_category: str
    component_id: str
    component_type: str
    feedback_type: str
    weight_delta: float
    reason: Optional[str] = None
    created_at: datetime


class InteractionCreate(BaseModel):
    workspace_id: Optional[UUID] = None
    event_type: str = Field(min_length=1, max_length=60)
    target_id: Optional[str] = Field(default=None, max_length=120)
    intent_category: Optional[str] = Field(default=None, max_length=80)
    payload: Dict[str, Any] = Field(default_factory=dict)


class InteractionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    workspace_id: Optional[UUID] = None
    event_type: str
    target_id: Optional[str] = None
    intent_category: Optional[str] = None
    payload: Dict[str, Any]
    created_at: datetime


class ComponentWeightItem(BaseModel):
    intent_category: str
    component_type: str
    net_weight_delta: float
    feedback_count: int


class TransformTimingReport(BaseModel):
    transformation_id: UUID
    ui_transform_ms: float = Field(ge=0.0, le=60000.0)


class EvaluationMetricsResponse(BaseModel):
    total_intents_processed: int
    total_transformations: int
    avg_intent_latency_ms: float
    avg_generation_latency_ms: float
    avg_total_backend_ms: float
    avg_ui_transform_ms: float
    avg_component_relevance_score: float
    user_correction_frequency: float
    successful_task_completion_rate: float
    category_distribution: Dict[str, int]
    ai_mode_breakdown: Dict[str, int]


class BenchmarkCaseResult(BaseModel):
    prompt: str
    expected_category: str
    predicted_category: str
    expected_priority: str
    predicted_priority: str
    matched_category: bool
    component_relevance_recall: float
    latency_ms: float


class BenchmarkRunResponse(BaseModel):
    dataset_size: int
    classification_accuracy: float
    priority_accuracy: float
    avg_component_recall: float
    avg_latency_ms: float
    p95_latency_ms: float
    ai_mode: str
    cases: List[BenchmarkCaseResult]
