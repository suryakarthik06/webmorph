import { useEffect } from "react";
import { FileSpreadsheet, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WindowHeader } from "@/components/workspace/WindowHeader";
import { WorkspaceWindowCanvas } from "@/components/workspace/WorkspaceWindowCanvas";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { exportWorkspaceRecordsCsv } from "@/utils/exportBrief";

export function RecordsPage({ isPopout = false }: { isPopout?: boolean }) {
  const current = useWorkspaceStore((s) => s.current);
  const loadInitialWorkspace = useWorkspaceStore((s) => s.loadInitialWorkspace);
  const setUploadModalOpen = useWorkspaceStore((s) => s.setUploadModalOpen);

  useEffect(() => {
    if (!current) loadInitialWorkspace();
  }, [current, loadInitialWorkspace]);

  return (
    <div className="space-y-5">
      <WindowHeader
        windowKey="records"
        title="Records, Filters & CSV Studio"
        subtitle={
          current
            ? `Search, filter, and inspect underlying entities for "${current.title}", or upload custom CSV/JSON.`
            : "Search, filter, inspect, and import custom datasets."
        }
        badgeText={current ? `${(current.config.dataset_snapshot?.records as unknown[] | undefined)?.length ?? 0} rows` : undefined}
        isPopout={isPopout}
        actions={
          current ? (
            <>
              <Button size="sm" variant="outline" onClick={() => setUploadModalOpen(true)}>
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Import CSV / JSON
              </Button>
              <Button size="sm" variant="outline" onClick={() => exportWorkspaceRecordsCsv(current)}>
                <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                Export CSV
              </Button>
            </>
          ) : undefined
        }
      />

      <WorkspaceWindowCanvas
        windowSection="records"
        emptyTitle="No tabular ledger in the active view"
        emptyDescription="Import a CSV/JSON dataset or morph to Financial, Sales, Project, or Incident scenarios."
      />
    </div>
  );
}
