import { useEffect } from "react";
import { applyThemeOverride, useAuthStore } from "@/store/useAuthStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { subscribeWindowSync } from "@/utils/windowSync";

export function ThemeSync() {
  const theme = useAuthStore((s) => s.preferences?.theme ?? "system");

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (theme === "system") {
        applyThemeOverride("system", false);
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  useEffect(() => {
    return subscribeWindowSync((msg) => {
      if (msg.type === "THEME_SYNC") {
        applyThemeOverride(msg.theme, false);
        const prefs = useAuthStore.getState().preferences;
        if (prefs) {
          useAuthStore.setState({ preferences: { ...prefs, theme: msg.theme } });
        }
      } else if (msg.type === "WORKSPACE_SYNC") {
        const records =
          (msg.workspace.config.dataset_snapshot?.records as Array<Record<string, unknown>> | undefined) || [];
        useWorkspaceStore.setState({
          current: msg.workspace,
          selectedRecord: records[0] ?? null,
        });
      } else if (msg.type === "DRILL_SYNC") {
        useWorkspaceStore.setState({ drillFilter: msg.drillFilter });
      } else if (msg.type === "CHAT_SYNC") {
        const cur = useWorkspaceStore.getState().current;
        if (cur?.id === msg.workspaceId) {
          useWorkspaceStore.setState({ chatMessages: msg.messages });
        }
      }
    });
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      const state = useWorkspaceStore.getState();
      if (state.livePulseEnabled) {
        state.tickLiveTelemetry();
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, []);

  return null;
}
