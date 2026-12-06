import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Bot,
  Command,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  History,
  Laptop,
  LayoutGrid,
  ListChecks,
  Moon,
  Search,
  Settings,
  Smartphone,
  Sparkles,
  Table2,
  Tablet,
  Upload,
} from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import type { DeviceType, LayoutMode } from "@/types/webmorph";
import { cn } from "@/utils/cn";
import { exportWorkspaceBriefMarkdown, exportWorkspaceRecordsCsv } from "@/utils/exportBrief";
import { openPopoutWindow } from "@/utils/windowSync";

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  hint: string;
  icon: typeof Sparkles;
  run: () => void | Promise<void>;
}

export function CommandPalette() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);

  const open = useWorkspaceStore((s) => s.commandPaletteOpen);
  const setOpen = useWorkspaceStore((s) => s.setCommandPaletteOpen);
  const current = useWorkspaceStore((s) => s.current);
  const scenarios = useWorkspaceStore((s) => s.scenarios);
  const chatMessages = useWorkspaceStore((s) => s.chatMessages);
  const morphWithRest = useWorkspaceStore((s) => s.morphWithRest);
  const customizeLayout = useWorkspaceStore((s) => s.customizeLayout);
  const setSimulatedDevice = useWorkspaceStore((s) => s.setSimulatedDevice);
  const setUploadModalOpen = useWorkspaceStore((s) => s.setUploadModalOpen);

  const theme = useAuthStore((s) => s.preferences?.theme || "dark");
  const updatePreferences = useAuthStore((s) => s.updatePreferences);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!useWorkspaceStore.getState().commandPaletteOpen);
      } else if (e.key === "Escape" && useWorkspaceStore.getState().commandPaletteOpen) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setOpen]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIdx(0);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const list: PaletteItem[] = [
      {
        id: "open-gemini",
        group: "Window",
        label: "Open Gemini AI Co-Pilot Window",
        hint: "/copilot — Full conversational workspace",
        icon: Bot,
        run: () => navigate("/copilot"),
      },
      {
        id: "popout-gemini",
        group: "Pop-Out",
        label: "Pop Out Gemini AI Co-Pilot Window",
        hint: "Launch AI Co-Pilot in separate browser window",
        icon: ExternalLink,
        run: () => {
          openPopoutWindow("copilot");
        },
      },
      {
        id: "popout-analytics",
        group: "Pop-Out",
        label: "Pop Out Charts & Insights Window",
        hint: "Launch visual telemetry in separate window",
        icon: ExternalLink,
        run: () => {
          openPopoutWindow("analytics");
        },
      },
      {
        id: "popout-records",
        group: "Pop-Out",
        label: "Pop Out Records & CSV Window",
        hint: "Launch tables and inspector in separate window",
        icon: ExternalLink,
        run: () => {
          openPopoutWindow("records");
        },
      },
      {
        id: "upload-csv",
        group: "Data",
        label: "Import Custom CSV / JSON Dataset",
        hint: "Auto-profile schema into adaptive windows",
        icon: Upload,
        run: () => {
          navigate("/records");
          setUploadModalOpen(true);
        },
      },
      {
        id: "export-md",
        group: "Export",
        label: "Download Executive Brief (.md)",
        hint: "KPIs, insights & Gemini Co-Pilot notes",
        icon: FileDown,
        run: () => {
          if (current) exportWorkspaceBriefMarkdown(current, chatMessages);
        },
      },
      {
        id: "export-csv",
        group: "Export",
        label: "Download Active Records (.csv)",
        hint: "Snapshot table rows as spreadsheet CSV",
        icon: FileSpreadsheet,
        run: () => {
          if (current) exportWorkspaceRecordsCsv(current);
        },
      },
      {
        id: "toggle-theme",
        group: "Appearance",
        label: `Switch Theme to ${theme === "light" ? "Dark (Purple Chrome)" : "Light (Iridescent Pearl)"}`,
        hint: "Equivalent to pulling the hanging lamp cord",
        icon: Moon,
        run: () => updatePreferences({ theme: theme === "light" ? "dark" : "light" }),
      },
    ];

    for (const sc of scenarios) {
      list.push({
        id: `scenario-${sc.id}`,
        group: "Morph Scenario",
        label: sc.label,
        hint: sc.prompt,
        icon: Sparkles,
        run: async () => {
          navigate("/workspace");
          await morphWithRest(sc.prompt);
        },
      });
    }

    const layouts: Array<{ id: LayoutMode; label: string }> = [
      { id: "executive_grid", label: "Executive Grid" },
      { id: "split_focus", label: "Split Focus" },
      { id: "triage_command", label: "Triage Command" },
      { id: "compact_stream", label: "Compact Stream" },
      { id: "accessible_linear", label: "Accessible Linear" },
    ];
    for (const l of layouts) {
      list.push({
        id: `layout-${l.id}`,
        group: "Layout Mode",
        label: `Switch Layout: ${l.label}`,
        hint: l.id,
        icon: LayoutGrid,
        run: async () => {
          navigate("/workspace");
          await customizeLayout({ layout_mode: l.id });
        },
      });
    }

    const devices: Array<{ id: DeviceType; label: string; icon: typeof Laptop }> = [
      { id: "desktop", label: "Simulate Desktop (12 cols)", icon: Laptop },
      { id: "tablet", label: "Simulate Tablet (8 cols)", icon: Tablet },
      { id: "mobile", label: "Simulate Mobile (1 col)", icon: Smartphone },
    ];
    for (const d of devices) {
      list.push({
        id: `device-${d.id}`,
        group: "Viewport",
        label: d.label,
        hint: d.id,
        icon: d.icon,
        run: async () => {
          navigate("/workspace");
          setSimulatedDevice(d.id);
          if (current) await morphWithRest(current.objective);
        },
      });
    }

    list.push(
      {
        id: "nav-workspace",
        group: "Window",
        label: "Command & Overview",
        hint: "/workspace",
        icon: Sparkles,
        run: () => navigate("/workspace"),
      },
      {
        id: "nav-analytics",
        group: "Window",
        label: "Charts & Insights",
        hint: "/analytics",
        icon: Activity,
        run: () => navigate("/analytics"),
      },
      {
        id: "nav-records",
        group: "Window",
        label: "Records & CSV Studio",
        hint: "/records",
        icon: Table2,
        run: () => navigate("/records"),
      },
      {
        id: "nav-actions",
        group: "Window",
        label: "Actions & Context",
        hint: "/actions",
        icon: ListChecks,
        run: () => navigate("/actions"),
      },
      {
        id: "nav-history",
        group: "Window",
        label: "Workspace History",
        hint: "/history",
        icon: History,
        run: () => navigate("/history"),
      },
      {
        id: "nav-eval",
        group: "Window",
        label: "Evaluation & Telemetry",
        hint: "/evaluation",
        icon: Activity,
        run: () => navigate("/evaluation"),
      },
      {
        id: "nav-settings",
        group: "Window",
        label: "Preferences & Gemini Model Tier",
        hint: "/settings",
        icon: Settings,
        run: () => navigate("/settings"),
      }
    );

    return list;
  }, [
    chatMessages,
    current,
    customizeLayout,
    morphWithRest,
    navigate,
    scenarios,
    setSimulatedDevice,
    setUploadModalOpen,
    theme,
    updatePreferences,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    const hits = items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q) ||
        i.hint.toLowerCase().includes(q)
    );
    if (hits.length === 0 && q.length >= 3) {
      return [
        {
          id: "custom-morph-now",
          group: "Custom Intent",
          label: `Morph Workspace: "${query.trim()}"`,
          hint: "Run WebMorph 6-engine pipeline on this objective",
          icon: Sparkles,
          run: async () => {
            navigate("/workspace");
            await morphWithRest(query.trim());
          },
        },
      ];
    }
    return hits.slice(0, 14);
  }, [items, morphWithRest, navigate, query]);

  const runItem = async (item: PaletteItem) => {
    setOpen(false);
    await item.run();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#0B0014]/70 px-4 pt-[12dvh] backdrop-blur-md"
          onClick={() => setOpen(false)}
        >
          <motion.div
            role="dialog"
            aria-label="Global Command Palette"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="wm-glass-modal w-full max-w-xl overflow-hidden rounded-3xl"
          >
            <div className="flex items-center gap-3 border-b border-[var(--wm-glass-border)] px-4 py-3.5">
              <Search className="h-4 w-4 text-[#E082FF]" aria-hidden="true" />
              <input
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIdx(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActiveIdx((i) => Math.max(0, i - 1));
                  } else if (e.key === "Enter" && filtered[activeIdx]) {
                    e.preventDefault();
                    runItem(filtered[activeIdx]);
                  }
                }}
                placeholder="Type a command, scenario, layout, or new objective..."
                className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              <kbd className="wm-glossy-pill inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-mono text-muted-foreground">
                <Command className="h-2.5 w-2.5" aria-hidden="true" />K
              </kbd>
            </div>

            <ul className="max-h-80 divide-y divide-[var(--wm-glass-border)]/50 overflow-y-auto p-2">
              {filtered.map((item, idx) => {
                const Icon = item.icon;
                const selected = idx === activeIdx;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => runItem(item)}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-all",
                        selected ? "wm-glossy-tab-active" : "hover:bg-[#A31AFF]/10"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Icon className="h-4 w-4 shrink-0 text-[#E082FF]" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold">{item.label}</p>
                          <p className="truncate text-[11px] text-muted-foreground">{item.hint}</p>
                        </div>
                      </div>
                      <span className="wm-glossy-pill shrink-0 rounded-full px-2 py-0.5 text-[10px] text-muted-foreground">
                        {item.group}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
