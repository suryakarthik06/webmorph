import { Badge } from "@/components/ui/badge";
import { statusVariant, type WidgetProps } from "./filterUtils";
import { cn } from "@/utils/cn";

function NeonRadialRing({ pct, color }: { pct: number; color: string }) {
  const clamped = Math.max(0, Math.min(100, pct));
  const r = 16;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;

  return (
    <svg width="42" height="42" viewBox="0 0 42 42" aria-hidden="true" className="shrink-0">
      <circle
        cx="21"
        cy="21"
        r={r}
        fill="none"
        stroke="var(--wm-glass-border)"
        strokeWidth="3.5"
      />
      <circle
        cx="21"
        cy="21"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        transform="rotate(-90 21 21)"
      />
      <text
        x="21"
        y="24"
        textAnchor="middle"
        fill="currentColor"
        fontSize="9"
        fontWeight="600"
        className="tabular-nums"
      >
        {Math.round(clamped)}%
      </text>
    </svg>
  );
}

export function AnalyticsWidget({ component, dataset }: WidgetProps) {
  const field = String(component.props.dataset_field || "");
  const mode = String(component.props.mode || "priority_matrix");
  const items = (dataset[field] as Array<Record<string, unknown>> | undefined) || [];

  if (mode === "service_health") {
    return (
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((svc, idx) => {
          const name = String(svc.service || idx);
          const status = String(svc.status || "healthy");
          const uptimeNum = parseFloat(String(svc.uptime || "99.9")) || 99.0;
          const color =
            status === "critical" ? "#F43F5E" : status === "degraded" ? "#F59E0B" : "#10B981";

          return (
            <div
              key={name}
              className={cn(
                "wm-glass-elevated flex items-center justify-between gap-3 rounded-xl p-3",
                status === "critical" && "border-rose-500/45",
                status === "degraded" && "border-amber-500/45"
              )}
            >
              <div className="min-w-0">
                <span className="block truncate font-mono text-xs font-semibold">{name}</span>
                <div className="mt-1.5 flex items-center gap-2">
                  <Badge variant={statusVariant(status)}>{status}</Badge>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {String(svc.latency ?? "20 ms")}
                  </span>
                </div>
              </div>
              <NeonRadialRing pct={uptimeNum} color={color} />
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {items.map((quad, idx) => {
        const title = String(quad.quadrant || idx);
        const colorKey = String(quad.color || "info");
        const pts = Number(quad.points ?? 0);
        const ringPct = Math.min(100, Math.round((pts / 20) * 100));
        const stroke =
          colorKey === "critical"
            ? "#F43F5E"
            : colorKey === "warning"
            ? "#F59E0B"
            : colorKey === "info"
            ? "#E082FF"
            : "#A31AFF";

        return (
          <div
            key={title}
            className={cn(
              "wm-glass-elevated flex items-center justify-between gap-3 rounded-xl p-3",
              colorKey === "critical" && "border-rose-500/45",
              colorKey === "warning" && "border-amber-500/45"
            )}
          >
            <div className="min-w-0">
              <span className="text-xs font-semibold">{title}</span>
              <div className="mt-1.5 flex items-center gap-2">
                <Badge variant={statusVariant(colorKey)}>{String(quad.count ?? 0)} items</Badge>
                <span className="text-[11px] text-muted-foreground tabular-nums">{pts} pts</span>
              </div>
            </div>
            <NeonRadialRing pct={ringPct} color={stroke} />
          </div>
        );
      })}
    </div>
  );
}
