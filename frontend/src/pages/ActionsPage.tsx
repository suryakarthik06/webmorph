import { useEffect } from "react";
import { FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WindowHeader } from "@/components/workspace/WindowHeader";
import { WorkspaceWindowCanvas } from "@/components/workspace/WorkspaceWindowCanvas";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { ContextInspectorPanel } from "@/workspace/ContextInspectorPanel";
import { exportWorkspaceBriefMarkdown } from "@/utils/exportBrief";

export function ActionsPage({ isPopout = false }: { isPopout?: boolean }) {
  const current = useWorkspaceStore((s) => s.current);
  const chatMessages = useWorkspaceStore((s) => s.chatMessages);
  const loadInitialWorkspace = useWorkspaceStore((s) => s.loadInitialWorkspace);

  useEffect(() => {
    if (!current) loadInitialWorkspace();
  }, [current, loadInitialWorkspace]);

  return (
    <div className="space-y-5">
      <WindowHeader
        windowKey="actions"
        title="Actions, Timeline & Context Inspector"
        subtitle={
          current
            ? `Run workflow remediations, review event timelines, and inspect transformation scores for "${current.title}".`
            : "Workflow operations and adaptive scoring rationale."
        }
        badgeText={current?.intent_category.replace(/_/g, " ")}
        isPopout={isPopout}
        actions={
          current ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => exportWorkspaceBriefMarkdown(current, chatMessages)}
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              Export Brief (.md)
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-5 xl:flex-row">
        <div className="min-w-0 flex-1">
          <WorkspaceWindowCanvas
            windowSection="actions"
            emptyTitle="No automated actions generated for this view"
            emptyDescription="Use the Context & Transformation Inspector beside this panel to restore hidden modules."
          />
        </div>

        {current && (
          <div className="w-full shrink-0 xl:w-80">
            <ContextInspectorPanel />
          </div>
        )}
      </div>
    </div>
  );
}
