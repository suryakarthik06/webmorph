from __future__ import annotations

from typing import Dict, List, Optional

from app.models.feedback import InteractionHistory
from app.models.user import UserPreference
from app.schemas.intent import ContextInterpretation, DeviceContextInput, IntentAnalysisResult


class ContextAwarenessEngine:
    """Engine 2: Synthesizes device geometry, user preferences, accessibility, and history."""

    def interpret(
        self,
        intent: IntentAnalysisResult,
        device_context: DeviceContextInput,
        preferences: Optional[UserPreference],
        recent_interactions: List[InteractionHistory],
        override_layout: Optional[str] = None,
    ) -> ContextInterpretation:
        width = device_context.screen_width
        device_type = device_context.device_type
        if width < 768 and device_type == "desktop":
            device_type = "mobile"
        elif 768 <= width < 1100 and device_type == "desktop":
            device_type = "tablet"

        grid_columns = 12 if device_type == "desktop" else (8 if device_type == "tablet" else 4)

        high_contrast = bool(preferences.high_contrast) if preferences else False
        reduced_motion = bool(preferences.reduced_motion) if preferences else False
        large_text = bool(preferences.large_text) if preferences else False
        screen_reader = bool(preferences.screen_reader_optimized) if preferences else False
        keyboard_first = bool(preferences.keyboard_first) if preferences else False
        pref_density = preferences.density if preferences else "comfortable"
        pref_layout = preferences.default_layout if preferences else "adaptive"

        notes: List[str] = []

        # Density adaptation
        if large_text:
            recommended_density = "spacious"
            notes.append("Enforced spacious density for large-text accessibility")
        elif device_type == "mobile":
            recommended_density = "compact" if intent.priority == "critical" else "comfortable"
            notes.append(f"Adapted spacing for {width}px mobile viewport")
        elif intent.priority == "critical" and pref_density != "spacious":
            recommended_density = "compact"
            notes.append("Compressed card padding to fit critical triage signals above the fold")
        else:
            recommended_density = pref_density  # type: ignore[assignment]

        # Layout adaptation
        if override_layout:
            recommended_layout = override_layout
            notes.append(f"Applied user-selected layout mode '{override_layout}'")
        elif screen_reader or keyboard_first or pref_layout == "accessible_linear":
            recommended_layout = "accessible_linear"
            notes.append("Selected linear accessible column flow for screen reader / keyboard traversal")
        elif device_type == "mobile":
            recommended_layout = "compact_stream"
            notes.append("Switched to single-column compact stream for mobile ergonomics")
        elif pref_layout != "adaptive":
            recommended_layout = pref_layout
            notes.append(f"Honored preferred default layout '{pref_layout}'")
        elif intent.priority == "critical" or intent.intent_category == "incident_monitoring":
            recommended_layout = "triage_command"
            notes.append("Activated high-urgency triage command layout with top remediation strip")
        elif intent.intent_category in ("financial_investigation", "project_management"):
            recommended_layout = "split_focus"
            notes.append("Arranged split diagnostic focus (telemetry + actionable queue)")
        else:
            recommended_layout = "executive_grid"
            notes.append("Configured multi-column executive analytics grid")

        # Max widgets & chart fidelity
        if device_type == "mobile":
            max_visible = 6
            chart_mode = "simplified"
            notes.append("Simplified chart density for touch viewport")
        elif screen_reader:
            max_visible = 8
            chart_mode = "tabular_first"
            notes.append("Elevated structured tables & text insights ahead of visual charts")
        elif device_type == "tablet":
            max_visible = 8
            chart_mode = "full"
        else:
            max_visible = 10
            chart_mode = "full"

        recent_categories: List[str] = []
        for item in recent_interactions[:12]:
            if item.intent_category and item.intent_category not in recent_categories:
                recent_categories.append(item.intent_category)

        if recent_categories and recent_categories[0] != intent.intent_category:
            notes.append(f"Detected workflow shift from '{recent_categories[0].replace('_', ' ')}'")

        a11y_flags: Dict[str, bool] = {
            "high_contrast": high_contrast,
            "reduced_motion": reduced_motion,
            "large_text": large_text,
            "screen_reader_optimized": screen_reader,
            "keyboard_first": keyboard_first,
        }

        return ContextInterpretation(
            device_type=device_type,
            screen_width=width,
            screen_height=device_context.screen_height,
            grid_columns=grid_columns,
            recommended_density=recommended_density,  # type: ignore[arg-type]
            recommended_layout=recommended_layout,  # type: ignore[arg-type]
            max_visible_components=max_visible,
            urgency_level=intent.priority,
            chart_mode=chart_mode,  # type: ignore[arg-type]
            accessibility_flags=a11y_flags,
            recent_categories=recent_categories[:5],
            context_notes=notes,
        )
