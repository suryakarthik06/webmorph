import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import type { WidgetProps } from "./filterUtils";

interface BarSeries {
  key: string;
  label: string;
  color: string;
}

const NEON_BAR_COLORS = ["#A31AFF", "#E082FF", "#8A2BE2", "#B829FF"];

export function BarChartWidget({ component, dataset }: WidgetProps) {
  const field = String(component.props.dataset_field || "");
  const xKey = String(component.props.x_key || "label");
  const bars = (component.props.bars as BarSeries[] | undefined) || [];
  const data = (dataset[field] as Array<Record<string, unknown>> | undefined) || [];
  const summary = typeof component.props.chart_summary === "string" ? component.props.chart_summary : "";
  const drillFilter = useWorkspaceStore((s) => s.drillFilter);
  const setDrillFilter = useWorkspaceStore((s) => s.setDrillFilter);

  const handleBarClick = (entry: Record<string, unknown>) => {
    const val = String(entry[xKey] ?? "").trim();
    if (!val) return;
    if (drillFilter?.value === val) {
      setDrillFilter(null);
    } else {
      setDrillFilter({ key: xKey, value: val, label: `${xKey}: ${val}` });
    }
  };

  return (
    <div className="space-y-2">
      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
            <defs>
              {bars.map((b, idx) => {
                const baseColor =
                  b.color === "#3b82f6" || b.color === "#ef4444"
                    ? b.color === "#ef4444"
                      ? "#F43F5E"
                      : NEON_BAR_COLORS[idx % NEON_BAR_COLORS.length]
                    : b.color;
                return (
                  <linearGradient key={b.key} id={`bar-grad-${component.id}-${b.key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={baseColor} stopOpacity={0.98} />
                    <stop offset="100%" stopColor={baseColor} stopOpacity={0.52} />
                  </linearGradient>
                );
              })}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--wm-glass-border)" vertical={false} />
            <XAxis
              dataKey={xKey}
              tick={{ fontSize: 11, fill: "var(--wm-text-secondary)" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "var(--wm-text-secondary)" }}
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
                backdropFilter: "blur(16px)",
              }}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            {bars.map((b) => (
              <Bar
                key={b.key}
                dataKey={b.key}
                name={b.label}
                fill={`url(#bar-grad-${component.id}-${b.key})`}
                radius={[6, 6, 0, 0]}
                className="cursor-pointer"
                onClick={(barItem) => {
                  const payload = (barItem as { payload?: Record<string, unknown> })?.payload;
                  if (payload) handleBarClick(payload);
                }}
              >
                {data.map((row, idx) => {
                  const val = String(row[xKey] ?? "");
                  const dimmed = Boolean(drillFilter && drillFilter.value !== val);
                  return (
                    <Cell
                      key={`${b.key}-${idx}`}
                      fill={`url(#bar-grad-${component.id}-${b.key})`}
                      fillOpacity={dimmed ? 0.32 : 1}
                    />
                  );
                })}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {summary && <p className="text-xs text-muted-foreground">{summary}</p>}
      <details className="text-xs">
        <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
          View accessible data table
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <caption className="visually-hidden">{component.title} data table</caption>
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th scope="col" className="py-1 pr-3">{xKey}</th>
                {bars.map((b) => (
                  <th key={b.key} scope="col" className="py-1 px-2">{b.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row, i) => (
                <tr key={i} className="border-b border-border/50">
                  <td className="py-1 pr-3 font-medium">{String(row[xKey] ?? "")}</td>
                  {bars.map((b) => (
                    <td key={b.key} className="py-1 px-2 tabular-nums">{String(row[b.key] ?? "")}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
