import {
  Activity,
  BarChart3,
  Bot,
  History,
  LayoutDashboard,
  ListChecks,
  PieChart,
  Settings,
  Sparkles,
  Table2,
} from "lucide-react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { resolveWindowForComponent } from "@/components/workspace/WorkspaceWindowCanvas";
import { api } from "@/services/api";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { cn } from "@/utils/cn";

const WORKSPACE_WINDOWS = [
  { to: "/workspace", label: "Command & Overview", icon: LayoutDashboard },
  { to: "/analytics", label: "Charts & Insights", icon: PieChart },
  { to: "/records", label: "Records & CSV Studio", icon: Table2 },
  { to: "/actions", label: "Actions & Context", icon: ListChecks },
  { to: "/copilot", label: "Gemini AI Co-Pilot", icon: Bot },
];

const SYSTEM_WINDOWS = [
  { to: "/history", label: "Workspace History", icon: History },
  { to: "/evaluation", label: "Evaluation & Telemetry", icon: BarChart3 },
  { to: "/settings", label: "Settings & Accessibility", icon: Settings },
];

export function AdaptiveSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const current = useWorkspaceStore((s) => s.current);
  const activeNavId = useWorkspaceStore((s) => s.activeNavId);
  const setActiveNavId = useWorkspaceStore((s) => s.setActiveNavId);

  const adaptiveItems = current?.config.adaptive_navigation || [];

  const handleTaskStepClick = (navId: string, targetCompId: string) => {
    setActiveNavId(navId);
    const targetComp = current?.config.components.find((c) => c.id === targetCompId);
    const targetRoute = targetComp ? resolveWindowForComponent(targetComp.component_type) : "/workspace";

    if (location.pathname !== targetRoute) {
      navigate(targetRoute);
      setTimeout(() => {
        document.getElementById(`widget-${targetCompId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 140);
    } else {
      document.getElementById(`widget-${targetCompId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (current) {
      api
        .logInteraction({
          workspace_id: current.id,
          event_type: "nav_click",
          target_id: navId,
          intent_category: current.intent_category,
          payload: { target_component_id: targetCompId, target_window: targetRoute },
        })
        .catch(() => {});
    }
    onNavigate?.();
  };

  return (
    <aside className="wm-glass-base flex h-full w-64 shrink-0 flex-col rounded-3xl p-3.5">
      <nav aria-label="Primary" className="space-y-3">
        <div>
          <p className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Workspace Windows
          </p>
          <ul className="space-y-1">
            {WORKSPACE_WINDOWS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-2.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all",
                        isActive
                          ? "wm-glossy-tab-active"
                          : "text-muted-foreground hover:bg-[#A31AFF]/15 hover:text-foreground"
                      )
                    }
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="border-t border-[var(--wm-glass-border)] pt-2.5">
          <p className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Platform
          </p>
          <ul className="space-y-1">
            {SYSTEM_WINDOWS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-2.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all",
                        isActive
                          ? "wm-glossy-tab-active"
                          : "text-muted-foreground hover:bg-[#A31AFF]/15 hover:text-foreground"
                      )
                    }
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      <div className="my-3 border-t border-[var(--wm-glass-border)]" />

      <nav aria-label="Task-Specific Adaptive" className="min-h-0 flex-1 overflow-y-auto pr-0.5">
        <div className="flex items-center justify-between px-2.5 pb-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Sparkles className="h-3 w-3 text-[#E082FF]" aria-hidden="true" />
            Task Workflow
          </span>
          {current && (
            <Badge variant="outline" className="px-2 py-0 text-[10px]">
              {adaptiveItems.length} steps
            </Badge>
          )}
        </div>

        {adaptiveItems.length === 0 ? (
          <p className="px-2.5 text-xs text-muted-foreground">
            Submit an intent objective to generate workflow navigation.
          </p>
        ) : (
          <ol className="space-y-1.5">
            {adaptiveItems.map((step) => {
              const isSelected = activeNavId === step.id;
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    onClick={() => handleTaskStepClick(step.id, step.target_component_id)}
                    aria-current={isSelected ? "step" : undefined}
                    className={cn(
                      "group flex w-full items-start gap-2.5 rounded-2xl border px-3 py-2 text-left transition-all",
                      isSelected
                        ? "wm-glossy-tab-active"
                        : "border-transparent hover:border-[var(--wm-glass-border)] hover:bg-[var(--wm-glass-base)]"
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums",
                        isSelected
                          ? "border border-[#DCE0E3] bg-gradient-to-b from-[#FCEEFF] via-[#A31AFF] to-[#6A0DAD] text-white"
                          : "wm-glass-base text-muted-foreground"
                      )}
                    >
                      {step.step_order}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-semibold">{step.label}</span>
                        {step.badge && (
                          <Badge
                            variant={step.urgency === "critical" ? "critical" : "secondary"}
                            className="px-1.5 py-0 text-[10px]"
                          >
                            {step.badge}
                          </Badge>
                        )}
                      </div>
                      <p className={cn("mt-0.5 line-clamp-2 text-[11px]", isSelected ? "text-[#FCEEFF]/85" : "text-muted-foreground")}>
                        {step.description}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </nav>

      {current && (
        <div className="wm-glass-elevated mt-3 rounded-2xl p-3 text-[11px]">
          <div className="flex items-center gap-1.5 font-semibold">
            <Activity className="h-3.5 w-3.5 text-[#E082FF]" aria-hidden="true" />
            <span>Engine Pipeline</span>
          </div>
          <p className="mt-1 text-muted-foreground tabular-nums">
            {current.config.ai_mode === "llm" ? current.config.provider_name : "Deterministic"} •{" "}
            {current.generation_latency_ms} ms
          </p>
        </div>
      )}
    </aside>
  );
}
