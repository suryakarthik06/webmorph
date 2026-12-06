import type { ComponentConfig, DrillFilter } from "@/types/webmorph";

export interface WidgetProps {
  component: ComponentConfig;
  dataset: Record<string, unknown>;
}

export function filterRecords(
  records: Array<Record<string, unknown>>,
  searchQuery: string,
  filterValues: Record<string, string>,
  drillFilter: DrillFilter | null = null
): Array<Record<string, unknown>> {
  const q = searchQuery.trim().toLowerCase();
  const drillVal = drillFilter?.value.trim().toLowerCase() || "";
  return records.filter((rec) => {
    for (const [key, val] of Object.entries(filterValues)) {
      if (val && val !== "All") {
        const recVal = String(rec[key] ?? "").toLowerCase();
        if (recVal !== val.toLowerCase()) {
          return false;
        }
      }
    }
    if (drillVal) {
      const exactField = drillFilter?.key ? String(rec[drillFilter.key] ?? "").toLowerCase() : "";
      const anyMatch = Object.values(rec).some((v) => String(v ?? "").toLowerCase().includes(drillVal));
      if (!exactField.includes(drillVal) && !anyMatch) {
        return false;
      }
    }
    if (!q) return true;
    return Object.values(rec).some((v) => String(v ?? "").toLowerCase().includes(q));
  });
}

export function statusVariant(
  val: string
): "critical" | "warning" | "positive" | "secondary" | "default" {
  const lower = val.toLowerCase();
  if (
    ["critical", "failed", "firing", "sev-1", "overdue", "escalated"].some((k) =>
      lower.includes(k)
    )
  ) {
    return "critical";
  }
  if (
    ["warning", "degraded", "watch", "high", "sev-2", "retrying", "attention"].some((k) =>
      lower.includes(k)
    )
  ) {
    return "warning";
  }
  if (
    ["positive", "healthy", "mitigated", "resolved", "exceeding", "on_track", "completed"].some(
      (k) => lower.includes(k)
    )
  ) {
    return "positive";
  }
  return "secondary";
}
