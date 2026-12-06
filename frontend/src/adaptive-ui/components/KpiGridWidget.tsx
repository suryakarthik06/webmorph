import { ArrowUpRight, AlertCircle, CheckCircle2, AlertTriangle } from "lucide-react";
import type { WidgetProps } from "./filterUtils";
import { cn } from "@/utils/cn";

interface KpiItem {
  id: string;
  label: string;
  value: string;
  delta: string;
  status: "critical" | "warning" | "positive" | "info";
  subtitle?: string;
}

const SPARK_PATHS: Record<KpiItem["status"], string> = {
  positive: "M0 20 L14 17 L28 19 L42 12 L56 13 L70 6 L84 3",
  warning: "M0 10 L14 14 L28 9 L42 15 L56 12 L70 18 L84 15",
  critical: "M0 22 L14 19 L28 20 L42 14 L56 9 L70 5 L84 3",
  info: "M0 16 L14 13 L28 15 L42 10 L56 11 L70 7 L84 5",
};

const SPARK_COLORS: Record<KpiItem["status"], string> = {
  positive: "#E082FF",
  warning: "#F59E0B",
  critical: "#F43F5E",
  info: "#B829FF",
};

const DELTA_TEXT_CLASSES: Record<KpiItem["status"], string> = {
  positive: "text-[#6A0DAD] dark:text-[#E082FF]",
  warning: "text-amber-800 dark:text-amber-300",
  critical: "text-rose-700 dark:text-rose-300",
  info: "text-[#6A0DAD] dark:text-[#F3D9FF]",
};

export function KpiGridWidget({ component, dataset }: WidgetProps) {
  const field = String(component.props.dataset_field || "kpis");
  const items = (dataset[field] as KpiItem[] | undefined) || [];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => {
        const Icon =
          item.status === "critical"
            ? AlertCircle
            : item.status === "warning"
            ? AlertTriangle
            : item.status === "positive"
            ? CheckCircle2
            : ArrowUpRight;
        const stroke = SPARK_COLORS[item.status] || "#06B6D4";
        const path = SPARK_PATHS[item.status] || SPARK_PATHS.info;

        return (
          <div
            key={item.id}
            className={cn(
              "wm-glass-elevated relative overflow-hidden rounded-xl p-3.5 transition-all",
              item.status === "critical" && "border-rose-500/45 shadow-[0_0_20px_-10px_rgba(244,63,94,0.45)]",
              item.status === "warning" && "border-amber-500/45 shadow-[0_0_20px_-10px_rgba(245,158,11,0.4)]",
              item.status === "positive" && "border-emerald-500/40 shadow-[0_0_20px_-10px_rgba(16,185,129,0.4)]"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: stroke, boxShadow: `0 0 8px ${stroke}` }}
                />
                {item.label}
              </span>
              <Icon aria-hidden="true" className="h-4 w-4 shrink-0" style={{ color: stroke }} />
            </div>

            <div className="mt-2 flex items-end justify-between gap-2">
              <div className="text-xl font-bold tracking-tight tabular-nums">{item.value}</div>
              <svg width="84" height="24" viewBox="0 0 84 24" aria-hidden="true" className="shrink-0 opacity-85">
                <path
                  d={path}
                  fill="none"
                  stroke={stroke}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs">
              <span className={cn("font-semibold", DELTA_TEXT_CLASSES[item.status] || DELTA_TEXT_CLASSES.info)}>
                {item.delta}
              </span>
              {item.subtitle && <span className="text-muted-foreground">• {item.subtitle}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
