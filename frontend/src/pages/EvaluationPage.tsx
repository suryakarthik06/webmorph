import { useEffect, useMemo, useState } from "react";
import { Activity, CheckCircle2, Play, Sparkles } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/services/api";
import type { BenchmarkResult, ComponentWeightItem, EvaluationMetrics } from "@/types/webmorph";

const CAT_COLORS = ["#E082FF", "#A31AFF", "#8A2BE2", "#B829FF", "#6A0DAD"];

export function EvaluationPage() {
  const [metrics, setMetrics] = useState<EvaluationMetrics | null>(null);
  const [weights, setWeights] = useState<ComponentWeightItem[]>([]);
  const [benchmark, setBenchmark] = useState<BenchmarkResult | null>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    Promise.all([api.getEvaluationMetrics(), api.getLearnedWeights()])
      .then(([m, w]) => {
        setMetrics(m);
        setWeights(w);
      })
      .catch(() => {});
  }, []);

  const categoryData = useMemo(() => {
    if (!metrics) return [];
    return Object.entries(metrics.category_distribution).map(([name, count]) => ({
      name: name.replace(/_/g, " "),
      count,
    }));
  }, [metrics]);

  const latencySummaryData = useMemo(() => {
    if (!metrics) return [];
    return [
      { stage: "Intent Engine", ms: metrics.avg_intent_latency_ms },
      { stage: "UI Generation", ms: metrics.avg_generation_latency_ms },
      { stage: "Backend Total", ms: metrics.avg_total_backend_ms },
      { stage: "UI Render", ms: metrics.avg_ui_transform_ms },
    ];
  }, [metrics]);

  const benchmarkChartData = useMemo(() => {
    if (!benchmark) return [];
    return benchmark.cases.map((c, idx) => ({
      case: `Case ${idx + 1}`,
      recall_pct: Math.round(c.component_relevance_recall * 100),
      latency_ms: c.latency_ms,
    }));
  }, [benchmark]);

  const handleRunBenchmark = async () => {
    setRunning(true);
    try {
      const res = await api.runBenchmark();
      setBenchmark(res);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Performance & Adaptation Evaluation</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Genuine measured backend/UI latencies, deterministic adaptation weights, and live
            benchmark validation across 14 natural-language objectives.
          </p>
        </div>

        <Button
          onClick={handleRunBenchmark}
          disabled={running}
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          {running ? "Running Benchmark..." : "Run 14-Case Intent Benchmark"}
        </Button>
      </div>

      {metrics && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="wm-glass-card">
              <CardHeader className="pb-1">
                <CardDescription>Avg Intent Processing</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {metrics.avg_intent_latency_ms} ms
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Across {metrics.total_intents_processed} recorded intents
              </CardContent>
            </Card>

            <Card className="wm-glass-card">
              <CardHeader className="pb-1">
                <CardDescription>Avg Workspace Generation</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {metrics.avg_total_backend_ms} ms
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                UI Render avg: {metrics.avg_ui_transform_ms} ms
              </CardContent>
            </Card>

            <Card className="wm-glass-card">
              <CardHeader className="pb-1">
                <CardDescription>Component Relevance Score</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {Math.round(metrics.avg_component_relevance_score * 100)}%
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Normalized priority fit across active widgets
              </CardContent>
            </Card>

            <Card className="wm-glass-card">
              <CardHeader className="pb-1">
                <CardDescription>Correction Frequency</CardDescription>
                <CardTitle className="text-2xl tabular-nums">
                  {metrics.user_correction_frequency}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Task completion signal: {Math.round(metrics.successful_task_completion_rate * 100)}%
              </CardContent>
            </Card>
          </div>

          <div className="wm-glass-elevated flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs">
            <span className="font-medium text-muted-foreground">Recorded Engine Execution Mix:</span>
            <div className="flex flex-wrap gap-2">
              {Object.entries(metrics.ai_mode_breakdown).map(([mode, count]) => (
                <Badge key={mode} variant={mode === "llm" ? "positive" : "default"}>
                  {mode.replace(/_/g, " ")}: {count} runs
                </Badge>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Card className="wm-glass-card lg:col-span-7">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Measured Pipeline Latency Breakdown (ms)</CardTitle>
                <CardDescription>Average execution duration by engine stage</CardDescription>
              </CardHeader>
              <CardContent className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={latencySummaryData} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis
                      dataKey="stage"
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--wm-glass-modal)",
                        borderColor: "var(--wm-glass-border)",
                        borderRadius: "12px",
                        color: "var(--wm-text-primary)",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="ms" name="Latency (ms)" fill="#A31AFF" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="wm-glass-card lg:col-span-5">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Intent Category Mix</CardTitle>
                <CardDescription>Distribution of classified objectives</CardDescription>
              </CardHeader>
              <CardContent className="h-60">
                {categoryData.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                    Submit workspace intents to populate category distribution.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        dataKey="count"
                        nameKey="name"
                        innerRadius={48}
                        outerRadius={78}
                        paddingAngle={3}
                        stroke="hsl(var(--card))"
                        strokeWidth={2}
                      >
                        {categoryData.map((_e, idx) => (
                          <Cell key={idx} fill={CAT_COLORS[idx % CAT_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--wm-glass-modal)",
                          borderColor: "var(--wm-glass-border)",
                          borderRadius: "12px",
                          color: "var(--wm-text-primary)",
                          fontSize: "12px",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {benchmark && (
        <Card className="wm-glass-card">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                  Benchmark Run Summary ({benchmark.dataset_size} Natural-Language Cases)
                </CardTitle>
                <CardDescription>
                  Engine mode: {benchmark.ai_mode} • Avg latency: {benchmark.avg_latency_ms} ms •
                  p95: {benchmark.p95_latency_ms} ms
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="positive">
                  Intent Accuracy: {Math.round(benchmark.classification_accuracy * 100)}%
                </Badge>
                <Badge variant="default">
                  Priority Accuracy: {Math.round(benchmark.priority_accuracy * 100)}%
                </Badge>
                <Badge variant="secondary">
                  Component Recall: {Math.round(benchmark.avg_component_recall * 100)}%
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={benchmarkChartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis
                    dataKey="case"
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--wm-glass-modal)",
                      borderColor: "var(--wm-glass-border)",
                      borderRadius: "12px",
                      color: "var(--wm-text-primary)",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="recall_pct"
                    name="Component Recall (%)"
                    fill="#10B981"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <caption className="visually-hidden">Intent classification benchmark cases</caption>
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th scope="col" className="py-2 pr-3">Objective Prompt</th>
                    <th scope="col" className="py-2 pr-3">Expected</th>
                    <th scope="col" className="py-2 pr-3">Predicted</th>
                    <th scope="col" className="py-2 pr-3">Comp Recall</th>
                    <th scope="col" className="py-2 pr-3">Latency</th>
                  </tr>
                </thead>
                <tbody>
                  {benchmark.cases.map((c, idx) => (
                    <tr key={idx} className="border-b border-border/50">
                      <td className="py-2 pr-3 font-medium">{c.prompt}</td>
                      <td className="py-2 pr-3">{c.expected_category}</td>
                      <td className="py-2 pr-3">
                        <Badge variant={c.matched_category ? "positive" : "critical"}>
                          {c.predicted_category}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3 tabular-nums">
                        {Math.round(c.component_relevance_recall * 100)}%
                      </td>
                      <td className="py-2 pr-3 tabular-nums">{c.latency_ms} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="wm-glass-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
            Persisted Adaptation Weights (Engine 6)
          </CardTitle>
          <CardDescription>
            Deterministic score deltas derived from your pin, hide, reorder, and reject feedback
            stored in database history.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {weights.length === 0 ? (
            <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
              <Activity className="h-4 w-4" aria-hidden="true" />
              No explicit component feedback logged yet. Pin or hide widgets in your workspace to
              see adaptation deltas update here.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <caption className="visually-hidden">Component priority adaptation weights</caption>
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th scope="col" className="py-2 pr-3">Intent Category</th>
                  <th scope="col" className="py-2 pr-3">Component Type</th>
                  <th scope="col" className="py-2 pr-3">Net Score Delta</th>
                  <th scope="col" className="py-2 pr-3">Feedback Events</th>
                </tr>
              </thead>
              <tbody>
                {weights.map((w, i) => (
                  <tr key={i} className="border-b border-border/50">
                    <td className="py-2 pr-3 capitalize">{w.intent_category.replace(/_/g, " ")}</td>
                    <td className="py-2 pr-3 font-mono">{w.component_type}</td>
                    <td className="py-2 pr-3">
                      <Badge variant={w.net_weight_delta >= 0 ? "positive" : "warning"}>
                        {w.net_weight_delta >= 0 ? "+" : ""}
                        {w.net_weight_delta}
                      </Badge>
                    </td>
                    <td className="py-2 pr-3 tabular-nums">{w.feedback_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
