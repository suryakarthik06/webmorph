import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import type { WidgetProps } from "./filterUtils";

const PIE_COLORS = ["#A31AFF", "#E082FF", "#8A2BE2", "#B829FF", "#6A0DAD", "#DCE0E3"];

export function PieChartWidget({ component, dataset }: WidgetProps) {
  const field = String(component.props.dataset_field || "");
  const nameKey = String(component.props.name_key || "name");
  const valueKey = String(component.props.value_key || "value");
  const data = (dataset[field] as Array<Record<string, unknown>> | undefined) || [];
  const summary = typeof component.props.chart_summary === "string" ? component.props.chart_summary : "";
  const drillFilter = useWorkspaceStore((s) => s.drillFilter);
  const setDrillFilter = useWorkspaceStore((s) => s.setDrillFilter);

  const toggleSlice = (entry: Record<string, unknown>) => {
    const val = String(entry[nameKey] ?? "").trim();
    if (!val) return;
    if (drillFilter?.value === val) {
      setDrillFilter(null);
    } else {
      setDrillFilter({ key: nameKey, value: val, label: `${nameKey}: ${val}` });
    }
  };

  return (
    <div className="space-y-2">
      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey={valueKey}
              nameKey={nameKey}
              innerRadius={54}
              outerRadius={86}
              paddingAngle={3}
              stroke="var(--wm-bg-secondary)"
              strokeWidth={2}
              className="cursor-pointer"
              onClick={(sliceItem) => {
                const payload = (sliceItem as { payload?: Record<string, unknown> })?.payload;
                if (payload) toggleSlice(payload);
              }}
            >
              {data.map((entry, idx) => {
                const val = String(entry[nameKey] ?? "");
                const dimmed = Boolean(drillFilter && drillFilter.value !== val);
                return (
                  <Cell
                    key={idx}
                    fill={PIE_COLORS[idx % PIE_COLORS.length]}
                    fillOpacity={dimmed ? 0.35 : 1}
                  />
                );
              })}
            </Pie>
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
          </PieChart>
        </ResponsiveContainer>
      </div>
      {summary && <p className="text-xs text-muted-foreground">{summary}</p>}
      <details className="text-xs">
        <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
          View accessible distribution table
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <caption className="visually-hidden">{component.title} breakdown</caption>
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th scope="col" className="py-1 pr-3">{nameKey}</th>
                <th scope="col" className="py-1 px-2">{valueKey}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row, i) => (
                <tr key={i} className="border-b border-border/50">
                  <td className="py-1 pr-3 font-medium">{String(row[nameKey] ?? "")}</td>
                  <td className="py-1 px-2 tabular-nums">{String(row[valueKey] ?? "")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
