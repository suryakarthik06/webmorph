import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Sparkles, X } from "lucide-react";
import { AdaptiveWidgetShell } from "@/adaptive-ui/AdaptiveWidgetShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api } from "@/services/api";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import type { ComponentConfig, ComponentType } from "@/types/webmorph";
import { cn } from "@/utils/cn";

export const WINDOW_COMPONENT_TYPES: Record<"overview" | "analytics" | "records" | "actions", ComponentType[]> = {
  overview: ["notification_banner", "kpi_grid", "analytics_widget", "insight_card"],
  analytics: ["bar_chart", "line_chart", "pie_chart", "comparison_panel", "analytics_widget", "insight_card"],
  records: ["search_panel", "filter_bar", "data_table", "transaction_list", "detail_panel"],
  actions: ["action_panel", "timeline"],
};

export function resolveWindowForComponent(componentType: ComponentType): string {
  if (WINDOW_COMPONENT_TYPES.analytics.includes(componentType) && !["analytics_widget", "insight_card"].includes(componentType)) {
    return "/analytics";
  }
  if (WINDOW_COMPONENT_TYPES.records.includes(componentType)) {
    return "/records";
  }
  if (WINDOW_COMPONENT_TYPES.actions.includes(componentType)) {
    return "/actions";
  }
  return "/workspace";
}

interface WorkspaceWindowCanvasProps {
  windowSection: "overview" | "analytics" | "records" | "actions";
  emptyTitle?: string;
  emptyDescription?: string;
  includeTypes?: ComponentType[];
}

export function WorkspaceWindowCanvas({
  windowSection,
  emptyTitle = "No modules assigned to this window for the current objective",
  emptyDescription = "Switch scenarios or morph your objective to populate widgets here.",
  includeTypes,
}: WorkspaceWindowCanvasProps) {
  const navigate = useNavigate();
  const current = useWorkspaceStore((s) => s.current);
  const isLoading = useWorkspaceStore((s) => s.isLoading);
  const activeNavId = useWorkspaceStore((s) => s.activeNavId);
  const simulatedDevice = useWorkspaceStore((s) => s.simulatedDevice);
  const drillFilter = useWorkspaceStore((s) => s.drillFilter);
  const setDrillFilter = useWorkspaceStore((s) => s.setDrillFilter);
  const customizeLayout = useWorkspaceStore((s) => s.customizeLayout);
  const setChatDraftPrompt = useWorkspaceStore((s) => s.setChatDraftPrompt);
  const sendChatMessage = useWorkspaceStore((s) => s.sendChatMessage);

  const allowedTypes = includeTypes || WINDOW_COMPONENT_TYPES[windowSection];

  const visibleComponents = useMemo<ComponentConfig[]>(() => {
    const base = current?.config.components.filter((c) => !c.hidden) || [];
    return base.filter((c) => allowedTypes.includes(c.component_type));
  }, [allowedTypes, current]);

  const handleMove = async (componentId: string, direction: "up" | "down") => {
    if (!current) return;
    const allVisible = current.config.components.filter((c) => !c.hidden);
    const idx = allVisible.findIndex((c) => c.id === componentId);
    if (idx < 0) return;

    // Move relative to siblings in the same window section if possible
    const sectionIds = visibleComponents.map((c) => c.id);
    const secIdx = sectionIds.indexOf(componentId);
    const targetSecIdx = direction === "up" ? secIdx - 1 : secIdx + 1;
    if (secIdx < 0 || targetSecIdx < 0 || targetSecIdx >= sectionIds.length) return;

    const targetCompId = sectionIds[targetSecIdx];
    const targetFullIdx = allVisible.findIndex((c) => c.id === targetCompId);
    if (targetFullIdx < 0) return;

    const reordered = [...allVisible];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetFullIdx, 0, moved);

    const hiddenIds = current.config.components.filter((c) => c.hidden).map((c) => c.id);
    const fullOrder = [...reordered.map((c) => c.id), ...hiddenIds];

    await api
      .submitFeedback({
        workspace_id: current.id,
        intent_category: current.intent_category,
        component_id: moved.id,
        component_type: moved.component_type,
        feedback_type: "reorder",
        reason: `Moved ${direction}`,
      })
      .catch(() => {});

    await customizeLayout({ component_order: fullOrder });
  };

  const handleDragReorder = async (sourceId: string, targetId: string) => {
    if (!current) return;
    const allVisible = current.config.components.filter((c) => !c.hidden);
    const srcIdx = allVisible.findIndex((c) => c.id === sourceId);
    const tgtIdx = allVisible.findIndex((c) => c.id === targetId);
    if (srcIdx < 0 || tgtIdx < 0 || srcIdx === tgtIdx) return;

    const reordered = [...allVisible];
    const [moved] = reordered.splice(srcIdx, 1);
    reordered.splice(tgtIdx, 0, moved);

    const hiddenIds = current.config.components.filter((c) => c.hidden).map((c) => c.id);
    const fullOrder = [...reordered.map((c) => c.id), ...hiddenIds];

    await api
      .submitFeedback({
        workspace_id: current.id,
        intent_category: current.intent_category,
        component_id: moved.id,
        component_type: moved.component_type,
        feedback_type: "reorder",
        reason: "Drag-and-drop reorder",
      })
      .catch(() => {});

    await customizeLayout({ component_order: fullOrder });
  };

  if (isLoading && !current) {
    return (
      <div className="flex min-h-[45dvh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-[#E082FF]" aria-hidden="true" />
        Loading adaptive window...
      </div>
    );
  }

  if (!current) return null;

  const gridCols = current.config.context_applied.grid_columns || 12;
  const dataset = current.config.dataset_snapshot || {};

  return (
    <div className="space-y-4">
      {drillFilter && (
        <div className="wm-glass-elevated flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[#E082FF]/50 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <Badge variant="default">Linked Chart Filter</Badge>
            <span className="font-medium">
              Isolating records matching <strong className="text-[#6A0DAD] dark:text-[#E082FF]">{drillFilter.value}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={async () => {
                const prompt = `Analyze the filtered cohort "${drillFilter.value}" and summarize next steps.`;
                setChatDraftPrompt("");
                navigate("/copilot");
                await sendChatMessage(prompt);
              }}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Ask Gemini AI
            </Button>
            <Button size="sm" variant="outline" onClick={() => setDrillFilter(null)}>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear Filter
            </Button>
          </div>
        </div>
      )}

      {visibleComponents.length === 0 ? (
        <div className="wm-glass-base flex flex-col items-center justify-center rounded-3xl p-10 text-center">
          <p className="text-sm font-semibold">{emptyTitle}</p>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">{emptyDescription}</p>
          <Button size="sm" className="mt-4" onClick={() => navigate("/workspace")}>
            Back to Command &amp; Overview
          </Button>
        </div>
      ) : (
        <div
          className={cn(
            "min-w-0 transition-all",
            simulatedDevice === "tablet" &&
              "wm-glass-base mx-auto max-w-[834px] rounded-3xl border-dashed border-[#E082FF]/55 p-4",
            simulatedDevice === "mobile" &&
              "wm-glass-base mx-auto max-w-[400px] rounded-3xl border-2 border-dashed border-[#E082FF]/65 p-4"
          )}
        >
          <div
            className="wm-adaptive-grid"
            data-cols={gridCols}
            data-layout-mode={current.layout_mode}
          >
            {visibleComponents.map((comp, index) => (
              <AdaptiveWidgetShell
                key={comp.id}
                component={comp}
                dataset={dataset}
                gridCols={gridCols}
                index={index}
                totalVisible={visibleComponents.length}
                isHighlighted={activeNavId === comp.nav_section_id}
                onMove={handleMove}
                onDragReorder={handleDragReorder}
                onAskGemini={(c) => {
                  setChatDraftPrompt("");
                  navigate("/copilot");
                  sendChatMessage(`Explain key takeaways in "${c.title}"`);
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
