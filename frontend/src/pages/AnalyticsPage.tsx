import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, Sparkles, Table2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WindowHeader } from "@/components/workspace/WindowHeader";
import { WorkspaceWindowCanvas } from "@/components/workspace/WorkspaceWindowCanvas";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { cn } from "@/utils/cn";

export function AnalyticsPage({ isPopout = false }: { isPopout?: boolean }) {
  const navigate = useNavigate();
  const current = useWorkspaceStore((s) => s.current);
  const livePulseEnabled = useWorkspaceStore((s) => s.livePulseEnabled);
  const setLivePulseEnabled = useWorkspaceStore((s) => s.setLivePulseEnabled);
  const loadInitialWorkspace = useWorkspaceStore((s) => s.loadInitialWorkspace);

  useEffect(() => {
    if (!current) loadInitialWorkspace();
  }, [current, loadInitialWorkspace]);

  return (
    <div className="space-y-5">
      <WindowHeader
        windowKey="analytics"
        title="Charts & Insights"
        subtitle={
          current
            ? `Visual telemetry for "${current.title}" — click any bar or slice to cross-filter records.`
            : "Visual telemetry and analytical comparisons."
        }
        badgeText={current?.layout_mode.replace(/_/g, " ")}
        isPopout={isPopout}
        actions={
          <>
            <Button
              size="sm"
              variant={livePulseEnabled ? "default" : "outline"}
              onClick={() => setLivePulseEnabled(!livePulseEnabled)}
              aria-pressed={livePulseEnabled}
              className={cn(livePulseEnabled && "shadow-[0_0_20px_rgba(16,185,129,0.45)]")}
            >
              <Activity
                className={cn("h-3.5 w-3.5", livePulseEnabled && "animate-pulse")}
                aria-hidden="true"
              />
              {livePulseEnabled ? "Live Pulse: ON (5s)" : "Live Pulse (5s)"}
            </Button>
            {!isPopout && (
              <>
                <Button size="sm" variant="outline" onClick={() => navigate("/records")}>
                  <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Open Records Window
                </Button>
                <Button size="sm" variant="outline" onClick={() => navigate("/copilot")}>
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Ask Gemini AI
                </Button>
              </>
            )}
          </>
        }
      />

      <WorkspaceWindowCanvas
        windowSection="analytics"
        includeTypes={["bar_chart", "line_chart", "pie_chart", "comparison_panel", "analytics_widget"]}
        emptyTitle="No visual charts configured for this objective"
        emptyDescription="Try switching to Financial Investigation, Sales Analysis, or uploading a CSV dataset."
      />
    </div>
  );
}
