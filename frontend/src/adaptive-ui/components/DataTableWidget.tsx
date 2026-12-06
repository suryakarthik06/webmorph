import { useMemo, useState } from "react";
import { ArrowUpDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { filterRecords, statusVariant, type WidgetProps } from "./filterUtils";
import { cn } from "@/utils/cn";

interface TableColumn {
  key: string;
  label: string;
  format?: "currency" | "badge";
}

export function DataTableWidget({ component, dataset }: WidgetProps) {
  const field = String(component.props.dataset_field || "records");
  const columns = (component.props.columns as TableColumn[] | undefined) || [];
  const rawRecords = (dataset[field] as Array<Record<string, unknown>> | undefined) || [];

  const searchQuery = useWorkspaceStore((s) => s.searchQuery);
  const filterValues = useWorkspaceStore((s) => s.filterValues);
  const drillFilter = useWorkspaceStore((s) => s.drillFilter);
  const selectedRecord = useWorkspaceStore((s) => s.selectedRecord);
  const setSelectedRecord = useWorkspaceStore((s) => s.setSelectedRecord);

  const [sortKey, setSortKey] = useState<string>(String(component.props.default_sort || ""));
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  const rows = useMemo(() => {
    const filtered = filterRecords(rawRecords, searchQuery, filterValues, drillFilter);
    if (!sortKey) return filtered;
    return [...filtered].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === "number" && typeof bv === "number") {
        return sortAsc ? av - bv : bv - av;
      }
      return sortAsc
        ? String(av ?? "").localeCompare(String(bv ?? ""))
        : String(bv ?? "").localeCompare(String(av ?? ""));
    });
  }, [rawRecords, searchQuery, filterValues, drillFilter, sortKey, sortAsc]);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        <caption className="visually-hidden">{component.title}</caption>
        <thead>
          <tr className="border-b border-border text-muted-foreground">
            {columns.map((col) => (
              <th key={col.key} scope="col" className="py-2 pr-3 font-medium">
                <button
                  type="button"
                  onClick={() => toggleSort(col.key)}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  {col.label}
                  <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={Math.max(1, columns.length)} className="py-6 text-center text-muted-foreground">
                No records match the current filter criteria.
              </td>
            </tr>
          ) : (
            rows.map((row, idx) => {
              const rowId = String(row.id ?? idx);
              const isSelected = selectedRecord?.id !== undefined && selectedRecord.id === row.id;
              return (
                <tr
                  key={rowId}
                  onClick={() => setSelectedRecord(row)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedRecord(row);
                    }
                  }}
                  tabIndex={0}
                  aria-selected={isSelected}
                  className={cn(
                    "cursor-pointer border-b border-border/60 transition-colors hover:bg-accent/60 focus-visible:bg-accent/70",
                    isSelected && "bg-primary/10"
                  )}
                >
                  {columns.map((col) => {
                    const val = row[col.key];
                    if (col.format === "badge") {
                      return (
                        <td key={col.key} className="py-2.5 pr-3">
                          <Badge variant={statusVariant(String(val ?? ""))}>
                            {String(val ?? "")}
                          </Badge>
                        </td>
                      );
                    }
                    if (col.format === "currency" && typeof val === "number") {
                      const currency = String(row.currency ?? "USD");
                      return (
                        <td key={col.key} className="py-2.5 pr-3 font-medium tabular-nums">
                          {currency} {val.toLocaleString()}
                        </td>
                      );
                    }
                    return (
                      <td key={col.key} className="py-2.5 pr-3">
                        {String(val ?? "—")}
                      </td>
                    );
                  })}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
