import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { ArrowLeft, X } from "lucide-react";
import { CommandPalette } from "@/components/shared/CommandPalette";
import { UploadDatasetModal } from "@/components/workspace/UploadDatasetModal";
import { Button } from "@/components/ui/button";
import { ActionsPage } from "@/pages/ActionsPage";
import { AnalyticsPage } from "@/pages/AnalyticsPage";
import { CopilotPage } from "@/pages/CopilotPage";
import { EvaluationPage } from "@/pages/EvaluationPage";
import { HistoryPage } from "@/pages/HistoryPage";
import { RecordsPage } from "@/pages/RecordsPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { WorkspacePage } from "@/pages/WorkspacePage";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

export function PopoutPage() {
  const { windowKey = "overview" } = useParams<{ windowKey: string }>();
  const current = useWorkspaceStore((s) => s.current);
  const loadInitialWorkspace = useWorkspaceStore((s) => s.loadInitialWorkspace);

  useEffect(() => {
    if (!current) {
      loadInitialWorkspace();
    }
  }, [current, loadInitialWorkspace]);

  const renderWindow = () => {
    switch (windowKey) {
      case "analytics":
        return <AnalyticsPage isPopout />;
      case "records":
        return <RecordsPage isPopout />;
      case "actions":
        return <ActionsPage isPopout />;
      case "copilot":
        return <CopilotPage isPopout />;
      case "history":
        return <HistoryPage />;
      case "evaluation":
        return <EvaluationPage />;
      case "settings":
        return <SettingsPage />;
      case "overview":
      default:
        return <WorkspacePage isPopout />;
    }
  };

  return (
    <div className="wm-studio-bg min-h-dvh px-4 pb-8 pt-4 text-foreground">
      <header className="wm-glass-elevated mx-auto mb-5 flex h-14 max-w-6xl items-center justify-between gap-3 rounded-full px-5 pr-20">
        <div className="flex items-center gap-2.5">
          <span className="wm-chrome-sphere h-7 w-7 shrink-0" aria-hidden="true" />
          <span className="text-sm font-bold tracking-tight">WebMorph</span>
          <span className="text-xs text-muted-foreground">/ Pop-Out Window</span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              window.location.href = "/workspace";
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Main App
          </Button>
          <Button size="sm" variant="ghost" onClick={() => window.close()}>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Close
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl">{renderWindow()}</main>

      <CommandPalette />
      <UploadDatasetModal />
    </div>
  );
}
