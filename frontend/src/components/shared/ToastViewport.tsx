import { CheckCircle2, Info, AlertTriangle, X, XCircle } from "lucide-react";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { cn } from "@/utils/cn";

export function ToastViewport() {
  const toasts = useWorkspaceStore((s) => s.toasts);
  const dismissToast = useWorkspaceStore((s) => s.dismissToast);
  const announcement = useWorkspaceStore((s) => s.announcement);

  return (
    <>
      <div aria-live="polite" aria-atomic="true" className="visually-hidden">
        {announcement}
      </div>
      <div
        role="region"
        aria-label="Notifications"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2"
      >
        {toasts.map((t) => {
          const Icon =
            t.variant === "success"
              ? CheckCircle2
              : t.variant === "warning"
              ? AlertTriangle
              : t.variant === "error"
              ? XCircle
              : Info;
          return (
            <div
              key={t.id}
              role="status"
              className={cn(
                "wm-glass-modal pointer-events-auto flex items-start gap-3 rounded-2xl p-3.5 text-card-foreground",
                t.variant === "error" && "border-rose-500/50",
                t.variant === "success" && "border-emerald-500/50",
                t.variant === "warning" && "border-amber-500/50",
                t.variant === "info" && "border-[#B829FF]/55"
              )}
            >
              <Icon
                className={cn(
                  "mt-0.5 h-4 w-4 shrink-0",
                  t.variant === "success" && "text-emerald-400",
                  t.variant === "error" && "text-rose-400",
                  t.variant === "warning" && "text-amber-400",
                  t.variant === "info" && "text-[#A31AFF] dark:text-[#E082FF]"
                )}
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold">{t.title}</p>
                {t.description && (
                  <p className="mt-0.5 text-xs text-muted-foreground">{t.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
                className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}
