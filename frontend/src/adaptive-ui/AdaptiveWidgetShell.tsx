import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowDown, ArrowUp, EyeOff, GripVertical, Info, Pin, PinOff, Sparkles, ThumbsDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { resolveRegisteredWidget } from "@/adaptive-ui/registry/componentRegistry";
import { useAuthStore } from "@/store/useAuthStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import type { ComponentConfig } from "@/types/webmorph";
import { cn } from "@/utils/cn";

interface AdaptiveWidgetShellProps {
  component: ComponentConfig;
  dataset: Record<string, unknown>;
  gridCols: number;
  index: number;
  totalVisible: number;
  isHighlighted: boolean;
  onMove: (componentId: string, direction: "up" | "down") => void;
  onDragReorder?: (sourceId: string, targetId: string) => void;
  onAskGemini?: (component: ComponentConfig) => void;
}

export function AdaptiveWidgetShell({
  component,
  dataset,
  gridCols,
  index,
  totalVisible,
  isHighlighted,
  onMove,
  onDragReorder,
  onAskGemini,
}: AdaptiveWidgetShellProps) {
  const [showScore, setShowScore] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const reducedMotion = useAuthStore((s) => s.preferences?.reduced_motion ?? false);
  const sendFeedback = useWorkspaceStore((s) => s.sendComponentFeedback);
  const openChatWithPrompt = useWorkspaceStore((s) => s.openChatWithPrompt);

  const Widget = resolveRegisteredWidget(component.component_type);
  const clampedSpan = Math.min(gridCols, Math.max(1, component.col_span));

  return (
    <motion.div
      id={`widget-${component.id}`}
      layout={!reducedMotion}
      initial={reducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reducedMotion ? { duration: 0 } : { duration: 0.25, ease: "easeOut" }}
      style={{ gridColumn: `span ${clampedSpan} / span ${clampedSpan}` }}
      className="wm-widget-container scroll-mt-24"
      onDragOver={(e) => {
        if (!onDragReorder) return;
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        if (!onDragReorder) return;
        e.preventDefault();
        setDragOver(false);
        const sourceId = e.dataTransfer.getData("text/webmorph-widget-id");
        if (sourceId && sourceId !== component.id) {
          onDragReorder(sourceId, component.id);
        }
      }}
    >
      <Card
        className={cn(
          "h-full transition-all",
          component.zone === "hero" && "wm-glass-elevated",
          component.pinned && "border-[#E082FF]/70 shadow-[0_0_28px_-6px_rgba(184,41,255,0.55)]",
          isHighlighted && "ring-2 ring-[#B829FF]/80",
          dragOver && "ring-2 ring-dashed ring-[#FCEEFF]"
        )}
      >
        <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
          <div className="flex min-w-0 items-start gap-1.5">
            {onDragReorder && (
              <span
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/webmorph-widget-id", component.id);
                  e.dataTransfer.effectAllowed = "move";
                }}
                title="Drag to reorder widget"
                aria-hidden="true"
                className="mt-0.5 cursor-grab rounded p-0.5 text-muted-foreground/70 hover:text-foreground active:cursor-grabbing"
              >
                <GripVertical className="h-3.5 w-3.5" />
              </span>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-sm">{component.title}</CardTitle>
                <Badge variant="secondary" className="px-2 py-0 text-[10px] uppercase tracking-wide">
                  {component.zone}
                </Badge>
                {component.pinned && (
                  <Badge variant="default" className="px-2 py-0 text-[10px]">
                    Pinned
                  </Badge>
                )}
              </div>
              {component.subtitle && <CardDescription>{component.subtitle}</CardDescription>}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => {
                if (onAskGemini) {
                  onAskGemini(component);
                } else {
                  openChatWithPrompt(`Explain key takeaways in "${component.title}"`, true);
                }
              }}
              aria-label={`Ask Gemini AI about ${component.title}`}
              title="Ask Gemini AI about this widget"
              className="rounded-full p-1.5 text-[#6A0DAD] hover:bg-[#A31AFF]/20 dark:text-[#E082FF]"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setShowScore((v) => !v)}
              aria-expanded={showScore}
              aria-label={`Inspect priority score for ${component.title}`}
              className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-medium text-muted-foreground hover:bg-[#A31AFF]/20 hover:text-foreground tabular-nums"
            >
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{component.priority_score.toFixed(1)}</span>
            </button>

            <button
              type="button"
              onClick={() => sendFeedback(component, component.pinned ? "unpin" : "pin")}
              aria-pressed={component.pinned}
              aria-label={component.pinned ? `Unpin ${component.title}` : `Pin ${component.title}`}
              className={cn(
                "rounded-full p-1.5 text-muted-foreground hover:bg-[#A31AFF]/20 hover:text-foreground",
                component.pinned && "text-[#E082FF]"
              )}
            >
              {component.pinned ? (
                <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Pin className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              disabled={index === 0}
              onClick={() => onMove(component.id, "up")}
              aria-label={`Move ${component.title} up`}
              className="rounded-full p-1.5 text-muted-foreground hover:bg-[#A31AFF]/20 hover:text-foreground disabled:opacity-30"
            >
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              disabled={index >= totalVisible - 1}
              onClick={() => onMove(component.id, "down")}
              aria-label={`Move ${component.title} down`}
              className="rounded-full p-1.5 text-muted-foreground hover:bg-[#A31AFF]/20 hover:text-foreground disabled:opacity-30"
            >
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => sendFeedback(component, "hide")}
              aria-label={`Hide ${component.title}`}
              className="rounded-full p-1.5 text-muted-foreground hover:bg-amber-500/20 hover:text-amber-300"
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() =>
                sendFeedback(component, "reject", "Not relevant to my current workflow")
              }
              aria-label={`Reject recommendation ${component.title}`}
              className="rounded-full p-1.5 text-muted-foreground hover:bg-rose-500/20 hover:text-rose-300"
            >
              <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </CardHeader>

        {showScore && (
          <div className="wm-glass-modal mx-4 mb-2 rounded-2xl px-3.5 py-2 text-[11px]">
            <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-muted-foreground">
              <span>Intent: +{component.score_breakdown.intent_relevance}</span>
              <span>Task: +{component.score_breakdown.task_importance}</span>
              <span>Urgency: +{component.score_breakdown.urgency_alignment}</span>
              <span>Screen: +{component.score_breakdown.screen_fit}</span>
              <span>
                A11y: {component.score_breakdown.accessibility_fit >= 0 ? "+" : ""}
                {component.score_breakdown.accessibility_fit}
              </span>
              <span>
                Feedback: {component.score_breakdown.feedback_delta >= 0 ? "+" : ""}
                {component.score_breakdown.feedback_delta}
              </span>
              <span className="font-semibold text-[#6A0DAD] dark:text-[#E082FF]">
                Total: {component.score_breakdown.total_score}
              </span>
            </div>
          </div>
        )}

        <CardContent className="wm-card-padding pt-2">
          {Widget ? (
            <Widget component={component} dataset={dataset} />
          ) : (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/15 p-3 text-xs text-rose-300">
              Blocked unregistered component type: <code>{component.component_type}</code>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
