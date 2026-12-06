import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, BarChart2, Clock, History, RotateCcw } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

export function HistoryPage() {
  const navigate = useNavigate();
  const history = useWorkspaceStore((s) => s.history);
  const transformations = useWorkspaceStore((s) => s.transformations);
  const loadHistory = useWorkspaceStore((s) => s.loadHistory);
  const restoreWorkspace = useWorkspaceStore((s) => s.restoreWorkspace);

  useEffect(() => {
    loadHistory().catch(() => {});
  }, [loadHistory]);

  const latencyChartData = useMemo(() => {
    return [...transformations]
      .slice(0, 12)
      .reverse()
      .map((tr, idx) => ({
        step: `#${idx + 1} ${tr.to_category.split("_")[0]}`,
        backend_ms: tr.total_latency_ms,
        ui_ms: tr.ui_transform_ms ?? 0,
      }));
  }, [transformations]);

  const handleRestore = async (id: string) => {
    await restoreWorkspace(id);
    navigate("/workspace");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Workspace & Transformation History</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Inspect every generated adaptive layout, compare transformation latencies, and restore any
          prior configuration with one click.
        </p>
      </div>

      {latencyChartData.length > 0 && (
        <Card className="wm-glass-card">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <BarChart2 className="h-4 w-4 text-primary" aria-hidden="true" />
              Transformation Latency History (ms)
            </CardTitle>
            <CardDescription>
              Backend generation vs browser UI morph timing across recent workspace transitions.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={latencyChartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis
                  dataKey="step"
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
                <Bar dataKey="backend_ms" name="Backend (ms)" fill="#E082FF" radius={[6, 6, 0, 0]} />
                <Bar dataKey="ui_ms" name="UI Render (ms)" fill="#A31AFF" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="space-y-3 lg:col-span-7" aria-label="Saved Workspaces">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <History className="h-4 w-4 text-primary" aria-hidden="true" />
            Generated Workspaces ({history.length})
          </h2>

          {history.length === 0 ? (
            <Card className="wm-glass-card">
              <CardContent className="py-8 text-center text-xs text-muted-foreground">
                No workspace snapshots recorded yet. Submit an intent objective to generate one.
              </CardContent>
            </Card>
          ) : (
            history.map((ws) => (
              <Card
                key={ws.id}
                className={ws.is_active ? "wm-glass-card border-primary/50" : "wm-glass-card"}
              >
                <CardHeader className="flex flex-row items-start justify-between gap-3 pb-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-sm">{ws.title}</CardTitle>
                      {ws.is_active && <Badge variant="positive">Active</Badge>}
                      {ws.is_restored && <Badge variant="secondary">Restored</Badge>}
                      <Badge variant="outline" className="capitalize">
                        {ws.layout_mode.replace(/_/g, " ")}
                      </Badge>
                    </div>
                    <CardDescription className="mt-1 line-clamp-2">
                      &ldquo;{ws.objective}&rdquo;
                    </CardDescription>
                  </div>

                  <Button
                    size="sm"
                    variant={ws.is_active ? "outline" : "default"}
                    onClick={() => handleRestore(ws.id)}
                    className="shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Restore
                  </Button>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground tabular-nums">
                  <span>{ws.component_count} visible widgets</span>
                  <span>•</span>
                  <span>{ws.generation_latency_ms} ms generation</span>
                  <span>•</span>
                  <span>{new Date(ws.created_at).toLocaleString()}</span>
                </CardContent>
              </Card>
            ))
          )}
        </section>

        <section className="space-y-3 lg:col-span-5" aria-label="Transformation Timeline">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
            Transformation Audit Log ({transformations.length})
          </h2>

          <div className="space-y-2.5">
            {transformations.map((tr) => (
              <Card key={tr.id} className="wm-glass-card">
                <CardContent className="space-y-2 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-medium">
                      <span className="capitalize text-muted-foreground">
                        {tr.from_category ? tr.from_category.replace(/_/g, " ") : "Initial"}
                      </span>
                      <ArrowRight className="h-3 w-3 text-primary" aria-hidden="true" />
                      <span className="capitalize">{tr.to_category.replace(/_/g, " ")}</span>
                    </div>
                    <Badge variant="outline" className="tabular-nums">
                      {tr.total_latency_ms} ms
                    </Badge>
                  </div>
                  <p className="text-muted-foreground">
                    {String(tr.changes_summary?.summary || tr.intent_summary)}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                    <span>
                      UI Transform: {tr.ui_transform_ms !== null ? `${tr.ui_transform_ms} ms` : "—"}
                    </span>
                    <span>{new Date(tr.created_at).toLocaleTimeString()}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
