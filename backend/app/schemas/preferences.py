from __future__ import annotations

from datetime import datetime
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


ThemeMode = Literal["system", "light", "dark"]
DensityMode = Literal["compact", "comfortable", "spacious"]
DefaultLayoutMode = Literal[
    "adaptive",
    "executive_grid",
    "split_focus",
    "triage_command",
    "compact_stream",
    "accessible_linear",
]
AIProviderPref = Literal["auto", "deterministic", "openai", "anthropic", "gemini", "ollama"]
GeminiModelPref = Literal[
    "gemini-4-hydrogen",
    "gemini-3.5-flash-lite",
    "gemini-4-neon",
    "gemini-4-argon",
]


class UserPreferenceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    theme: ThemeMode
    density: DensityMode
    default_layout: DefaultLayoutMode
    high_contrast: bool
    reduced_motion: bool
    large_text: bool
    screen_reader_optimized: bool
    keyboard_first: bool
    preferred_components: List[str]
    hidden_components: List[str]
    ai_provider_preference: AIProviderPref
    preferred_gemini_model: str = "gemini-4-hydrogen"
    updated_at: datetime


class UserPreferenceUpdate(BaseModel):
    theme: Optional[ThemeMode] = None
    density: Optional[DensityMode] = None
    default_layout: Optional[DefaultLayoutMode] = None
    high_contrast: Optional[bool] = None
    reduced_motion: Optional[bool] = None
    large_text: Optional[bool] = None
    screen_reader_optimized: Optional[bool] = None
    keyboard_first: Optional[bool] = None
    preferred_components: Optional[List[str]] = Field(default=None, max_length=20)
    hidden_components: Optional[List[str]] = Field(default=None, max_length=20)
    ai_provider_preference: Optional[AIProviderPref] = None
    preferred_gemini_model: Optional[GeminiModelPref] = None
