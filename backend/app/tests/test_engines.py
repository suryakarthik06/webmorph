from __future__ import annotations

import pytest

from app.context.interpreter import ContextAwarenessEngine
from app.intent.classifier import IntentUnderstandingEngine
from app.models.user import UserPreference
from app.navigation.builder import AdaptiveNavigationEngine
from app.prioritization.scorer import ComponentPrioritizationEngine
from app.schemas.intent import DeviceContextInput
from app.schemas.workspace import WorkspaceConfigSchema
from app.services.evaluation_service import EvaluationService
from app.ui_generation.generator import DynamicUIGenerationEngine
from app.ui_generation.registry import COMPONENT_REGISTRY, is_registered_component, sanitize_component_props


@pytest.mark.asyncio
async def test_intent_classification_and_entities():
    engine = IntentUnderstandingEngine()

    res1 = await engine.analyze(
        "Investigate today's failed transactions and identify the most common failure reasons.",
        override_provider="deterministic",
    )
    assert res1.intent_category == "financial_investigation"
    assert res1.priority in ("high", "critical")
    assert res1.time_range == "Today (last 24h)"
    assert "sort:frequency_desc" in res1.constraints
    assert "failure_count" in res1.entities.metrics

    res2 = await engine.analyze(
        "Compare the sales performance of our top five products this quarter.",
        override_provider="deterministic",
    )
    assert res2.intent_category == "sales_analysis"
    assert "limit:top_5" in res2.constraints
    assert "top_5_items" in res2.entities.targets

    res3 = await engine.analyze(
        "Show overdue tasks and prioritize what needs immediate attention.",
        override_provider="deterministic",
    )
    assert res3.intent_category == "project_management"
    assert res3.priority in ("high", "critical")

    res4 = await engine.analyze(
        "Show critical system alerts that require immediate attention.",
        override_provider="deterministic",
    )
    assert res4.intent_category == "incident_monitoring"
    assert res4.priority == "critical"


def test_component_registry_rejects_arbitrary_components_and_props():
    assert is_registered_component("kpi_grid")
    assert is_registered_component("action_panel")
    assert not is_registered_component("arbitrary_script_widget")
    assert not is_registered_component("raw_html_block")
    assert len(COMPONENT_REGISTRY) == 15

    cleaned = sanitize_component_props(
        "notification_banner",
        {
            "severity": "critical",
            "headline": "Alert",
            "__proto__": "bad",
            "onclick": "alert(1)",
        },
    )
    assert cleaned == {"severity": "critical", "headline": "Alert"}


@pytest.mark.asyncio
async def test_context_prioritization_and_adaptive_navigation():
    intent_engine = IntentUnderstandingEngine()
    ctx_engine = ContextAwarenessEngine()
    ui_gen = DynamicUIGenerationEngine()
    scorer = ComponentPrioritizationEngine()
    nav_builder = AdaptiveNavigationEngine()

    intent = await intent_engine.analyze(
        "Show critical system alerts that require immediate attention.",
        override_provider="deterministic",
    )

    # Desktop urgent context
    ctx_desktop = ctx_engine.interpret(
        intent=intent,
        device_context=DeviceContextInput(device_type="desktop", screen_width=1440, screen_height=900),
        preferences=None,
        recent_interactions=[],
    )
    assert ctx_desktop.recommended_layout == "triage_command"
    assert ctx_desktop.grid_columns == 12

    # Mobile & accessible context
    sr_prefs = UserPreference(screen_reader_optimized=True, large_text=True, density="comfortable")
    ctx_a11y = ctx_engine.interpret(
        intent=intent,
        device_context=DeviceContextInput(device_type="mobile", screen_width=390, screen_height=844),
        preferences=sr_prefs,
        recent_interactions=[],
    )
    assert ctx_a11y.recommended_layout == "accessible_linear"
    assert ctx_a11y.recommended_density == "spacious"
    assert ctx_a11y.grid_columns == 4

    candidates, dataset = ui_gen.build_candidates(intent, ctx_desktop)
    components = scorer.prioritize(
        candidates=candidates,
        intent=intent,
        context=ctx_desktop,
        preferences=None,
        feedback_weights={"action_panel": 20.0},
    )
    nav_items = nav_builder.build(intent, components)

    assert len(components) >= 6
    assert len(nav_items) >= 4
    action_comp = next(c for c in components if c.component_type == "action_panel")
    assert action_comp.score_breakdown.feedback_delta == 20.0

    # Validate full WorkspaceConfigSchema
    cfg = WorkspaceConfigSchema(
        workspace_title=intent.workspace_title,
        objective=intent.raw_prompt,
        intent_category=intent.intent_category,
        layout_mode=ctx_desktop.recommended_layout,
        density=ctx_desktop.recommended_density,
        urgency=ctx_desktop.urgency_level,
        ai_mode=intent.ai_mode,
        provider_name=intent.provider_name,
        intent_analysis=intent,
        context_applied=ctx_desktop,
        adaptive_navigation=nav_items,
        components=components,
        dataset_key=str(dataset["dataset_key"]),
        dataset_snapshot=dataset,
        explanation={
            "summary": "Test config",
            "intent_reasoning": intent.reasoning,
            "context_adjustments": ctx_desktop.context_notes,
            "navigation_rationale": "Test",
            "new_layout": ctx_desktop.recommended_layout,
        },
    )
    assert cfg.intent_category == "incident_monitoring"


@pytest.mark.asyncio
async def test_benchmark_evaluation_accuracy():
    res = await EvaluationService().run_benchmark()
    assert res.dataset_size == 14
    assert res.classification_accuracy >= 0.9
    assert res.avg_component_recall >= 0.75
