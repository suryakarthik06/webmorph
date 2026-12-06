import type { ChatMessage, DrillFilter, ThemeMode, WorkspaceRead } from "@/types/webmorph";

export type WindowKey =
  | "overview"
  | "analytics"
  | "records"
  | "actions"
  | "copilot"
  | "history"
  | "evaluation"
  | "settings";

export type WindowSyncMessage =
  | { type: "WORKSPACE_SYNC"; workspace: WorkspaceRead }
  | { type: "DRILL_SYNC"; drillFilter: DrillFilter | null }
  | { type: "THEME_SYNC"; theme: ThemeMode }
  | { type: "CHAT_SYNC"; workspaceId: string; messages: ChatMessage[] };

const CHANNEL_NAME = "webmorph-window-sync";
const TAB_ID = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

let sharedChannel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  if (!sharedChannel) {
    sharedChannel = new BroadcastChannel(CHANNEL_NAME);
  }
  return sharedChannel;
}

export function broadcastWindowSync(payload: WindowSyncMessage): void {
  try {
    getChannel()?.postMessage({ sender: TAB_ID, payload });
  } catch {
    // ignore environments without BroadcastChannel support
  }
}

export function subscribeWindowSync(handler: (msg: WindowSyncMessage) => void): () => void {
  const ch = getChannel();
  if (!ch) return () => {};
  const listener = (ev: MessageEvent<{ sender?: string; payload?: WindowSyncMessage }>) => {
    if (!ev.data?.payload || ev.data.sender === TAB_ID) return;
    handler(ev.data.payload);
  };
  ch.addEventListener("message", listener);
  return () => ch.removeEventListener("message", listener);
}

export function openPopoutWindow(windowKey: WindowKey): Window | null {
  if (typeof window === "undefined") return null;
  return window.open(
    `/popout/${windowKey}`,
    `webmorph-popout-${windowKey}`,
    "popup=yes,width=1080,height=760,resizable=yes,scrollbars=yes"
  );
}
