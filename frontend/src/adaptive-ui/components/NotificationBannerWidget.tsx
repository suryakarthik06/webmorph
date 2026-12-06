import { AlertOctagon, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import type { WidgetProps } from "./filterUtils";
import { cn } from "@/utils/cn";

export function NotificationBannerWidget({ component }: WidgetProps) {
  const severity = String(component.props.severity || "warning");
  const headline = String(component.props.headline || component.title);
  const message = String(component.props.message || component.subtitle);
  const actionLabel = component.props.action_label ? String(component.props.action_label) : null;
  const actionId = component.props.action_id ? String(component.props.action_id) : null;

  const executeAction = useWorkspaceStore((s) => s.executeAction);
  const isCritical = severity === "critical";
  const Icon = isCritical ? AlertOctagon : AlertTriangle;

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col justify-between gap-3 rounded-lg border p-3.5 sm:flex-row sm:items-center",
        isCritical
          ? "border-red-500/45 bg-red-500/10 text-red-950 dark:text-red-100"
          : "border-amber-500/45 bg-amber-500/10 text-amber-950 dark:text-amber-100"
      )}
    >
      <div className="flex items-start gap-3">
        <Icon
          aria-hidden="true"
          className={cn("mt-0.5 h-5 w-5 shrink-0", isCritical ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400")}
        />
        <div>
          <p className="text-sm font-semibold">{headline}</p>
          <p className="mt-0.5 text-xs opacity-90">{message}</p>
        </div>
      </div>
      {actionLabel && actionId && (
        <Button
          size="sm"
          variant={isCritical ? "destructive" : "default"}
          onClick={() => executeAction(actionId)}
          className="shrink-0"
        >
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
