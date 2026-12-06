import { create } from "zustand";
import { api } from "@/services/api";
import { broadcastWindowSync } from "@/utils/windowSync";
import type {
  AIStatusInfo,
  ChatMessage,
  ChatUICommand,
  ComponentConfig,
  DeviceType,
  DrillFilter,
  LayoutMode,
  MorphProgressEvent,
  ScenarioPreset,
  TransformationHistoryItem,
  WorkspaceRead,
  WorkspaceSummary,
} from "@/types/webmorph";

export interface ToastNotice {
  id: string;
  title: string;
  description?: string;
  variant: "info" | "success" | "warning" | "error";
}

interface WorkspaceState {
  current: WorkspaceRead | null;
  history: WorkspaceSummary[];
  transformations: TransformationHistoryItem[];
  scenarios: ScenarioPreset[];
  aiStatus: AIStatusInfo | null;
  isLoading: boolean;
  isMorphing: boolean;
  morphProgress: MorphProgressEvent | null;
  activeNavId: string | null;
  searchQuery: string;
  filterValues: Record<string, string>;
  drillFilter: DrillFilter | null;
  selectedRecord: Record<string, unknown> | null;
  simulatedDevice: DeviceType;
  lastUiTransformMs: number | null;
  toasts: ToastNotice[];
  announcement: string;
  chatMessages: ChatMessage[];
  chatLoading: boolean;
  streamingReply: string;
  chatOpen: boolean;
  chatDraftPrompt: string;
  commandPaletteOpen: boolean;
  uploadModalOpen: boolean;
  livePulseEnabled: boolean;

  setWorkspace: (ws: WorkspaceRead, uiStartTime?: number) => void;
  setMorphingState: (morphing: boolean, progress?: MorphProgressEvent | null) => void;
  setActiveNavId: (navId: string | null) => void;
  setSearchQuery: (q: string) => void;
  setFilterValue: (key: string, val: string) => void;
  setDrillFilter: (drill: DrillFilter | null) => void;
  setSelectedRecord: (record: Record<string, unknown> | null) => void;
  setSimulatedDevice: (device: DeviceType) => void;
  addToast: (toast: Omit<ToastNotice, "id">) => void;
  dismissToast: (id: string) => void;
  setChatOpen: (open: boolean) => void;
  setChatDraftPrompt: (prompt: string) => void;
  openChatWithPrompt: (prompt: string, autoSend?: boolean) => Promise<void>;
  loadChatMessages: (workspaceId: string) => Promise<void>;
  sendChatMessage: (message: string, model?: string) => Promise<void>;
  clearChatMessages: () => Promise<void>;
  applyChatCommand: (cmd: ChatUICommand) => Promise<void>;
  setCommandPaletteOpen: (open: boolean) => void;
  setUploadModalOpen: (open: boolean) => void;
  uploadDataset: (file: File, objective?: string) => Promise<void>;
  fetchDatasetUrl: (url: string, objective?: string) => Promise<void>;
  setLivePulseEnabled: (enabled: boolean) => void;
  tickLiveTelemetry: () => void;

  loadInitialWorkspace: () => Promise<void>;
  loadHistory: () => Promise<void>;
  morphWithRest: (objective: string, overrideLayout?: LayoutMode) => Promise<void>;
  restoreWorkspace: (workspaceId: string) => Promise<void>;
  undoWorkspace: () => Promise<void>;
  customizeLayout: (payload: {
    layout_mode?: LayoutMode;
    pinned_component_ids?: string[];
    hidden_component_ids?: string[];
    component_order?: string[];
  }) => Promise<void>;
  sendComponentFeedback: (
    comp: ComponentConfig,
    feedbackType: "pin" | "unpin" | "hide" | "unhide" | "reorder" | "reject" | "upvote",
    reason?: string
  ) => Promise<void>;
  executeAction: (actionId: string, targetItemId?: string) => Promise<void>;
}

export function getDeviceDimensions(device: DeviceType): {
  device_type: DeviceType;
  screen_width: number;
  screen_height: number;
} {
  if (device === "mobile") {
    return { device_type: "mobile", screen_width: 390, screen_height: 844 };
  }
  if (device === "tablet") {
    return { device_type: "tablet", screen_width: 834, screen_height: 1112 };
  }
  return {
    device_type: "desktop",
    screen_width: typeof window !== "undefined" ? Math.max(1200, window.innerWidth) : 1440,
    screen_height: typeof window !== "undefined" ? window.innerHeight : 900,
  };
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  current: null,
  history: [],
  transformations: [],
  scenarios: [],
  aiStatus: null,
  isLoading: false,
  isMorphing: false,
  morphProgress: null,
  activeNavId: null,
  searchQuery: "",
  filterValues: {},
  drillFilter: null,
  selectedRecord: null,
  simulatedDevice: "desktop",
  lastUiTransformMs: null,
  toasts: [],
  announcement: "",
  chatMessages: [],
  chatLoading: false,
  streamingReply: "",
  chatOpen: false,
  chatDraftPrompt: "",
  commandPaletteOpen: false,
  uploadModalOpen: false,
  livePulseEnabled: false,

  addToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...toast, id }] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 4500);
  },

  dismissToast: (id) => {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },

  setWorkspace: (ws, uiStartTime) => {
    const records = (ws.config.dataset_snapshot?.records as Array<Record<string, unknown>> | undefined) || [];
    const firstNav = ws.config.adaptive_navigation?.[0]?.id ?? null;

    set({
      current: ws,
      activeNavId: firstNav,
      searchQuery: "",
      filterValues: {},
      drillFilter: null,
      selectedRecord: records[0] ?? null,
      isMorphing: false,
      morphProgress: null,
      announcement: `Workspace reconfigured for ${ws.title}. ${ws.config.adaptive_navigation.length} task navigation steps ready.`,
    });

    api.getChatMessages(ws.id).then((msgs) => set({ chatMessages: msgs })).catch(() => set({ chatMessages: [] }));
    broadcastWindowSync({ type: "WORKSPACE_SYNC", workspace: ws });

    if (uiStartTime !== undefined) {
      requestAnimationFrame(() => {
        const measured = Math.round((performance.now() - uiStartTime) * 100) / 100;
        set({ lastUiTransformMs: measured });
        api.getTransformations().then((transforms) => {
          set({ transformations: transforms });
          if (transforms[0]) {
            api.reportTransformTiming(transforms[0].id, measured).catch(() => {});
          }
        }).catch(() => {});
      });
    } else {
      api.getTransformations().then((transforms) => set({ transformations: transforms })).catch(() => {});
    }
    api.getHistory().then((history) => set({ history })).catch(() => {});
  },

  setMorphingState: (morphing, progress = null) =>
    set({ isMorphing: morphing, morphProgress: progress }),

  setActiveNavId: (navId) => set({ activeNavId: navId }),
  setSearchQuery: (q) => set({ searchQuery: q }),
  setFilterValue: (key, val) =>
    set((s) => ({ filterValues: { ...s.filterValues, [key]: val } })),
  setDrillFilter: (drill) => {
    set({ drillFilter: drill });
    broadcastWindowSync({ type: "DRILL_SYNC", drillFilter: drill });
  },
  setSelectedRecord: (record) => set({ selectedRecord: record }),
  setSimulatedDevice: (device) => set({ simulatedDevice: device }),
  setChatOpen: (open) => set({ chatOpen: open }),
  setChatDraftPrompt: (prompt) => set({ chatDraftPrompt: prompt }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setUploadModalOpen: (open) => set({ uploadModalOpen: open }),

  loadChatMessages: async (workspaceId) => {
    try {
      const msgs = await api.getChatMessages(workspaceId);
      set({ chatMessages: msgs });
    } catch {
      set({ chatMessages: [] });
    }
  },

  openChatWithPrompt: async (prompt, autoSend = false) => {
    set({ chatOpen: true, chatDraftPrompt: autoSend ? "" : prompt });
    if (autoSend && prompt.trim()) {
      await get().sendChatMessage(prompt);
    }
  },

  sendChatMessage: async (message, model) => {
    const current = get().current;
    const trimmed = message.trim();
    if (!current || !trimmed || get().chatLoading) return;

    set({ chatLoading: true, streamingReply: "", chatDraftPrompt: "" });
    const focused_context = get().drillFilter
      ? { key: get().drillFilter?.key, value: get().drillFilter?.value }
      : get().selectedRecord
      ? { selected_record: get().selectedRecord }
      : undefined;

    const finalizeResponse = (res: Awaited<ReturnType<typeof api.sendChatMessage>>) => {
      if (res.workspace) {
        const changedWorkspace = res.workspace.id !== current.id;
        const nextMsgs = changedWorkspace
          ? [res.user_message, res.assistant_message]
          : [...get().chatMessages, res.user_message, res.assistant_message];
        set({
          current: res.workspace,
          chatMessages: nextMsgs,
          chatLoading: false,
          streamingReply: "",
        });
        broadcastWindowSync({ type: "WORKSPACE_SYNC", workspace: res.workspace });
        broadcastWindowSync({ type: "CHAT_SYNC", workspaceId: res.workspace.id, messages: nextMsgs });
      } else {
        const nextMsgs = [...get().chatMessages, res.user_message, res.assistant_message];
        set({
          chatMessages: nextMsgs,
          chatLoading: false,
          streamingReply: "",
        });
        broadcastWindowSync({ type: "CHAT_SYNC", workspaceId: current.id, messages: nextMsgs });
      }

      for (const cmd of res.ui_commands) {
        if (cmd.action === "filter") {
          set({
            searchQuery: cmd.filter_query ?? "",
            drillFilter: cmd.filter_value
              ? {
                  key: cmd.filter_key || "cohort",
                  value: cmd.filter_value,
                  label: cmd.filter_value,
                }
              : null,
          });
        }
      }
    };

    try {
      await api.streamChatMessage(
        current.id,
        { message: trimmed, model, focused_context },
        {
          onDelta: (chunk) => {
            set((s) => ({ streamingReply: s.streamingReply + chunk }));
          },
          onDone: (res) => finalizeResponse(res),
        }
      );
      if (get().chatLoading) {
        set({ chatLoading: false, streamingReply: "" });
      }
    } catch {
      try {
        const fallbackRes = await api.sendChatMessage(current.id, {
          message: trimmed,
          model,
          focused_context,
        });
        finalizeResponse(fallbackRes);
      } catch (err) {
        set({ chatLoading: false, streamingReply: "" });
        get().addToast({
          title: "Gemini Co-Pilot error",
          description: err instanceof Error ? err.message : "Could not reach AI assistant",
          variant: "error",
        });
      }
    }
  },

  clearChatMessages: async () => {
    const current = get().current;
    if (!current) return;
    await api.clearChatMessages(current.id);
    set({ chatMessages: [] });
    broadcastWindowSync({ type: "CHAT_SYNC", workspaceId: current.id, messages: [] });
  },

  applyChatCommand: async (cmd) => {
    if (cmd.action === "morph" && cmd.objective) {
      await get().morphWithRest(cmd.objective, cmd.layout_mode ?? undefined);
      return;
    }
    if (cmd.action === "layout" && cmd.layout_mode) {
      await get().customizeLayout({ layout_mode: cmd.layout_mode });
      return;
    }
    if (cmd.action === "filter") {
      set({
        searchQuery: cmd.filter_query ?? "",
        drillFilter: cmd.filter_value
          ? {
              key: cmd.filter_key || "cohort",
              value: cmd.filter_value,
              label: cmd.filter_value,
            }
          : null,
      });
      get().addToast({
        title: cmd.filter_query ? `Filtered by "${cmd.filter_query}"` : "Cleared workspace filters",
        variant: "info",
      });
      return;
    }
    if (cmd.action === "execute_action" && cmd.action_id) {
      await get().executeAction(cmd.action_id);
    }
  },

  uploadDataset: async (file, objective = "Analyze uploaded dataset KPIs, top segments, and records.") => {
    const uiStart = performance.now();
    set({ isMorphing: true });
    try {
      const ws = await api.uploadDataset(file, objective, getDeviceDimensions(get().simulatedDevice));
      get().setWorkspace(ws, uiStart);
      set({ uploadModalOpen: false });
      get().addToast({
        title: `Loaded ${file.name}`,
        description: `Auto-profiled into ${ws.config.components.filter((c) => !c.hidden).length} adaptive modules.`,
        variant: "success",
      });
    } catch (err) {
      set({ isMorphing: false });
      get().addToast({
        title: "Dataset import failed",
        description: err instanceof Error ? err.message : "Check CSV/JSON formatting",
        variant: "error",
      });
    }
  },

  fetchDatasetUrl: async (url, objective = "Analyze live external API metrics, top segments, and records.") => {
    const uiStart = performance.now();
    set({ isMorphing: true });
    try {
      const ws = await api.fetchDatasetUrl(url, objective, getDeviceDimensions(get().simulatedDevice));
      get().setWorkspace(ws, uiStart);
      set({ uploadModalOpen: false });
      get().addToast({
        title: "Fetched Live API Telemetry",
        description: `Auto-profiled into ${ws.config.components.filter((c) => !c.hidden).length} adaptive modules.`,
        variant: "success",
      });
    } catch (err) {
      set({ isMorphing: false });
      get().addToast({
        title: "External API fetch failed",
        description: err instanceof Error ? err.message : "Check JSON endpoint URL",
        variant: "error",
      });
    }
  },

  setLivePulseEnabled: (enabled) => set({ livePulseEnabled: enabled }),

  tickLiveTelemetry: () => {
    const cur = get().current;
    if (!cur || !get().livePulseEnabled) return;
    const snap = structuredClone(cur.config.dataset_snapshot) as Record<string, unknown>;
    const seriesKeys = ["hourly_trend", "monthly_trend", "custom_trend", "burndown"];
    for (const key of seriesKeys) {
      const arr = snap[key];
      if (Array.isArray(arr) && arr.length > 0) {
        snap[key] = arr.map((pt, idx) => {
          if (idx !== arr.length - 1 || typeof pt !== "object" || !pt) return pt;
          const nextPt: Record<string, unknown> = { ...(pt as Record<string, unknown>) };
          for (const [k, v] of Object.entries(nextPt)) {
            if (typeof v === "number" && k !== "baseline") {
              const delta = Math.round((Math.random() - 0.45) * Math.max(1, v * 0.08));
              nextPt[k] = Math.max(0, Number((v + delta).toFixed(1)));
            }
          }
          return nextPt;
        });
      }
    }
    const updatedWs: WorkspaceRead = {
      ...cur,
      config: {
        ...cur.config,
        dataset_snapshot: snap,
      },
    };
    set({ current: updatedWs });
    broadcastWindowSync({ type: "WORKSPACE_SYNC", workspace: updatedWs });
  },

  loadInitialWorkspace: async () => {
    set({ isLoading: true });
    try {
      const [current, scenariosResp, aiStatus, history, transformations] = await Promise.all([
        api.getCurrentWorkspace(),
        api.listScenarios(),
        api.aiStatus(),
        api.getHistory(),
        api.getTransformations(),
      ]);
      const records =
        (current.config.dataset_snapshot?.records as Array<Record<string, unknown>> | undefined) || [];
      set({
        current,
        scenarios: scenariosResp.scenarios,
        aiStatus,
        history,
        transformations,
        activeNavId: current.config.adaptive_navigation?.[0]?.id ?? null,
        selectedRecord: records[0] ?? null,
        isLoading: false,
      });
      api.getChatMessages(current.id).then((msgs) => set({ chatMessages: msgs })).catch(() => {});
    } catch (err) {
      set({ isLoading: false });
      get().addToast({
        title: "Failed to load workspace",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "error",
      });
    }
  },

  loadHistory: async () => {
    const [history, transformations] = await Promise.all([
      api.getHistory(),
      api.getTransformations(),
    ]);
    set({ history, transformations });
  },

  morphWithRest: async (objective, overrideLayout) => {
    const uiStart = performance.now();
    set({
      isMorphing: true,
      morphProgress: {
        step: 1,
        total_steps: 6,
        stage: "Analysing intent",
        detail: "Classifying objective and extracting domain entities",
      },
    });
    try {
      const ws = await api.morphWorkspace({
        objective,
        device_context: getDeviceDimensions(get().simulatedDevice),
        override_layout: overrideLayout,
        from_workspace_id: get().current?.id,
      });
      get().setWorkspace(ws, uiStart);
      get().addToast({
        title: `Morphed to ${ws.title}`,
        description: `${ws.config.components.filter((c) => !c.hidden).length} prioritized modules rendered.`,
        variant: "success",
      });
    } catch (err) {
      set({ isMorphing: false, morphProgress: null });
      get().addToast({
        title: "Workspace morph failed",
        description: err instanceof Error ? err.message : "Please retry",
        variant: "error",
      });
    }
  },

  restoreWorkspace: async (workspaceId) => {
    const uiStart = performance.now();
    const restored = await api.restoreWorkspace(workspaceId);
    get().setWorkspace(restored, uiStart);
    get().addToast({
      title: "Workspace Restored",
      description: restored.title,
      variant: "info",
    });
  },

  undoWorkspace: async () => {
    const current = get().current;
    if (!current) return;
    const uiStart = performance.now();
    try {
      const restored = await api.undoWorkspace(current.id);
      get().setWorkspace(restored, uiStart);
      get().addToast({
        title: "Reverted to Previous Workspace",
        description: restored.title,
        variant: "info",
      });
    } catch (err) {
      get().addToast({
        title: "Nothing to undo",
        description: err instanceof Error ? err.message : "No previous workspace found",
        variant: "warning",
      });
    }
  },

  customizeLayout: async (payload) => {
    const current = get().current;
    if (!current) return;
    const updated = await api.customizeLayout(current.id, payload);
    set({ current: updated });
    broadcastWindowSync({ type: "WORKSPACE_SYNC", workspace: updated });
    if (payload.layout_mode) {
      get().addToast({
        title: `Layout changed to ${payload.layout_mode.replace("_", " ")}`,
        variant: "info",
      });
    }
  },

  sendComponentFeedback: async (comp, feedbackType, reason) => {
    const current = get().current;
    if (!current) return;

    await api.submitFeedback({
      workspace_id: current.id,
      intent_category: current.intent_category,
      component_id: comp.id,
      component_type: comp.component_type,
      feedback_type: feedbackType,
      reason,
    });

    const allComps = current.config.components;
    const pinnedIds = allComps.filter((c) => c.pinned).map((c) => c.id);
    const hiddenIds = allComps.filter((c) => c.hidden).map((c) => c.id);

    if (feedbackType === "pin" && !pinnedIds.includes(comp.id)) {
      pinnedIds.push(comp.id);
    } else if (feedbackType === "unpin") {
      const idx = pinnedIds.indexOf(comp.id);
      if (idx >= 0) pinnedIds.splice(idx, 1);
    } else if ((feedbackType === "hide" || feedbackType === "reject") && !hiddenIds.includes(comp.id)) {
      hiddenIds.push(comp.id);
    } else if (feedbackType === "unhide") {
      const idx = hiddenIds.indexOf(comp.id);
      if (idx >= 0) hiddenIds.splice(idx, 1);
    }

    const updated = await api.customizeLayout(current.id, {
      pinned_component_ids: pinnedIds,
      hidden_component_ids: hiddenIds,
    });
    set({ current: updated });
    broadcastWindowSync({ type: "WORKSPACE_SYNC", workspace: updated });

    const labelMap: Record<string, string> = {
      pin: `Pinned "${comp.title}" — priority boosted for future runs`,
      unpin: `Unpinned "${comp.title}"`,
      hide: `Hidden "${comp.title}" from workspace`,
      unhide: `Restored "${comp.title}"`,
      reject: `Rejected recommendation "${comp.title}" — future weight lowered`,
      upvote: `Boosted "${comp.title}" relevance`,
    };
    get().addToast({
      title: labelMap[feedbackType] || "Feedback saved",
      variant: "info",
    });
  },

  executeAction: async (actionId, targetItemId) => {
    const current = get().current;
    if (!current) return;
    const res = await api.executeAction(current.id, {
      action_id: actionId,
      target_item_id: targetItemId,
    });
    const records =
      (res.workspace.config.dataset_snapshot?.records as Array<Record<string, unknown>> | undefined) || [];
    const currentSelectedId = get().selectedRecord?.id;
    const refreshedSelected =
      records.find((r) => r.id === currentSelectedId) ?? records[0] ?? null;

    set({
      current: res.workspace,
      selectedRecord: refreshedSelected,
    });
    broadcastWindowSync({ type: "WORKSPACE_SYNC", workspace: res.workspace });
    get().addToast({
      title: "Action Executed",
      description: res.message,
      variant: "success",
    });
  },
}));
