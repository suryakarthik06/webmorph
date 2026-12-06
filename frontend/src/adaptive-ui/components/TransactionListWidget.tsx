import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { filterRecords, statusVariant, type WidgetProps } from "./filterUtils";
import { cn } from "@/utils/cn";

export function TransactionListWidget({ component, dataset }: WidgetProps) {
  const field = String(component.props.dataset_field || "records");
  const rawRecords = (dataset[field] as Array<Record<string, unknown>> | undefined) || [];
  const searchQuery = useWorkspaceStore((s) => s.searchQuery);
  const filterValues = useWorkspaceStore((s) => s.filterValues);
  const drillFilter = useWorkspaceStore((s) => s.drillFilter);
  const selectedRecord = useWorkspaceStore((s) => s.selectedRecord);
  const setSelectedRecord = useWorkspaceStore((s) => s.setSelectedRecord);

  const items = useMemo(
    () => filterRecords(rawRecords, searchQuery, filterValues, drillFilter),
    [rawRecords, searchQuery, filterValues, drillFilter]
  );

  return (
    <ul className="space-y-2">
      {items.map((item, idx) => {
        const id = String(item.id ?? idx);
        const title = String(item.title || item.merchant || item.signal || id);
        const subtitle = String(
          item.reason || item.blast_radius || item.service || item.owner || item.region || ""
        );
        const status = String(item.status || item.severity || "active");
        const isSelected = selectedRecord?.id !== undefined && selectedRecord.id === item.id;

        return (
          <li key={id}>
            <button
              type="button"
              onClick={() => setSelectedRecord(item)}
              className={cn(
                "flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left transition-all",
                isSelected
                  ? "wm-glossy-tab-active"
                  : "wm-glass-base hover:border-[#E082FF]/45"
              )}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-primary">{id}</span>
                  {Boolean(item.severity) && (
                    <Badge variant={statusVariant(String(item.severity))}>
                      {String(item.severity)}
                    </Badge>
                  )}
                  {Boolean(item.duration) && (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      • {String(item.duration)}
                    </span>
                  )}
                </div>
                <p className="mt-1 truncate text-sm font-medium">{title}</p>
                {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Badge variant={statusVariant(status)}>{status}</Badge>
                {item.amount !== undefined && (
                  <span className="text-xs font-semibold tabular-nums">
                    {String(item.currency ?? "USD")} {Number(item.amount).toLocaleString()}
                  </span>
                )}
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
