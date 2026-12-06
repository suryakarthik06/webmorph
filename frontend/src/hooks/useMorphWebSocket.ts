import { useCallback, useEffect, useRef, useState } from "react";
import { WS_BASE_URL } from "@/config/env";
import { useAuthStore } from "@/store/useAuthStore";
import { getDeviceDimensions, useWorkspaceStore } from "@/store/useWorkspaceStore";
import type { LayoutMode, MorphProgressEvent, WorkspaceRead } from "@/types/webmorph";

export function useMorphWebSocket() {
  const token = useAuthStore((s) => s.token);
  const wsRef = useRef<WebSocket | null>(null);
  const morphStartRef = useRef<number>(0);
  const [wsConnected, setWsConnected] = useState(false);

  const setMorphingState = useWorkspaceStore((s) => s.setMorphingState);
  const setWorkspace = useWorkspaceStore((s) => s.setWorkspace);
  const morphWithRest = useWorkspaceStore((s) => s.morphWithRest);
  const addToast = useWorkspaceStore((s) => s.addToast);

  useEffect(() => {
    if (!token) return;

    let active = true;
    const url = `${WS_BASE_URL}/workspace/ws?token=${encodeURIComponent(token)}`;
    let socket: WebSocket | null = null;
    try {
      socket = new WebSocket(url);
      wsRef.current = socket;
    } catch {
      return;
    }

    socket.onopen = () => {
      if (active) setWsConnected(true);
    };

    socket.onclose = () => {
      if (active) setWsConnected(false);
    };

    socket.onerror = () => {
      if (active) setWsConnected(false);
    };

    socket.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === "morph_progress") {
          setMorphingState(true, msg as MorphProgressEvent);
        } else if (msg.type === "workspace_ready" && msg.workspace) {
          const ws = msg.workspace as WorkspaceRead;
          setWorkspace(ws, morphStartRef.current || performance.now());
          addToast({
            title: `Morphed to ${ws.title}`,
            description: `${ws.config.components.filter((c) => !c.hidden).length} prioritized modules rendered via real-time pipeline.`,
            variant: "success",
          });
        } else if (msg.type === "error") {
          setMorphingState(false, null);
          addToast({
            title: "Morph error",
            description: typeof msg.detail === "string" ? msg.detail : "Invalid objective payload",
            variant: "error",
          });
        }
      } catch {
        // ignore malformed frames
      }
    };

    const pingTimer = window.setInterval(() => {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: "ping" }));
      }
    }, 25000);

    return () => {
      active = false;
      window.clearInterval(pingTimer);
      socket?.close();
    };
  }, [token, setMorphingState, setWorkspace, addToast]);

  const submitObjective = useCallback(
    async (objective: string, overrideLayout?: LayoutMode) => {
      const trimmed = objective.trim();
      if (!trimmed) return;

      const state = useWorkspaceStore.getState();
      const socket = wsRef.current;

      if (socket && socket.readyState === WebSocket.OPEN) {
        morphStartRef.current = performance.now();
        setMorphingState(true, {
          step: 1,
          total_steps: 6,
          stage: "Analysing intent",
          detail: "Streaming objective to WebMorph adaptive pipeline",
        });
        socket.send(
          JSON.stringify({
            type: "morph",
            payload: {
              objective: trimmed,
              device_context: getDeviceDimensions(state.simulatedDevice),
              override_layout: overrideLayout,
              from_workspace_id: state.current?.id,
            },
          })
        );
      } else {
        await morphWithRest(trimmed, overrideLayout);
      }
    },
    [morphWithRest, setMorphingState]
  );

  return { wsConnected, submitObjective };
}
