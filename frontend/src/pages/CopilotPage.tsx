import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Settings, Sparkles } from "lucide-react";
import { GeminiChatPanel } from "@/components/chat/GeminiChatPanel";
import { WindowHeader } from "@/components/workspace/WindowHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuthStore } from "@/store/useAuthStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

export function CopilotPage({ isPopout = false }: { isPopout?: boolean }) {
  const navigate = useNavigate();
  const current = useWorkspaceStore((s) => s.current);
  const aiStatus = useWorkspaceStore((s) => s.aiStatus);
  const loadInitialWorkspace = useWorkspaceStore((s) => s.loadInitialWorkspace);
  const modelTier = useAuthStore((s) => s.preferences?.preferred_gemini_model || "gemini-4-hydrogen");

  useEffect(() => {
    if (!current) loadInitialWorkspace();
  }, [current, loadInitialWorkspace]);

  const kpis =
    (current?.config.dataset_snapshot?.kpis as Array<Record<string, unknown>> | undefined) || [];
  const insights =
    (current?.config.dataset_snapshot?.insights as Array<Record<string, unknown>> | undefined) || [];

  return (
    <div className="space-y-5">
      <WindowHeader
        windowKey="copilot"
        title="Gemini AI Co-Pilot"
        subtitle="Conversational telemetry analysis and direct workspace command execution."
        badgeText={aiStatus?.has_api_key ? modelTier : "Grounded Co-Pilot"}
        badgeVariant={aiStatus?.has_api_key ? "positive" : "default"}
        isPopout={isPopout}
        actions={
          !isPopout ? (
            <Button size="sm" variant="outline" onClick={() => navigate("/settings")}>
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              Model Tier Settings
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <GeminiChatPanel />
        </div>

        {current && (
          <aside aria-label="Grounded Telemetry Snapshot" className="space-y-4 xl:col-span-4">
            <Card className="wm-glass-elevated">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-[#E082FF]" aria-hidden="true" />
                  Live Context Feed
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="default" className="capitalize">
                    {current.intent_category.replace(/_/g, " ")}
                  </Badge>
                  <Badge variant="secondary" className="capitalize">
                    {current.layout_mode.replace(/_/g, " ")}
                  </Badge>
                </div>
                <p className="text-muted-foreground">{current.objective}</p>

                {kpis.length > 0 && (
                  <div className="space-y-2 border-t border-[var(--wm-glass-border)] pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      KPIs Visible to AI
                    </p>
                    {kpis.slice(0, 4).map((k, idx) => (
                      <div
                        key={String(k.id ?? idx)}
                        className="wm-glass-base flex items-center justify-between gap-2 rounded-xl px-3 py-2"
                      >
                        <span className="truncate text-muted-foreground">{String(k.label)}</span>
                        <span className="font-semibold tabular-nums">{String(k.value)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {insights.length > 0 && (
                  <div className="space-y-1.5 border-t border-[var(--wm-glass-border)] pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Top Grounded Insight
                    </p>
                    <p className="font-medium">{String(insights[0].title)}</p>
                    <p className="text-muted-foreground">{String(insights[0].summary)}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </aside>
        )}
      </div>
    </div>
  );
}
