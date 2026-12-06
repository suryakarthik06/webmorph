from __future__ import annotations

import math
import time
from typing import Dict, List
from uuid import UUID

from sqlalchemy.orm import Session

from app.datasets.benchmark import BENCHMARK_DATASET
from app.intent.classifier import IntentUnderstandingEngine
from app.models.feedback import ComponentFeedback, InteractionHistory
from app.models.workspace import IntentRequest, TransformationHistory, WorkspaceConfiguration
from app.schemas.feedback import (
    BenchmarkCaseResult,
    BenchmarkRunResponse,
    EvaluationMetricsResponse,
)


class EvaluationService:
    """Computes genuine measured telemetry and executes the benchmark evaluation dataset."""

    def get_metrics(self, db: Session, user_id: UUID) -> EvaluationMetricsResponse:
        intents = db.query(IntentRequest).filter(IntentRequest.user_id == user_id).all()
        transforms = db.query(TransformationHistory).filter(TransformationHistory.user_id == user_id).all()
        configs = (
            db.query(WorkspaceConfiguration)
            .join(WorkspaceConfiguration.workspace)
            .filter_by(user_id=user_id)
            .all()
        )
        feedbacks = db.query(ComponentFeedback).filter(ComponentFeedback.user_id == user_id).all()
        interactions = db.query(InteractionHistory).filter(InteractionHistory.user_id == user_id).all()

        n_intents = len(intents)
        n_transforms = len(transforms)

        avg_intent_ms = round(
            sum(i.processing_latency_ms for i in intents) / n_intents, 2
        ) if n_intents else 0.0
        avg_gen_ms = round(
            sum(c.generation_latency_ms for c in configs) / len(configs), 2
        ) if configs else 0.0
        avg_total_ms = round(
            sum(t.total_latency_ms for t in transforms) / n_transforms, 2
        ) if n_transforms else 0.0

        ui_times = [t.ui_transform_ms for t in transforms if t.ui_transform_ms is not None]
        avg_ui_ms = round(sum(ui_times) / len(ui_times), 2) if ui_times else 0.0

        # Component relevance computed from generated component scores normalized to [0..1]
        comp_scores: List[float] = []
        for c in configs:
            for comp in c.config_json.get("components", []):
                if not comp.get("hidden"):
                    # Typical total score range is 30..90 -> normalize cleanly against 80
                    comp_scores.append(min(1.0, max(0.0, float(comp.get("priority_score", 50.0)) / 80.0)))
        avg_rel = round(sum(comp_scores) / len(comp_scores), 3) if comp_scores else 0.0

        corrections = sum(
            1 for f in feedbacks if f.feedback_type in ("hide", "reject", "reorder", "layout_change")
        )
        correction_freq = round(corrections / max(1, n_transforms), 3) if n_transforms else 0.0

        action_events = sum(1 for i in interactions if i.event_type in ("action_execute", "nav_click", "filter_change"))
        success_rate = round(
            min(1.0, (action_events + max(0, n_transforms - corrections)) / max(1, action_events + n_transforms)),
            3,
        ) if (n_transforms or action_events) else 0.0

        cat_dist: Dict[str, int] = {}
        ai_modes: Dict[str, int] = {}
        for i in intents:
            cat_dist[i.intent_category] = cat_dist.get(i.intent_category, 0) + 1
            ai_modes[i.ai_mode] = ai_modes.get(i.ai_mode, 0) + 1

        return EvaluationMetricsResponse(
            total_intents_processed=n_intents,
            total_transformations=n_transforms,
            avg_intent_latency_ms=avg_intent_ms,
            avg_generation_latency_ms=avg_gen_ms,
            avg_total_backend_ms=avg_total_ms,
            avg_ui_transform_ms=avg_ui_ms,
            avg_component_relevance_score=avg_rel,
            user_correction_frequency=correction_freq,
            successful_task_completion_rate=success_rate,
            category_distribution=cat_dist,
            ai_mode_breakdown=ai_modes,
        )

    async def run_benchmark(self) -> BenchmarkRunResponse:
        engine = IntentUnderstandingEngine()
        results: List[BenchmarkCaseResult] = []
        latencies: List[float] = []
        cat_matches = 0
        prio_matches = 0
        recalls: List[float] = []
        last_mode = "deterministic_fallback"

        for case in BENCHMARK_DATASET:
            t0 = time.perf_counter()
            res = await engine.analyze(case["prompt"], override_provider="deterministic")
            elapsed = round((time.perf_counter() - t0) * 1000.0, 2)
            latencies.append(elapsed)
            last_mode = res.ai_mode

            cat_ok = res.intent_category == case["expected_category"]
            prio_ok = res.priority == case["expected_priority"]
            if cat_ok:
                cat_matches += 1
            if prio_ok:
                prio_matches += 1

            expected_set = set(case["expected_components"])
            predicted_set = set(res.required_components)
            recall = round(len(expected_set & predicted_set) / max(1, len(expected_set)), 3)
            recalls.append(recall)

            results.append(
                BenchmarkCaseResult(
                    prompt=case["prompt"],
                    expected_category=case["expected_category"],
                    predicted_category=res.intent_category,
                    expected_priority=case["expected_priority"],
                    predicted_priority=res.priority,
                    matched_category=cat_ok,
                    component_relevance_recall=recall,
                    latency_ms=elapsed,
                )
            )

        sorted_lat = sorted(latencies)
        p95_idx = min(len(sorted_lat) - 1, max(0, math.ceil(0.95 * len(sorted_lat)) - 1))
        n = len(results)

        return BenchmarkRunResponse(
            dataset_size=n,
            classification_accuracy=round(cat_matches / max(1, n), 3),
            priority_accuracy=round(prio_matches / max(1, n), 3),
            avg_component_recall=round(sum(recalls) / max(1, n), 3),
            avg_latency_ms=round(sum(latencies) / max(1, n), 2),
            p95_latency_ms=sorted_lat[p95_idx] if sorted_lat else 0.0,
            ai_mode=last_mode,
            cases=results,
        )
