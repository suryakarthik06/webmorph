import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { WidgetProps } from "./filterUtils";

interface LineSeries {
  key: string;
  label: string;
  color: string;
}

const NEON_LINE_COLORS = ["#E082FF", "#A31AFF", "#8A2BE2", "#DCE0E3"];

export function LineChartWidget({ component, dataset }: WidgetProps) {
  const field = String(component.props.dataset_field || "");
  const xKey = String(component.props.x_key || "time");
  const lines = (component.props.lines as LineSeries[] | undefined) || [];
  const data = (dataset[field] as Array<Record<string, unknown>> | undefined) || [];
  const summary = typeof component.props.chart_summary === "string" ? component.props.chart_summary : "";

  return (
    <div className="space-y-2">
      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
            <defs>
              {lines.map((l, idx) => {
                const strokeColor =
                  l.color === "#3b82f6"
                    ? NEON_LINE_COLORS[idx % NEON_LINE_COLORS.length]
                    : l.color === "#ef4444"
                    ? "#F43F5E"
                    : l.color;
                return (
                  <linearGradient key={l.key} id={`area-grad-${component.id}-${l.key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={strokeColor} stopOpacity={0.34} />
                    <stop offset="95%" stopColor={strokeColor} stopOpacity={0.0} />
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
            {lines.map((l, idx) => {
              const strokeColor =
                l.color === "#3b82f6"
                  ? NEON_LINE_COLORS[idx % NEON_LINE_COLORS.length]
                  : l.color === "#ef4444"
                  ? "#F43F5E"
                  : l.color;
              return (
                <Area
                  key={l.key}
                  type="monotone"
                  dataKey={l.key}
                  name={l.label}
                  stroke={strokeColor}
                  fill={`url(#area-grad-${component.id}-${l.key})`}
                  strokeWidth={2.5}
                  dot={{ r: 3, strokeWidth: 2, fill: strokeColor }}
                  activeDot={{ r: 5 }}
                />
              );
            })}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {summary && <p className="text-xs text-muted-foreground">{summary}</p>}
      <details className="text-xs">
        <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
          View accessible trend data
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <caption className="visually-hidden">{component.title} trend data</caption>
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th scope="col" className="py-1 pr-3">{xKey}</th>
                {lines.map((l) => (
                  <th key={l.key} scope="col" className="py-1 px-2">{l.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row, i) => (
                <tr key={i} className="border-b border-border/50">
                  <td className="py-1 pr-3 font-medium">{String(row[xKey] ?? "")}</td>
                  {lines.map((l) => (
                    <td key={l.key} className="py-1 px-2 tabular-nums">{String(row[l.key] ?? "")}</td>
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
