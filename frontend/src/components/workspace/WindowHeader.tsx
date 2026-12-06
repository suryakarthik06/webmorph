import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { openPopoutWindow, type WindowKey } from "@/utils/windowSync";

interface WindowHeaderProps {
  windowKey: WindowKey;
  title: string;
  subtitle?: string;
  badgeText?: string;
  badgeVariant?: "default" | "secondary" | "positive" | "warning" | "critical";
  isPopout?: boolean;
  actions?: ReactNode;
}

export function WindowHeader({
  windowKey,
  title,
  subtitle,
  badgeText,
  badgeVariant = "default",
  isPopout = false,
  actions,
}: WindowHeaderProps) {
  const addToast = useWorkspaceStore((s) => s.addToast);

  const handlePopout = () => {
    const win = openPopoutWindow(windowKey);
    if (!win) {
      addToast({
        title: "Pop-up blocked",
        description: "Allow pop-ups for this localhost origin to open standalone windows.",
        variant: "warning",
      });
    } else {
      win.focus();
    }
  };

  return (
    <div className="wm-glass-base flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
          {badgeText && (
            <Badge variant={badgeVariant} className="capitalize">
              {badgeText}
            </Badge>
          )}
        </div>
        {subtitle && <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {actions}
        {!isPopout && (
          <Button
            size="sm"
            variant="outline"
            onClick={handlePopout}
            aria-label={`Pop out ${title} into separate window`}
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Pop Out
          </Button>
        )}
      </div>
    </div>
  );
}
