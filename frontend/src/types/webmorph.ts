export type IntentCategory =
  | "financial_investigation"
  | "sales_analysis"
  | "project_management"
  | "incident_monitoring"
  | "executive_overview";

export type PriorityLevel = "low" | "medium" | "high" | "critical";
export type DeviceType = "desktop" | "tablet" | "mobile";
export type ThemeMode = "system" | "light" | "dark";
export type DensityMode = "compact" | "comfortable" | "spacious";
export type GeminiModelTier =
  | "gemini-4-hydrogen"
  | "gemini-3.5-flash-lite"
  | "gemini-4-neon"
  | "gemini-4-argon";
export type LayoutMode =
  | "executive_grid"
  | "split_focus"
  | "triage_command"
  | "compact_stream"
  | "accessible_linear";

export type ComponentType =
  | "kpi_grid"
  | "line_chart"
  | "bar_chart"
  | "pie_chart"
  | "data_table"
  | "search_panel"
  | "filter_bar"
  | "timeline"
  | "transaction_list"
  | "comparison_panel"
  | "analytics_widget"
  | "detail_panel"
  | "action_panel"
  | "notification_banner"
  | "insight_card";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  expires_at: string;
  user: UserProfile;
}

export interface UserPreferences {
  id: string;
  user_id: string;
  theme: ThemeMode;
  density: DensityMode;
  default_layout: "adaptive" | LayoutMode;
  high_contrast: boolean;
  reduced_motion: boolean;
  large_text: boolean;
  screen_reader_optimized: boolean;
  keyboard_first: boolean;
  preferred_components: string[];
  hidden_components: string[];
  ai_provider_preference: "auto" | "deterministic" | "openai" | "anthropic" | "gemini" | "ollama";
  preferred_gemini_model?: GeminiModelTier;
  updated_at: string;
}

export interface ScoreBreakdown {
  intent_relevance: number;
  task_importance: number;
  user_preference_boost: number;
  urgency_alignment: number;
  screen_fit: number;
  accessibility_fit: number;
  feedback_delta: number;
  total_score: number;
  rationale: string;
}

export interface ComponentConfig {
  id: string;
  component_type: ComponentType;
  title: string;
  subtitle: string;
  zone: "hero" | "primary" | "secondary" | "sidebar";
  order: number;
  col_span: number;
  priority_score: number;
  score_breakdown: ScoreBreakdown;
  pinned: boolean;
  hidden: boolean;
  nav_section_id: string;
  props: Record<string, unknown>;
}

export interface AdaptiveNavItem {
  id: string;
  label: string;
  description: string;
  step_order: number;
  target_component_id: string;
  badge?: string | null;
  urgency: PriorityLevel;
}

export interface IntentAnalysisResult {
  raw_prompt: string;
  intent_category: IntentCategory;
  workspace_title: string;
  entities: {
    metrics: string[];
    dimensions: string[];
    filters: Record<string, unknown>;
    targets: string[];
    focus_keywords: string[];
  };
  time_range: string | null;
  constraints: string[];
  priority: PriorityLevel;
  required_components: string[];
  expected_workflow: string[];
  confidence: number;
  ai_mode: "llm" | "deterministic_fallback";
  provider_name: string;
  reasoning: string;
  latency_ms: number;
}

export interface ContextInterpretation {
  device_type: DeviceType;
  screen_width: number;
  screen_height: number;
  grid_columns: number;
  recommended_density: DensityMode;
  recommended_layout: LayoutMode;
  max_visible_components: number;
  urgency_level: PriorityLevel;
  chart_mode: "full" | "simplified" | "tabular_first";
  accessibility_flags: Record<string, boolean>;
  recent_categories: string[];
  context_notes: string[];
}

export interface TransformationExplanation {
  summary: string;
  intent_reasoning: string;
  context_adjustments: string[];
  navigation_rationale: string;
  components_added: string[];
  components_removed: string[];
  components_reordered: string[];
  layout_changed: boolean;
  previous_layout: string | null;
  new_layout: string;
}

export interface WorkspaceConfig {
  workspace_title: string;
  objective: string;
  intent_category: IntentCategory;
  layout_mode: LayoutMode;
  density: DensityMode;
  urgency: PriorityLevel;
  ai_mode: "llm" | "deterministic_fallback";
  provider_name: string;
  intent_analysis: IntentAnalysisResult;
  context_applied: ContextInterpretation;
  adaptive_navigation: AdaptiveNavItem[];
  components: ComponentConfig[];
  dataset_key: string;
  dataset_snapshot: Record<string, unknown>;
  explanation: TransformationExplanation;
  stage_timings_ms: Record<string, number>;
}

export interface WorkspaceRead {
  id: string;
  user_id: string;
  title: string;
  objective: string;
  intent_category: IntentCategory;
  layout_mode: LayoutMode;
  is_active: boolean;
  is_restored: boolean;
  parent_workspace_id: string | null;
  created_at: string;
  updated_at: string;
  version: number;
  generation_latency_ms: number;
  config: WorkspaceConfig;
}

export interface WorkspaceSummary {
  id: string;
  title: string;
  objective: string;
  intent_category: IntentCategory;
  layout_mode: LayoutMode;
  is_active: boolean;
  is_restored: boolean;
  component_count: number;
  ai_mode: "llm" | "deterministic_fallback";
  generation_latency_ms: number;
  created_at: string;
}

export interface TransformationHistoryItem {
  id: string;
  from_workspace_id: string | null;
  to_workspace_id: string;
  intent_summary: string;
  from_category: string | null;
  to_category: string;
  changes_summary: Record<string, unknown>;
  total_latency_ms: number;
  ui_transform_ms: number | null;
  created_at: string;
}

export interface ScenarioPreset {
  id: IntentCategory;
  label: string;
  prompt: string;
  description: string;
  urgency: PriorityLevel;
}

export interface AIStatusInfo {
  configured_provider: string;
  active_mode: "llm" | "deterministic_fallback";
  model: string;
  has_api_key: boolean;
  status_message: string;
  supported_providers: string[];
  available_gemini_models?: string[];
}

export interface ComponentWeightItem {
  intent_category: string;
  component_type: string;
  net_weight_delta: number;
  feedback_count: number;
}

export interface EvaluationMetrics {
  total_intents_processed: number;
  total_transformations: number;
  avg_intent_latency_ms: number;
  avg_generation_latency_ms: number;
  avg_total_backend_ms: number;
  avg_ui_transform_ms: number;
  avg_component_relevance_score: number;
  user_correction_frequency: number;
  successful_task_completion_rate: number;
  category_distribution: Record<string, number>;
  ai_mode_breakdown: Record<string, number>;
}

export interface BenchmarkResult {
  dataset_size: number;
  classification_accuracy: number;
  priority_accuracy: number;
  avg_component_recall: number;
  avg_latency_ms: number;
  p95_latency_ms: number;
  ai_mode: string;
  cases: Array<{
    prompt: string;
    expected_category: string;
    predicted_category: string;
    expected_priority: string;
    predicted_priority: string;
    matched_category: boolean;
    component_relevance_recall: number;
    latency_ms: number;
  }>;
}

export interface MorphProgressEvent {
  step: number;
  total_steps: number;
  stage: string;
  detail: string;
}

export interface ChatUICommand {
  action: "morph" | "layout" | "filter" | "execute_action";
  label: string;
  objective?: string | null;
  layout_mode?: LayoutMode | null;
  filter_query?: string | null;
  filter_key?: string | null;
  filter_value?: string | null;
  action_id?: string | null;
}

export interface ChatMessage {
  id: string;
  workspace_id: string;
  role: "user" | "assistant";
  content: string;
  model_name: string;
  ai_mode: "llm" | "deterministic_fallback";
  ui_commands: ChatUICommand[];
  latency_ms: number;
  created_at: string;
}

export interface ChatSendResponse {
  user_message: ChatMessage;
  assistant_message: ChatMessage;
  ui_commands: ChatUICommand[];
  workspace?: WorkspaceRead | null;
}

export interface ChatTTSResponse {
  mode: "gemini_tts" | "browser_fallback";
  mime_type?: string | null;
  audio_base64?: string | null;
  text: string;
}

export interface DrillFilter {
  key: string;
  value: string;
  label: string;
}
