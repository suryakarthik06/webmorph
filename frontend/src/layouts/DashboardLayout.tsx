import { useState } from "react";
import { Outlet, Link, useNavigate } from "react-router-dom";
import {
  Bot,
  Command,
  Cpu,
  Laptop,
  LogOut,
  Menu,
  RotateCcw,
  Smartphone,
  Tablet,
  X,
} from "lucide-react";
import { CommandPalette } from "@/components/shared/CommandPalette";
import { UploadDatasetModal } from "@/components/workspace/UploadDatasetModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AdaptiveSidebar } from "@/navigation/AdaptiveSidebar";
import { useAuthStore } from "@/store/useAuthStore";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import type { DeviceType } from "@/types/webmorph";
import { cn } from "@/utils/cn";

export function DashboardLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const preferences = useAuthStore((s) => s.preferences);
  const logout = useAuthStore((s) => s.logout);

  const current = useWorkspaceStore((s) => s.current);
  const aiStatus = useWorkspaceStore((s) => s.aiStatus);
  const chatMessages = useWorkspaceStore((s) => s.chatMessages);
  const simulatedDevice = useWorkspaceStore((s) => s.simulatedDevice);
  const setSimulatedDevice = useWorkspaceStore((s) => s.setSimulatedDevice);
  const undoWorkspace = useWorkspaceStore((s) => s.undoWorkspace);
  const morphWithRest = useWorkspaceStore((s) => s.morphWithRest);
  const setCommandPaletteOpen = useWorkspaceStore((s) => s.setCommandPaletteOpen);

  const handleDeviceSwitch = async (device: DeviceType) => {
    setSimulatedDevice(device);
    if (current) {
      await morphWithRest(current.objective);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div
      className="wm-studio-bg flex min-h-dvh flex-col text-foreground"
      data-density={current?.config.density || preferences?.density || "comfortable"}
    >
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-50 rounded-full bg-[#A31AFF] px-4 py-2 text-xs font-semibold text-white shadow"
      >
        Skip to main workspace
      </a>

      {/* Floating Glossy Header Bar */}
      <header className="wm-glass-elevated sticky top-3 z-30 mx-4 mt-3 flex h-16 items-center justify-between gap-4 rounded-full px-5 pr-20 sm:pr-24">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation sidebar"
            className="rounded-full p-2 text-muted-foreground hover:bg-[#A31AFF]/20 hover:text-foreground lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link to="/" className="flex items-center gap-2.5 font-bold tracking-tight">
            <span
              className="h-8 w-8 rounded-full border-2 border-[#DCE0E3] shadow-[0_0_16px_rgba(184,41,255,0.65)]"
              style={{
                background:
                  "radial-gradient(circle at 30% 25%, #FCEEFF, #E082FF 22%, #A31AFF 50%, #1A002B 75%, #8A2BE2 100%)",
              }}
              aria-hidden="true"
            />
            <span>WebMorph</span>
          </Link>

          {current && (
            <div className="hidden items-center gap-2.5 md:flex">
              <span className="text-muted-foreground/50">/</span>
              <span className="max-w-xs truncate text-xs font-medium text-muted-foreground">
                {current.title}
              </span>
              <Badge variant="secondary" className="text-[11px] capitalize">
                {current.layout_mode.replace(/_/g, " ")}
              </Badge>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <div
            role="group"
            aria-label="Simulated device viewport"
            className="wm-glossy-pill hidden items-center gap-1 rounded-full p-1 sm:flex"
          >
            {(
              [
                { id: "desktop", icon: Laptop, label: "Desktop viewport" },
                { id: "tablet", icon: Tablet, label: "Tablet viewport" },
                { id: "mobile", icon: Smartphone, label: "Mobile viewport" },
              ] as const
            ).map((d) => {
              const Icon = d.icon;
              const active = simulatedDevice === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleDeviceSwitch(d.id)}
                  aria-label={d.label}
                  aria-pressed={active}
                  className={cn(
                    "rounded-full p-1.5 transition-all",
                    active
                      ? "wm-glossy-tab-active"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          {aiStatus && (
            <Badge
              variant={aiStatus.active_mode === "llm" ? "positive" : "default"}
              className="hidden xl:inline-flex"
            >
              <Cpu className="h-3 w-3" aria-hidden="true" />
              {aiStatus.active_mode === "llm"
                ? `${aiStatus.configured_provider}`
                : "Deterministic Engine"}
            </Badge>
          )}

          <button
            type="button"
            onClick={() => navigate("/copilot")}
            aria-label="Open Gemini AI Co-Pilot window"
            className="wm-glossy-pill hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold hover:text-foreground md:inline-flex"
          >
            <Bot className="h-3.5 w-3.5 text-[#E082FF]" aria-hidden="true" />
            <span>Gemini AI</span>
            {chatMessages.length > 0 && (
              <Badge variant="default" className="px-1.5 py-0 text-[10px]">
                {chatMessages.length}
              </Badge>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="Open quick command palette"
            className="wm-glossy-pill hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground md:inline-flex"
          >
            <Command className="h-3 w-3 text-[#E082FF]" aria-hidden="true" />
            <span>Cmd+K</span>
          </button>

          <Button
            size="sm"
            variant="outline"
            onClick={undoWorkspace}
            disabled={!current}
            aria-label="Undo last workspace transformation"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Undo</span>
          </Button>

          {user && (
            <div className="flex items-center gap-2.5 border-l border-[var(--wm-glass-border)] pl-3">
              <div className="hidden text-right md:block">
                <p className="text-xs font-semibold leading-none">{user.full_name}</p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">{user.role}</p>
              </div>
              <Button size="sm" variant="ghost" onClick={handleLogout} aria-label="Sign out">
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </div>
          )}
        </div>
      </header>

      <div className="flex flex-1 gap-5 px-4 pb-6 pt-4">
        <div className="hidden lg:block">
          <div className="sticky top-24 h-[calc(100dvh-7rem)]">
            <AdaptiveSidebar />
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="fixed inset-0 top-20 z-40 flex p-3 lg:hidden">
            <div className="h-full">
              <AdaptiveSidebar onNavigate={() => setMobileMenuOpen(false)} />
            </div>
            <button
              type="button"
              aria-label="Close menu"
              className="flex-1 bg-black/60 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
            />
          </div>
        )}

        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 py-1">
          <Outlet />
        </main>
      </div>

      <CommandPalette />
      <UploadDatasetModal />
    </div>
  );
}
