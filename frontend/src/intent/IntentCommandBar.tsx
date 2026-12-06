import { FormEvent, useEffect, useRef, useState } from "react";
import { Loader2, Mic, MicOff, Sparkles, Wand2, Wifi, WifiOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMorphWebSocket } from "@/hooks/useMorphWebSocket";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import type { LayoutMode } from "@/types/webmorph";
import { cn } from "@/utils/cn";
import { isVoiceRecognitionSupported, startVoiceDictation } from "@/utils/voice";

const MORPH_STAGES = [
  "Analysing intent",
  "Understanding context",
  "Selecting components",
  "Prioritizing information",
  "Reorganizing workspace",
  "Finalizing interface",
];

export function IntentCommandBar() {
  const current = useWorkspaceStore((s) => s.current);
  const scenarios = useWorkspaceStore((s) => s.scenarios);
  const isMorphing = useWorkspaceStore((s) => s.isMorphing);
  const morphProgress = useWorkspaceStore((s) => s.morphProgress);
  const customizeLayout = useWorkspaceStore((s) => s.customizeLayout);
  const addToast = useWorkspaceStore((s) => s.addToast);

  const { wsConnected, submitObjective } = useMorphWebSocket();
  const [objective, setObjective] = useState(current?.objective || "");
  const [listening, setListening] = useState(false);
  const stopVoiceRef = useRef<(() => void) | null>(null);
  const lastSyncedWsIdRef = useRef<string | null>(current?.id ?? null);

  useEffect(() => {
    if (current?.id && current.id !== lastSyncedWsIdRef.current) {
      lastSyncedWsIdRef.current = current.id;
      setObjective(current.objective);
    } else if (current?.objective && lastSyncedWsIdRef.current === null) {
      lastSyncedWsIdRef.current = current.id;
      setObjective(current.objective);
    }
  }, [current?.id, current?.objective]);

  useEffect(() => {
    return () => {
      stopVoiceRef.current?.();
    };
  }, []);

  const handleVoiceToggle = () => {
    if (listening) {
      stopVoiceRef.current?.();
      setListening(false);
      return;
    }
    if (!isVoiceRecognitionSupported()) {
      addToast({
        title: "Voice dictation unavailable",
        description: "Try Chrome or Safari to dictate workspace objectives.",
        variant: "warning",
      });
      return;
    }
    setListening(true);
    stopVoiceRef.current = startVoiceDictation({
      onTranscript: (text) => {
        setObjective(text);
        submitObjective(text);
      },
      onError: (reason) => addToast({ title: "Voice note", description: reason, variant: "warning" }),
      onEnd: () => setListening(false),
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!objective.trim() || isMorphing) return;
    await submitObjective(objective);
  };

  const handleScenarioLaunch = async (prompt: string) => {
    setObjective(prompt);
    await submitObjective(prompt);
  };

  return (
    <section
      aria-label="Intent Command Center"
      className="wm-glass-elevated rounded-3xl p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#DCE0E3]/40 bg-[#A31AFF]/25 text-[#FCEEFF] shadow-[0_0_12px_rgba(184,41,255,0.4)]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Natural-Language Objective
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant={wsConnected ? "positive" : "secondary"} className="text-[11px]">
            {wsConnected ? (
              <>
                <Wifi className="h-3 w-3" aria-hidden="true" /> Live WS Stream
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3" aria-hidden="true" /> HTTP Morph Mode
              </>
            )}
          </Badge>

          {current && (
            <div className="wm-glossy-pill flex items-center gap-2 rounded-full px-3.5 py-1">
              <label htmlFor="wm-layout-select" className="text-xs text-muted-foreground">
                Layout:
              </label>
              <select
                id="wm-layout-select"
                value={current.layout_mode}
                onChange={(e) => customizeLayout({ layout_mode: e.target.value as LayoutMode })}
                className="bg-transparent text-xs font-semibold text-foreground focus-visible:outline-none"
              >
                <option value="executive_grid" className="bg-[#1A002B] text-white">Executive Grid</option>
                <option value="split_focus" className="bg-[#1A002B] text-white">Split Focus</option>
                <option value="triage_command" className="bg-[#1A002B] text-white">Triage Command</option>
                <option value="compact_stream" className="bg-[#1A002B] text-white">Compact Stream</option>
                <option value="accessible_linear" className="bg-[#1A002B] text-white">Accessible Linear</option>
              </select>
            </div>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="intent-objective-input" className="visually-hidden">
          Enter your workspace objective
        </label>
        <Input
          id="intent-objective-input"
          value={objective}
          onChange={(e) => setObjective(e.target.value)}
          placeholder="Describe what you need to accomplish (e.g., Investigate today's failed transactions...)"
          className="h-11 flex-1 rounded-full px-5 text-sm"
          disabled={isMorphing}
        />
        <Button
          type="button"
          variant="outline"
          onClick={handleVoiceToggle}
          disabled={isMorphing}
          aria-label={listening ? "Stop voice input" : "Speak objective"}
          aria-pressed={listening}
          className={cn("h-11 px-4", listening && "border-rose-400 text-rose-300 animate-pulse")}
        >
          {listening ? <MicOff className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
          <span className="hidden md:inline">{listening ? "Listening..." : "Voice"}</span>
        </Button>
        <Button
          type="submit"
          disabled={isMorphing || !objective.trim()}
          className="h-11 px-6"
        >
          {isMorphing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Morphing UI...
            </>
          ) : (
            <>
              <Wand2 className="h-4 w-4" aria-hidden="true" />
              Morph Workspace
            </>
          )}
        </Button>
      </form>

      {scenarios.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-medium text-muted-foreground">Floating Scenarios:</span>
          {scenarios.map((s) => {
            const isActive = current?.intent_category === s.id;
            return (
              <button
                key={s.id}
                type="button"
                disabled={isMorphing}
                onClick={() => handleScenarioLaunch(s.prompt)}
                className={cn(
                  "rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-200",
                  isActive
                    ? "wm-glossy-tab-active"
                    : "wm-glossy-pill text-muted-foreground hover:text-foreground"
                )}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      )}

      {isMorphing && morphProgress && (
        <div
          role="status"
          aria-live="polite"
          className="wm-glass-modal mt-4 rounded-2xl p-4"
        >
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="text-[#6A0DAD] dark:text-[#E082FF]">
              Stage {morphProgress.step} of {morphProgress.total_steps}: {morphProgress.stage}
            </span>
            <span className="text-muted-foreground">{morphProgress.detail}</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-6">
            {MORPH_STAGES.map((label, idx) => {
              const stepNum = idx + 1;
              const done = stepNum < morphProgress.step;
              const active = stepNum === morphProgress.step;
              return (
                <div
                  key={label}
                  className={cn(
                    "rounded-xl border px-2.5 py-2 text-[11px] font-medium transition-all",
                    done && "border-emerald-400/50 bg-emerald-500/20 text-emerald-300",
                    active && "wm-glossy-tab-active",
                    !done && !active && "border-[var(--wm-glass-border)] bg-[var(--wm-glass-base)] text-muted-foreground"
                  )}
                >
                  {stepNum}. {label}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
