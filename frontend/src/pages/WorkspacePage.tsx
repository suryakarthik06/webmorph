import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Bot,
  ExternalLink,
  ListChecks,
  Loader2,
  Table2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { IntentCommandBar } from "@/intent/IntentCommandBar";
import { WindowHeader } from "@/components/workspace/WindowHeader";
import {
  WINDOW_COMPONENT_TYPES,
  WorkspaceWindowCanvas,
} from "@/components/workspace/WorkspaceWindowCanvas";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { openPopoutWindow, type WindowKey } from "@/utils/windowSync";

export function WorkspacePage({ isPopout = false }: { isPopout?: boolean }) {
  const navigate = useNavigate();
  const current = useWorkspaceStore((s) => s.current);
  const isLoading = useWorkspaceStore((s) => s.isLoading);
  const chatMessages = useWorkspaceStore((s) => s.chatMessages);
  const loadInitialWorkspace = useWorkspaceStore((s) => s.loadInitialWorkspace);
  const setUploadModalOpen = useWorkspaceStore((s) => s.setUploadModalOpen);

  useEffect(() => {
    if (!current) {
      loadInitialWorkspace();
    }
  }, [current, loadInitialWorkspace]);

  if (isLoading && !current) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-[#E082FF]" aria-hidden="true" />
        Initializing WebMorph adaptive workspace...
      </div>
    );
  }

  const visibleComps = current?.config.components.filter((c) => !c.hidden) || [];
  const countFor = (section: "analytics" | "records" | "actions") =>
    visibleComps.filter((c) => WINDOW_COMPONENT_TYPES[section].includes(c.component_type)).length;

  const portalCards: Array<{
    key: WindowKey;
    route: string;
    title: string;
    desc: string;
    badge: string;
    icon: typeof BarChart3;
  }> = [
    {
      key: "analytics",
      route: "/analytics",
      title: "Charts & Insights",
      desc: "Interactive bar, pie, line, and comparison telemetry with linked drill-down.",
      badge: `${countFor("analytics")} charts`,
      icon: BarChart3,
    },
    {
      key: "records",
      route: "/records",
      title: "Records & CSV Studio",
      desc: "Searchable data tables, facet filters, detail inspector, and CSV/JSON import.",
      badge: `${countFor("records")} panels`,
      icon: Table2,
    },
    {
      key: "actions",
      route: "/actions",
      title: "Actions & Context",
      desc: "One-click workflow actions, timeline, scoring breakdown, and Brief export.",
      badge: `${countFor("actions")} modules`,
      icon: ListChecks,
    },
    {
      key: "copilot",
      route: "/copilot",
      title: "Gemini AI Co-Pilot",
      desc: "Dedicated AI chat workspace grounded in live metrics with UI tool execution.",
      badge: `${chatMessages.length} msgs`,
      icon: Bot,
    },
  ];

  return (
    <div className="space-y-6">
      <IntentCommandBar />

      {current && (
        <WindowHeader
          windowKey="overview"
          title={current.title}
          subtitle={current.config.explanation.summary}
          badgeText={current.intent_category.replace(/_/g, " ")}
          isPopout={isPopout}
          actions={
            <Button size="sm" variant="outline" onClick={() => setUploadModalOpen(true)}>
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import CSV / JSON
            </Button>
          }
        />
      )}

      <WorkspaceWindowCanvas
        windowSection="overview"
        includeTypes={["notification_banner", "kpi_grid", "insight_card"]}
      />

      {current && !isPopout && (
        <section aria-label="Workspace Windows" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Dedicated Workspace Windows
            </h2>
            <span className="text-xs text-muted-foreground">
              Open inline or pop out any module into its own live-synced browser window
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {portalCards.map((card) => {
              const Icon = card.icon;
              return (
                <Card key={card.key} className="wm-glass-elevated flex flex-col justify-between">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-2xl border border-[#DCE0E3]/45 bg-[#A31AFF]/20 text-[#6A0DAD] dark:text-[#E082FF]">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="wm-glossy-pill rounded-full px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                        {card.badge}
                      </span>
                    </div>
                    <CardTitle className="pt-2 text-sm">{card.title}</CardTitle>
                    <CardDescription className="text-xs leading-relaxed">{card.desc}</CardDescription>
                  </CardHeader>
                  <CardContent className="flex items-center gap-2 pt-2">
                    <Button size="sm" className="flex-1" onClick={() => navigate(card.route)}>
                      Open Window <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      size="icon"
                      variant="outline"
                      onClick={() => openPopoutWindow(card.key)}
                      aria-label={`Pop out ${card.title} window`}
                      title="Open in separate window"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
