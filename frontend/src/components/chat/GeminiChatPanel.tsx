import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/store/useAuthStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { cn } from "@/utils/cn";
import { isVoiceRecognitionSupported, speakBriefing, startVoiceDictation } from "@/utils/voice";

function renderFormattedContent(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((segment, i) => {
    if (segment.startsWith("**") && segment.endsWith("**") && segment.length > 4) {
      return <strong key={i} className="font-semibold">{segment.slice(2, -2)}</strong>;
    }
    if (segment.startsWith("`") && segment.endsWith("`") && segment.length > 2) {
      return (
        <code key={i} className="rounded bg-[#A31AFF]/20 px-1 py-0.5 font-mono text-[11px]">
          {segment.slice(1, -1)}
        </code>
      );
    }
    return <span key={i}>{segment}</span>;
  });
}

export function GeminiChatPanel() {
  const current = useWorkspaceStore((s) => s.current);
  const aiStatus = useWorkspaceStore((s) => s.aiStatus);
  const chatMessages = useWorkspaceStore((s) => s.chatMessages);
  const chatLoading = useWorkspaceStore((s) => s.chatLoading);
  const streamingReply = useWorkspaceStore((s) => s.streamingReply);
  const chatDraftPrompt = useWorkspaceStore((s) => s.chatDraftPrompt);
  const setChatDraftPrompt = useWorkspaceStore((s) => s.setChatDraftPrompt);
  const sendChatMessage = useWorkspaceStore((s) => s.sendChatMessage);
  const clearChatMessages = useWorkspaceStore((s) => s.clearChatMessages);
  const applyChatCommand = useWorkspaceStore((s) => s.applyChatCommand);
  const drillFilter = useWorkspaceStore((s) => s.drillFilter);
  const addToast = useWorkspaceStore((s) => s.addToast);

  const preferredGeminiModel = useAuthStore(
    (s) => s.preferences?.preferred_gemini_model || "gemini-4-hydrogen"
  );

  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const stopVoiceRef = useRef<(() => void) | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (chatDraftPrompt) {
      setInput(chatDraftPrompt);
    }
  }, [chatDraftPrompt]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatMessages.length, chatLoading, streamingReply]);

  useEffect(() => {
    return () => {
      stopVoiceRef.current?.();
    };
  }, []);

  const quickPrompts = useMemo(() => {
    const cat = current?.intent_category || "executive_overview";
    if (cat === "financial_investigation") {
      return [
        "Summarize the biggest failure driver today",
        "Switch to split focus layout",
        "Retry recoverable transactions",
      ];
    }
    if (cat === "sales_analysis") {
      return [
        "Which region has the highest QoQ momentum?",
        "Focus on EMEA records",
        "Switch to triage command layout",
      ];
    }
    if (cat === "project_management") {
      return [
        "Which deliverables need immediate escalation?",
        "Rebalance squad workload",
        "Switch to compact stream layout",
      ];
    }
    if (cat === "incident_monitoring") {
      return [
        "Explain root cause of firing SEV-1 alerts",
        "Run standby failover recovery",
        "Switch layout to accessible linear",
      ];
    }
    return [
      "Summarize the active workspace signals",
      "Switch to incident command",
      "Switch to split focus layout",
    ];
  }, [current?.intent_category]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || chatLoading) return;
    setInput("");
    setChatDraftPrompt("");
    await sendChatMessage(text, preferredGeminiModel);
  };

  const handleVoiceToggle = () => {
    if (listening) {
      stopVoiceRef.current?.();
      setListening(false);
      return;
    }
    if (!isVoiceRecognitionSupported()) {
      addToast({
        title: "Voice input unavailable",
        description: "Browser speech recognition is unavailable here; type your question below.",
        variant: "warning",
      });
      return;
    }
    setListening(true);
    stopVoiceRef.current = startVoiceDictation({
      onTranscript: (text) => setInput((prev) => (prev ? `${prev} ${text}` : text)),
      onError: (reason) => addToast({ title: "Microphone note", description: reason, variant: "warning" }),
      onEnd: () => setListening(false),
    });
  };

  if (!current) return null;

  const isGeminiLive = aiStatus?.configured_provider === "gemini" && aiStatus.has_api_key;

  return (
    <section
      aria-label="Gemini AI Co-Pilot Conversation"
      className="wm-glass-elevated flex h-[68dvh] min-h-[28rem] flex-col overflow-hidden rounded-3xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--wm-glass-border)] px-5 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <span className="wm-chrome-sphere h-8 w-8 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-sm font-bold tracking-tight">Conversation Stream</h2>
              <Badge variant={isGeminiLive ? "positive" : "default"} className="text-[10px]">
                {isGeminiLive ? preferredGeminiModel : "Grounded AI Co-Pilot"}
              </Badge>
            </div>
            <p className="truncate text-[11px] text-muted-foreground">{current.title}</p>
          </div>
        </div>

        {chatMessages.length > 0 && (
          <Button size="sm" variant="outline" onClick={() => clearChatMessages()}>
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear Thread
          </Button>
        )}
      </div>

      {drillFilter && (
        <div className="flex items-center justify-between border-b border-[var(--wm-glass-border)] bg-[#A31AFF]/15 px-5 py-2 text-xs">
          <span>
            Active Cohort Focus: <strong className="text-[#6A0DAD] dark:text-[#E082FF]">{drillFilter.value}</strong>
          </span>
          <Sparkles className="h-3.5 w-3.5 text-[#E082FF]" aria-hidden="true" />
        </div>
      )}

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {chatMessages.length === 0 && (
          <div className="wm-glass-base space-y-3 rounded-2xl p-4 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[#6A0DAD] dark:text-[#E082FF]">
              <Bot className="h-4 w-4" aria-hidden="true" />
              Workspace-Grounded Gemini Co-Pilot
            </div>
            <p className="leading-relaxed text-muted-foreground">
              Ask questions about KPIs, outliers, or uploaded CSV rows—or tell Gemini to filter records
              or switch workspace layouts directly from chat.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {quickPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => sendChatMessage(qp, preferredGeminiModel)}
                  className="wm-glossy-pill rounded-full px-3.5 py-1.5 text-left text-xs font-medium hover:text-foreground"
                >
                  {qp}
                </button>
              ))}
            </div>
          </div>
        )}

        {chatMessages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={cn("flex flex-col gap-1.5", isUser ? "items-end" : "items-start")}
            >
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed sm:text-sm",
                  isUser
                    ? "wm-neon-btn rounded-br-sm font-medium"
                    : "wm-glass-base rounded-bl-sm text-foreground"
                )}
              >
                <div className="whitespace-pre-wrap">{renderFormattedContent(msg.content)}</div>

                {!isUser && msg.ui_commands && msg.ui_commands.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--wm-glass-border)] pt-2.5">
                    {msg.ui_commands.map((cmd, idx) => (
                      <button
                        key={`${msg.id}-cmd-${idx}`}
                        type="button"
                        onClick={() => applyChatCommand(cmd)}
                        className="wm-glossy-tab-active inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold"
                      >
                        <Wand2 className="h-3 w-3" aria-hidden="true" />
                        {cmd.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {!isUser && (
                <div className="flex items-center gap-2 px-1 text-[11px] text-muted-foreground">
                  <span>{msg.model_name}</span>
                  <span>•</span>
                  <span>{msg.latency_ms} ms</span>
                  <button
                    type="button"
                    onClick={() => speakBriefing(current.id, msg.content)}
                    aria-label="Speak AI response"
                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 hover:bg-[#A31AFF]/20 hover:text-foreground"
                  >
                    <Volume2 className="h-3 w-3" aria-hidden="true" />
                    Speak
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {chatLoading && (
          <div className="flex flex-col items-start gap-1.5">
            {streamingReply ? (
              <div className="wm-glass-base max-w-[85%] rounded-2xl rounded-bl-sm px-4 py-3 text-xs leading-relaxed sm:text-sm">
                <div className="whitespace-pre-wrap">
                  {streamingReply}
                  <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse rounded-sm bg-[#E082FF]" />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-[#E082FF]" aria-hidden="true" />
                Reasoning over active workspace telemetry...
              </div>
            )}
          </div>
        )}
      </div>

      {chatMessages.length > 0 && (
        <div className="flex gap-2 overflow-x-auto border-t border-[var(--wm-glass-border)] px-4 py-2.5">
          {quickPrompts.map((qp) => (
            <button
              key={qp}
              type="button"
              disabled={chatLoading}
              onClick={() => sendChatMessage(qp, preferredGeminiModel)}
              className="wm-glossy-pill shrink-0 rounded-full px-3 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
            >
              {qp}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2.5 border-t border-[var(--wm-glass-border)] p-4"
      >
        <button
          type="button"
          onClick={handleVoiceToggle}
          aria-label={listening ? "Stop voice dictation" : "Dictate chat prompt"}
          aria-pressed={listening}
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-all",
            listening
              ? "border-rose-400 bg-rose-500/25 text-rose-200 animate-pulse"
              : "wm-glossy-pill text-muted-foreground hover:text-foreground"
          )}
        >
          {listening ? <MicOff className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
        </button>

        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Gemini about metrics, trends, records, or tell it to morph layouts..."
          aria-label="Gemini chat message"
          className="h-10 flex-1 rounded-full px-4 text-sm"
          disabled={chatLoading}
        />

        <Button
          type="submit"
          disabled={chatLoading || !input.trim()}
          aria-label="Send message to Gemini Co-Pilot"
          className="h-10 px-5"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          Send
        </Button>
      </form>
    </section>
  );
}
