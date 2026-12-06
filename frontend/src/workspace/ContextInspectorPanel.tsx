import { Eye, Layers, Cpu, Clock, ArrowRightLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

export function ContextInspectorPanel() {
  const current = useWorkspaceStore((s) => s.current);
  const lastUiTransformMs = useWorkspaceStore((s) => s.lastUiTransformMs);
  const sendFeedback = useWorkspaceStore((s) => s.sendComponentFeedback);

  if (!current) return null;

  const { config } = current;
  const { intent_analysis: intent, context_applied: ctx, explanation, stage_timings_ms } = config;
  const hiddenComponents = config.components.filter((c) => c.hidden);

  return (
    <aside aria-label="Context and Transformation Inspector" className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-muted-foreground">
              <Cpu className="h-3.5 w-3.5 text-[#A31AFF] dark:text-[#E082FF]" aria-hidden="true" />
              Intent & Context
            </CardTitle>
            <Badge variant={intent.priority === "critical" ? "critical" : intent.priority === "high" ? "warning" : "default"}>
              {intent.priority} priority
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <div>
            <p className="font-medium text-foreground">
              {intent.intent_category.replace(/_/g, " ")}
            </p>
            <p className="mt-0.5 text-muted-foreground">{intent.reasoning}</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[var(--wm-glass-border)] bg-[var(--wm-glass-base)] p-3 tabular-nums">
            <div>
              <span className="text-[11px] text-muted-foreground">Confidence</span>
              <p className="font-semibold">{Math.round(intent.confidence * 100)}%</p>
            </div>
            <div>
              <span className="text-[11px] text-muted-foreground">Time Range</span>
              <p className="truncate font-semibold">{intent.time_range || "Active"}</p>
            </div>
            <div>
              <span className="text-[11px] text-muted-foreground">Viewport</span>
              <p className="font-semibold">
                {ctx.device_type} ({ctx.grid_columns} cols)
              </p>
            </div>
            <div>
              <span className="text-[11px] text-muted-foreground">Density</span>
              <p className="font-semibold capitalize">{config.density}</p>
            </div>
          </div>

          {ctx.context_notes.length > 0 && (
            <div>
              <p className="mb-1 text-[11px] font-semibold text-muted-foreground">
                Context Adaptations
              </p>
              <ul className="space-y-1 text-[11px] text-muted-foreground">
                {ctx.context_notes.map((note, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#A31AFF] dark:bg-[#E082FF]" />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-muted-foreground">
            <ArrowRightLeft className="h-3.5 w-3.5 text-[#A31AFF] dark:text-[#E082FF]" aria-hidden="true" />
            Transformation Diff
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 text-xs">
          <p className="leading-relaxed text-muted-foreground">{explanation.summary}</p>
          {explanation.components_added.length > 0 && (
            <div>
              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                + Added ({explanation.components_added.length})
              </span>
              <div className="mt-1 flex flex-wrap gap-1">
                {explanation.components_added.slice(0, 6).map((name) => (
                  <Badge key={name} variant="positive" className="text-[10px]">
                    {name}
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {explanation.components_removed.length > 0 && (
            <div>
              <span className="text-[11px] font-medium text-muted-foreground">
                - Retired ({explanation.components_removed.length})
              </span>
              <div className="mt-1 flex flex-wrap gap-1">
                {explanation.components_removed.slice(0, 5).map((name) => (
                  <Badge key={name} variant="outline" className="text-[10px]">
                    {name}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {hiddenComponents.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-muted-foreground">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              Hidden / Suppressed ({hiddenComponents.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {hiddenComponents.map((comp) => (
              <div
                key={comp.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--wm-glass-border)] bg-[var(--wm-glass-base)] px-3 py-2 text-xs"
              >
                <span className="truncate">{comp.title}</span>
                <button
                  type="button"
                  onClick={() => sendFeedback(comp, "unhide")}
                  className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#6A0DAD] hover:underline dark:text-[#E082FF]"
                >
                  <Eye className="h-3 w-3" aria-hidden="true" />
                  Restore
                </button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-muted-foreground">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            Measured Latency
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2 text-[11px] tabular-nums">
          <div>
            <span className="text-muted-foreground">Intent Engine</span>
            <p className="font-mono font-medium">{stage_timings_ms.intent_ms ?? 0} ms</p>
          </div>
          <div>
            <span className="text-muted-foreground">Prioritization</span>
            <p className="font-mono font-medium">{stage_timings_ms.prioritization_ms ?? 0} ms</p>
          </div>
          <div>
            <span className="text-muted-foreground">Backend Total</span>
            <p className="font-mono font-medium">{current.generation_latency_ms} ms</p>
          </div>
          <div>
            <span className="text-muted-foreground">UI Render</span>
            <p className="font-mono font-medium">
              {lastUiTransformMs !== null ? `${lastUiTransformMs} ms` : "Initial"}
            </p>
          </div>
        </CardContent>
      </Card>
    </aside>
  );
}
