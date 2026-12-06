from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Optional

from app.models.user import UserPreference
from app.schemas.intent import ContextInterpretation, IntentAnalysisResult
from app.schemas.workspace import ComponentConfig, ComponentType, ComponentZone, ScoreBreakdown
from app.ui_generation.registry import COMPONENT_REGISTRY, sanitize_component_props


@dataclass
class CandidateComponent:
    id: str
    component_type: ComponentType
    title: str
    subtitle: str
    preferred_zone: ComponentZone
    base_intent_relevance: float  # 0..40
    base_task_importance: float   # 0..25
    preferred_col_span: int
    nav_section_id: str
    props: Dict


class ComponentPrioritizationEngine:
    """Engine 4: Deterministic multi-factor scoring and responsive layout assignment."""

    def prioritize(
        self,
        candidates: List[CandidateComponent],
        intent: IntentAnalysisResult,
        context: ContextInterpretation,
        preferences: Optional[UserPreference],
        feedback_weights: Dict[str, float],
        pinned_ids: Optional[List[str]] = None,
        hidden_ids: Optional[List[str]] = None,
        custom_order: Optional[List[str]] = None,
    ) -> List[ComponentConfig]:
        pinned_set = set(pinned_ids or [])
        hidden_set = set(hidden_ids or [])
        pref_types = set(preferences.preferred_components if preferences else [])
        hidden_types = set(preferences.hidden_components if preferences else [])

        scored_items: List[tuple[float, CandidateComponent, ScoreBreakdown, bool, bool]] = []

        for idx, cand in enumerate(candidates):
            entry = COMPONENT_REGISTRY[cand.component_type]

            # 1. Intent relevance (0..40) + explicit prompt match boost
            intent_rel = cand.base_intent_relevance
            if cand.component_type in intent.required_components:
                intent_rel = min(40.0, intent_rel + 4.0)

            # 2. Task importance (0..25)
            task_imp = cand.base_task_importance

            # 3. User explicit preferences (-15..+20)
            pref_boost = 0.0
            if cand.component_type in pref_types:
                pref_boost += 14.0
            if cand.component_type in hidden_types:
                pref_boost -= 15.0

            # 4. Urgency alignment (0..15)
            urgency_score = 0.0
            if intent.priority in ("critical", "high"):
                if cand.component_type in ("notification_banner", "action_panel", "kpi_grid", "detail_panel", "transaction_list"):
                    urgency_score = 14.0 if intent.priority == "critical" else 9.0
                elif cand.component_type in ("insight_card", "timeline"):
                    urgency_score = 7.0
                else:
                    urgency_score = 3.0
            else:
                urgency_score = 5.0

            # 5. Screen availability & device fit (-10..+10)
            if context.device_type == "mobile":
                if cand.component_type in ("kpi_grid", "transaction_list", "action_panel", "notification_banner", "insight_card"):
                    screen_fit = 8.0
                elif cand.component_type in ("data_table", "comparison_panel"):
                    screen_fit = 2.0
                else:
                    screen_fit = 4.0
            else:
                screen_fit = 8.0

            # 6. Accessibility alignment (-5..+15)
            a11y_fit = 0.0
            if context.accessibility_flags.get("screen_reader_optimized") or context.accessibility_flags.get("keyboard_first"):
                a11y_fit = entry.accessibility_score - 5.0
                if context.chart_mode == "tabular_first" and entry.category == "visualization":
                    a11y_fit -= 6.0
            elif context.accessibility_flags.get("large_text"):
                a11y_fit = 4.0 if entry.category in ("metrics", "data", "actions") else 1.0

            # 7. Historical feedback delta (-25..+30)
            fb_delta = float(feedback_weights.get(cand.component_type, 0.0))

            is_pinned = cand.id in pinned_set
            is_hidden = (cand.id in hidden_set) or (cand.component_type in hidden_types and not is_pinned)

            pin_bonus = 35.0 if is_pinned else 0.0
            total = round(
                intent_rel + task_imp + pref_boost + urgency_score + screen_fit + a11y_fit + fb_delta + pin_bonus,
                2,
            )

            rationale_parts = [
                f"intent={intent_rel:.1f}",
                f"task={task_imp:.1f}",
                f"urgency={urgency_score:.1f}",
            ]
            if fb_delta != 0:
                rationale_parts.append(f"feedback={fb_delta:+.1f}")
            if a11y_fit != 0:
                rationale_parts.append(f"a11y={a11y_fit:+.1f}")
            if is_pinned:
                rationale_parts.append("PINNED")

            breakdown = ScoreBreakdown(
                intent_relevance=round(intent_rel, 2),
                task_importance=round(task_imp, 2),
                user_preference_boost=round(pref_boost, 2),
                urgency_alignment=round(urgency_score, 2),
                screen_fit=round(screen_fit, 2),
                accessibility_fit=round(a11y_fit, 2),
                feedback_delta=round(fb_delta, 2),
                total_score=total,
                rationale=", ".join(rationale_parts),
            )
            scored_items.append((total, cand, breakdown, is_pinned, is_hidden))

        # Sort by custom order if supplied, otherwise deterministic score descending
        if custom_order:
            order_index = {cid: i for i, cid in enumerate(custom_order)}
            scored_items.sort(
                key=lambda item: (
                    0 if item[3] else 1,  # Pinned first
                    order_index.get(item[1].id, 999),
                    -item[0],
                )
            )
        else:
            scored_items.sort(
                key=lambda item: (
                    0 if item[1].preferred_zone == "hero" and not item[4] else 1,
                    0 if item[3] else 1,
                    -item[0],
                )
            )

        # Cap non-pinned visible items if exceeding context limit (mark overflow as hidden=True? No, keep top N visible)
        visible_count = 0
        final_configs: List[ComponentConfig] = []

        for order_idx, (total, cand, breakdown, is_pinned, is_hidden) in enumerate(scored_items):
            if not is_hidden:
                if visible_count >= context.max_visible_components and not is_pinned:
                    is_hidden = True
                else:
                    visible_count += 1

            col_span = self._resolve_col_span(
                cand=cand,
                context=context,
            )
            zone = self._resolve_zone(cand, context)

            final_configs.append(
                ComponentConfig(
                    id=cand.id,
                    component_type=cand.component_type,
                    title=cand.title,
                    subtitle=cand.subtitle,
                    zone=zone,
                    order=order_idx,
                    col_span=col_span,
                    priority_score=total,
                    score_breakdown=breakdown,
                    pinned=is_pinned,
                    hidden=is_hidden,
                    nav_section_id=cand.nav_section_id,
                    props=sanitize_component_props(cand.component_type, cand.props),
                )
            )

        return final_configs

    def _resolve_col_span(self, cand: CandidateComponent, context: ContextInterpretation) -> int:
        cols = context.grid_columns
        layout = context.recommended_layout
        if layout in ("accessible_linear", "compact_stream") or cols <= 4:
            return cols
        if cand.preferred_zone == "hero":
            return cols
        if cols == 8:  # Tablet
            return 8 if cand.preferred_col_span >= 8 else 4
        # Desktop 12-column grid
        if layout == "triage_command" and cand.component_type == "action_panel":
            return 12
        return max(4, min(12, cand.preferred_col_span))

    def _resolve_zone(self, cand: CandidateComponent, context: ContextInterpretation) -> ComponentZone:
        if context.recommended_layout == "accessible_linear":
            return "hero" if cand.preferred_zone == "hero" else "primary"
        return cand.preferred_zone
