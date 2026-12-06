import { API_BASE_URL } from "@/config/env";
import type {
  AIStatusInfo,
  AuthTokenResponse,
  BenchmarkResult,
  ChatMessage,
  ChatSendResponse,
  ChatTTSResponse,
  ComponentWeightItem,
  DeviceType,
  EvaluationMetrics,
  LayoutMode,
  ScenarioPreset,
  TransformationHistoryItem,
  UserPreferences,
  UserProfile,
  WorkspaceRead,
  WorkspaceSummary,
} from "@/types/webmorph";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function getStoredToken(): string | null {
  try {
    return localStorage.getItem("webmorph-token");
  } catch {
    return null;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body?.detail === "string") {
        detail = body.detail;
      }
    } catch {
      // ignore non-json errors
    }
    throw new ApiError(detail, res.status);
  }

  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string; database_backend: string }>("/health"),
  aiStatus: () => request<AIStatusInfo>("/ai-status"),
  registry: () => request<{ count: number; components: Array<Record<string, unknown>> }>("/registry"),

  register: (payload: { email: string; full_name: string; password: string; role?: string }) =>
    request<AuthTokenResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<AuthTokenResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  logout: () => request<{ message: string }>("/auth/logout", { method: "POST" }),
  me: () => request<UserProfile>("/auth/me"),

  getPreferences: () => request<UserPreferences>("/preferences"),
  updatePreferences: (payload: Partial<UserPreferences>) =>
    request<UserPreferences>("/preferences", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  listScenarios: () => request<{ scenarios: ScenarioPreset[] }>("/workspace/scenarios"),
  getCurrentWorkspace: () => request<WorkspaceRead>("/workspace/current"),

  morphWorkspace: (payload: {
    objective: string;
    device_context: { device_type: DeviceType; screen_width: number; screen_height: number };
    override_layout?: LayoutMode;
    from_workspace_id?: string;
  }) =>
    request<WorkspaceRead>("/workspace/morph", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getHistory: () => request<WorkspaceSummary[]>("/workspace/history"),
  getTransformations: () => request<TransformationHistoryItem[]>("/workspace/transformations"),
  restoreWorkspace: (workspaceId: string) =>
    request<WorkspaceRead>(`/workspace/${workspaceId}/restore`, { method: "POST" }),
  undoWorkspace: (workspaceId: string) =>
    request<WorkspaceRead>(`/workspace/${workspaceId}/undo`, { method: "POST" }),

  customizeLayout: (
    workspaceId: string,
    payload: {
      layout_mode?: LayoutMode;
      pinned_component_ids?: string[];
      hidden_component_ids?: string[];
      component_order?: string[];
    }
  ) =>
    request<WorkspaceRead>(`/workspace/${workspaceId}/layout`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  executeAction: (
    workspaceId: string,
    payload: { action_id: string; target_item_id?: string; params?: Record<string, unknown> }
  ) =>
    request<{ status: string; message: string; workspace: WorkspaceRead }>(
      `/workspace/${workspaceId}/action`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  submitFeedback: (payload: {
    workspace_id?: string;
    intent_category: string;
    component_id: string;
    component_type: string;
    feedback_type: "pin" | "unpin" | "hide" | "unhide" | "reorder" | "reject" | "upvote" | "layout_change";
    reason?: string;
  }) =>
    request("/feedback", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  logInteraction: (payload: {
    workspace_id?: string;
    event_type: string;
    target_id?: string;
    intent_category?: string;
    payload?: Record<string, unknown>;
  }) =>
    request("/feedback/interactions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getLearnedWeights: () => request<ComponentWeightItem[]>("/feedback/weights"),
  getEvaluationMetrics: () => request<EvaluationMetrics>("/evaluation/metrics"),
  runBenchmark: () => request<BenchmarkResult>("/evaluation/benchmark", { method: "POST" }),
  reportTransformTiming: (transformationId: string, uiTransformMs: number) =>
    request("/evaluation/transform-timing", {
      method: "POST",
      body: JSON.stringify({
        transformation_id: transformationId,
        ui_transform_ms: uiTransformMs,
      }),
    }),

  getChatMessages: (workspaceId: string) => request<ChatMessage[]>(`/chat/${workspaceId}`),
  sendChatMessage: (
    workspaceId: string,
    payload: { message: string; model?: string; focused_context?: Record<string, unknown> }
  ) =>
    request<ChatSendResponse>(`/chat/${workspaceId}`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  streamChatMessage: async (
    workspaceId: string,
    payload: { message: string; model?: string; focused_context?: Record<string, unknown> },
    handlers: { onDelta: (text: string) => void; onDone: (resp: ChatSendResponse) => void }
  ): Promise<void> => {
    const token = getStoredToken();
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const res = await fetch(`${API_BASE_URL}/chat/${workspaceId}/stream`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new ApiError(`Stream request failed (${res.status})`, res.status);
    }
    if (!res.body) {
      const fallback = await request<ChatSendResponse>(`/chat/${workspaceId}`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      handlers.onDone(fallback);
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() || "";
      for (const part of parts) {
        const line = part
          .split("\n")
          .find((l) => l.startsWith("data: "));
        if (!line) continue;
        const parsed = JSON.parse(line.slice(6)) as {
          type: "delta" | "done";
          text?: string;
          payload?: ChatSendResponse;
        };
        if (parsed.type === "delta" && parsed.text) {
          handlers.onDelta(parsed.text);
        } else if (parsed.type === "done" && parsed.payload) {
          handlers.onDone(parsed.payload);
        }
      }
    }
  },
  clearChatMessages: (workspaceId: string) =>
    request<{ status: string; deleted_count: number }>(`/chat/${workspaceId}`, {
      method: "DELETE",
    }),
  synthesizeSpeech: (workspaceId: string, text: string) =>
    request<ChatTTSResponse>(`/chat/${workspaceId}/tts`, {
      method: "POST",
      body: JSON.stringify({ text }),
    }),
  fetchDatasetUrl: (
    url: string,
    objective: string,
    deviceContext: { device_type: DeviceType; screen_width: number; screen_height: number }
  ) =>
    request<WorkspaceRead>("/workspace/fetch-url", {
      method: "POST",
      body: JSON.stringify({
        url,
        objective,
        device_context: deviceContext,
      }),
    }),
  uploadDataset: (
    file: File,
    objective: string,
    deviceContext: { device_type: DeviceType; screen_width: number; screen_height: number }
  ) => {
    const form = new FormData();
    form.append("file", file);
    form.append("objective", objective);
    form.append("device_type", deviceContext.device_type);
    form.append("screen_width", String(deviceContext.screen_width));
    form.append("screen_height", String(deviceContext.screen_height));
    return request<WorkspaceRead>("/workspace/upload-dataset", {
      method: "POST",
      body: form,
    });
  },
};
