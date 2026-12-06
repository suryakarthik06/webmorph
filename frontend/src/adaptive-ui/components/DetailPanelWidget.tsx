import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { statusVariant, type WidgetProps } from "./filterUtils";

export function DetailPanelWidget({ component }: WidgetProps) {
  const selectedRecord = useWorkspaceStore((s) => s.selectedRecord);
  const executeAction = useWorkspaceStore((s) => s.executeAction);
  const emptyMessage = String(
    component.props.empty_message || "Select an item to inspect full diagnostic metadata."
  );

  if (!selectedRecord) {
    return <p className="py-6 text-center text-xs text-muted-foreground">{emptyMessage}</p>;
  }

  const recordId = String(selectedRecord.id || "Record");
  const title = String(
    selectedRecord.title || selectedRecord.merchant || selectedRecord.signal || recordId
  );
  const status = String(selectedRecord.status || "active");
  const entries = Object.entries(selectedRecord).filter(
    ([key]) => !["id", "title", "status"].includes(key)
  );

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2 border-b border-[var(--wm-glass-border)] pb-2.5">
        <div>
          <span className="font-mono text-xs font-semibold text-[#6A0DAD] dark:text-[#E082FF]">{recordId}</span>
          <h4 className="text-sm font-semibold">{title}</h4>
        </div>
        <Badge variant={statusVariant(status)}>{status}</Badge>
      </div>

      <dl className="wm-glass-base grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl p-3 text-xs">
        {entries.map(([key, val]) => (
          <div key={key} className="min-w-0">
            <dt className="capitalize text-muted-foreground">{key.replace(/_/g, " ")}</dt>
            <dd className="truncate font-medium tabular-nums">
              {typeof val === "boolean" ? (val ? "Yes" : "No") : String(val ?? "—")}
            </dd>
          </div>
        ))}
      </dl>

      {selectedRecord.id !== undefined && status !== "resolved" && status !== "mitigated" && (
        <div className="pt-1">
          <Button
            size="sm"
            variant="outline"
            className="w-full"
            onClick={() => executeAction("resolve_selected_item", String(selectedRecord.id))}
          >
            Mark {recordId} Resolved
          </Button>
        </div>
      )}
    </div>
  );
}
