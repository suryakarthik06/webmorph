import { useEffect, useState } from "react";
import { Cpu, Palette, Accessibility, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { api } from "@/services/api";
import { useAuthStore } from "@/store/useAuthStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import type {
  AIStatusInfo,
  DensityMode,
  GeminiModelTier,
  LayoutMode,
  ThemeMode,
  UserPreferences,
} from "@/types/webmorph";

export function SettingsPage() {
  const preferences = useAuthStore((s) => s.preferences);
  const updatePreferences = useAuthStore((s) => s.updatePreferences);
  const addToast = useWorkspaceStore((s) => s.addToast);

  const [aiStatus, setAiStatus] = useState<AIStatusInfo | null>(null);
  const [saving, setSaving] = useState(false);

  const [theme, setTheme] = useState<ThemeMode>(preferences?.theme ?? "dark");
  const [density, setDensity] = useState<DensityMode>(preferences?.density ?? "comfortable");
  const [defaultLayout, setDefaultLayout] = useState<"adaptive" | LayoutMode>(
    preferences?.default_layout ?? "adaptive"
  );
  const [highContrast, setHighContrast] = useState(preferences?.high_contrast ?? false);
  const [reducedMotion, setReducedMotion] = useState(preferences?.reduced_motion ?? false);
  const [largeText, setLargeText] = useState(preferences?.large_text ?? false);
  const [screenReaderOptimized, setScreenReaderOptimized] = useState(
    preferences?.screen_reader_optimized ?? false
  );
  const [keyboardFirst, setKeyboardFirst] = useState(preferences?.keyboard_first ?? false);
  const [aiProvider, setAiProvider] = useState<UserPreferences["ai_provider_preference"]>(
    preferences?.ai_provider_preference ?? "auto"
  );
  const [geminiModel, setGeminiModel] = useState<GeminiModelTier>(
    preferences?.preferred_gemini_model ?? "gemini-4-hydrogen"
  );

  useEffect(() => {
    api.aiStatus().then(setAiStatus).catch(() => {});
  }, []);

  useEffect(() => {
    if (!preferences) return;
    setTheme(preferences.theme);
    setDensity(preferences.density);
    setDefaultLayout(preferences.default_layout);
    setHighContrast(preferences.high_contrast);
    setReducedMotion(preferences.reduced_motion);
    setLargeText(preferences.large_text);
    setScreenReaderOptimized(preferences.screen_reader_optimized);
    setKeyboardFirst(preferences.keyboard_first);
    setAiProvider(preferences.ai_provider_preference);
    setGeminiModel(preferences.preferred_gemini_model ?? "gemini-4-hydrogen");
  }, [preferences]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updatePreferences({
        theme,
        density,
        default_layout: defaultLayout,
        high_contrast: highContrast,
        reduced_motion: reducedMotion,
        large_text: largeText,
        screen_reader_optimized: screenReaderOptimized,
        keyboard_first: keyboardFirst,
        ai_provider_preference: aiProvider,
        preferred_gemini_model: geminiModel,
      });
      addToast({
        title: "Preferences Saved",
        description: "Context Awareness Engine will apply these settings on every morph.",
        variant: "success",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings & Context Preferences</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure glassmorphism theme, default layout density, accessibility constraints, and
            inspect AI engine status.
          </p>
        </div>
        <Button onClick={handleSave} disabled={saving}>
          <Save className="h-4 w-4" aria-hidden="true" />
          {saving ? "Saving..." : "Save Preferences"}
        </Button>
      </div>

      <Card className="wm-glass-elevated">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Palette className="h-4 w-4 text-[#A31AFF] dark:text-[#E082FF]" aria-hidden="true" />
            Theme & Workspace Defaults
          </CardTitle>
          <CardDescription>
            Preferences are stored per account and consulted by Engine 2 (Context Awareness).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label htmlFor="pref-theme" className="text-xs font-medium">
              Color Scheme
            </label>
            <select
              id="pref-theme"
              value={theme}
              onChange={(e) => setTheme(e.target.value as ThemeMode)}
              className="wm-glossy-pill h-9 w-full rounded-xl px-3 text-sm text-foreground"
            >
              <option value="dark" className="bg-[#1A002B] text-[#FCEEFF]">Dark (Purple Chrome)</option>
              <option value="light" className="bg-[#1A002B] text-[#FCEEFF]">Light (Iridescent Pearl)</option>
              <option value="system" className="bg-[#1A002B] text-[#FCEEFF]">System Default</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pref-density" className="text-xs font-medium">
              Information Density
            </label>
            <select
              id="pref-density"
              value={density}
              onChange={(e) => setDensity(e.target.value as DensityMode)}
              className="wm-glossy-pill h-9 w-full rounded-xl px-3 text-sm text-foreground"
            >
              <option value="compact" className="bg-[#1A002B] text-[#FCEEFF]">Compact (High Density)</option>
              <option value="comfortable" className="bg-[#1A002B] text-[#FCEEFF]">Comfortable (Balanced)</option>
              <option value="spacious" className="bg-[#1A002B] text-[#FCEEFF]">Spacious (Relaxed)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pref-layout" className="text-xs font-medium">
              Default Layout Strategy
            </label>
            <select
              id="pref-layout"
              value={defaultLayout}
              onChange={(e) => setDefaultLayout(e.target.value as "adaptive" | LayoutMode)}
              className="wm-glossy-pill h-9 w-full rounded-xl px-3 text-sm text-foreground"
            >
              <option value="adaptive" className="bg-[#1A002B] text-[#FCEEFF]">Auto-Adaptive (Intent-Driven)</option>
              <option value="executive_grid" className="bg-[#1A002B] text-[#FCEEFF]">Executive Grid</option>
              <option value="split_focus" className="bg-[#1A002B] text-[#FCEEFF]">Split Focus</option>
              <option value="triage_command" className="bg-[#1A002B] text-[#FCEEFF]">Triage Command</option>
              <option value="accessible_linear" className="bg-[#1A002B] text-[#FCEEFF]">Accessible Linear</option>
            </select>
          </div>
        </CardContent>
      </Card>

      <Card className="wm-glass-elevated">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Accessibility className="h-4 w-4 text-[#A31AFF] dark:text-[#E082FF]" aria-hidden="true" />
            Accessibility-Aware Adaptation
          </CardTitle>
          <CardDescription>
            Enabling screen-reader or keyboard-first mode restructures workspaces into linear single
            columns and boosts tabular widgets ahead of complex charts.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-[var(--wm-glass-border)]">
          {[
            {
              id: "a11y-contrast",
              label: "High Contrast Borders & Text",
              desc: "Sharpens surface borders and foreground contrast ratios across light and dark modes.",
              checked: highContrast,
              onChange: setHighContrast,
            },
            {
              id: "a11y-motion",
              label: "Reduced Motion",
              desc: "Disables layout transitions and hanging lamp animations during workspace morphs.",
              checked: reducedMotion,
              onChange: setReducedMotion,
            },
            {
              id: "a11y-large-text",
              label: "Large Typography & Spacious Rhythm",
              desc: "Scales base font sizing up and forces spacious padding across cards.",
              checked: largeText,
              onChange: setLargeText,
            },
            {
              id: "a11y-sr",
              label: "Screen-Reader Optimized Hierarchy",
              desc: "Switches to linear flow and promotes semantic data tables and insight summaries.",
              checked: screenReaderOptimized,
              onChange: setScreenReaderOptimized,
            },
            {
              id: "a11y-kb",
              label: "Keyboard-First Navigation",
              desc: "Maintains predictable linear DOM order without multi-column visual splits.",
              checked: keyboardFirst,
              onChange: setKeyboardFirst,
            },
          ].map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
              <div>
                <label htmlFor={item.id} className="text-sm font-medium">
                  {item.label}
                </label>
                <p className="text-xs text-muted-foreground">{item.desc}</p>
              </div>
              <Switch id={item.id} checked={item.checked} onCheckedChange={item.onChange} />
            </div>
          ))}
        </CardContent>
      </Card>

      {aiStatus && (
        <Card className="wm-glass-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Cpu className="h-4 w-4 text-[#A31AFF] dark:text-[#E082FF]" aria-hidden="true" />
              AI Provider &amp; Gemini Co-Pilot Tier
            </CardTitle>
            <CardDescription>
              API keys remain strictly server-side in backend environment variables; choose your
              preferred provider and Gemini speed/reasoning tier below.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="pref-ai-provider" className="text-xs font-medium">
                  Preferred AI Provider
                </label>
                <select
                  id="pref-ai-provider"
                  value={aiProvider}
                  onChange={(e) =>
                    setAiProvider(e.target.value as UserPreferences["ai_provider_preference"])
                  }
                  className="wm-glossy-pill h-9 w-full rounded-xl px-3 text-sm text-foreground"
                >
                  <option value="auto" className="bg-[#1A002B] text-[#FCEEFF]">Auto (Gemini if key set, else Deterministic)</option>
                  <option value="gemini" className="bg-[#1A002B] text-[#FCEEFF]">Google Gemini (google-genai)</option>
                  <option value="deterministic" className="bg-[#1A002B] text-[#FCEEFF]">Deterministic Rule Engine</option>
                  <option value="openai" className="bg-[#1A002B] text-[#FCEEFF]">OpenAI</option>
                  <option value="anthropic" className="bg-[#1A002B] text-[#FCEEFF]">Anthropic Claude</option>
                  <option value="ollama" className="bg-[#1A002B] text-[#FCEEFF]">Ollama Local</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="pref-gemini-model" className="text-xs font-medium">
                  Gemini Model Tier
                </label>
                <select
                  id="pref-gemini-model"
                  value={geminiModel}
                  onChange={(e) => setGeminiModel(e.target.value as GeminiModelTier)}
                  className="wm-glossy-pill h-9 w-full rounded-xl px-3 text-sm text-foreground"
                >
                  <option value="gemini-4-hydrogen" className="bg-[#1A002B] text-[#FCEEFF]">gemini-4-hydrogen (Balanced Default)</option>
                  <option value="gemini-3.5-flash-lite" className="bg-[#1A002B] text-[#FCEEFF]">gemini-3.5-flash-lite (Ultra-Fast)</option>
                  <option value="gemini-4-neon" className="bg-[#1A002B] text-[#FCEEFF]">gemini-4-neon (Frontier Intelligence)</option>
                  <option value="gemini-4-argon" className="bg-[#1A002B] text-[#FCEEFF]">gemini-4-argon (Efficient Reasoning)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={aiStatus.active_mode === "llm" ? "positive" : "default"}>
                Active Mode: {aiStatus.active_mode.replace(/_/g, " ")}
              </Badge>
              <Badge variant="outline">Server Provider: {aiStatus.configured_provider}</Badge>
              <Badge variant="secondary">Default Model: {aiStatus.model}</Badge>
            </div>
            <p className="text-muted-foreground">{aiStatus.status_message}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
