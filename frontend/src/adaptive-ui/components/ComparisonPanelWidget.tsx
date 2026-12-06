import { TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { cn } from "@/utils/cn";
import type { WidgetProps } from "./filterUtils";

export function ComparisonPanelWidget({ component, dataset }: WidgetProps) {
  const field = String(component.props.dataset_field || "regional_comparison");
  const labelKey = String(component.props.label_key || "region");
  const metricKey = String(component.props.metric_key || "revenue");
  const targetKey = String(component.props.target_key || "target");
  const growthKey = String(component.props.growth_key || "growth");
  const rows = (dataset[field] as Array<Record<string, unknown>> | undefined) || [];
  const drillFilter = useWorkspaceStore((s) => s.drillFilter);
  const setDrillFilter = useWorkspaceStore((s) => s.setDrillFilter);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {rows.map((row, idx) => {
        const label = String(row[labelKey] ?? idx);
        const metric = Number(row[metricKey] ?? 0);
        const target = Number(row[targetKey] ?? 1);
        const growth = Number(row[growthKey] ?? 0);
        const attainment = Math.round((metric / Math.max(1, target)) * 100);
        const barWidth = Math.min(100, Math.max(8, attainment));
        const active = drillFilter?.value === label;

        return (
          <button
            type="button"
            key={label}
            onClick={() =>
              setDrillFilter(active ? null : { key: labelKey, value: label, label: `${labelKey}: ${label}` })
            }
            className={cn(
              "wm-glass-elevated rounded-xl p-3.5 text-left transition-all",
              active && "ring-2 ring-[#E082FF] shadow-[0_0_24px_-4px_rgba(184,41,255,0.55)]"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">{label}</span>
              <Badge variant={attainment >= 100 ? "positive" : "warning"}>
                {attainment}% of quota
              </Badge>
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-lg font-bold tabular-nums">${metric.toLocaleString()}k</span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                <TrendingUp className="h-3 w-3" aria-hidden="true" />+{growth}% QoQ
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full border border-[var(--wm-glass-border)] bg-[#1A002B]/30 dark:bg-[#1A002B]/80">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#6A0DAD] via-[#A31AFF] to-[#E082FF] transition-all"
                style={{ width: `${barWidth}%` }}
              />
            </div>
            <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground tabular-nums">
              <span>Target: ${target.toLocaleString()}k</span>
              {row.win_rate !== undefined && <span>Win rate: {String(row.win_rate)}%</span>}
            </div>
          </button>
        );
      })}
    </div>
  );
}
