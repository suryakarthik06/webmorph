import { Check, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import type { WidgetProps } from "./filterUtils";

interface ActionDef {
  id: string;
  label: string;
  description: string;
  variant: "primary" | "warning" | "secondary";
  impact: string;
  executed: boolean;
}

export function ActionPanelWidget({ component, dataset }: WidgetProps) {
  const field = String(component.props.dataset_field || "actions");
  const actions = (dataset[field] as ActionDef[] | undefined) || [];
  const executeAction = useWorkspaceStore((s) => s.executeAction);

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      {actions.map((act) => (
        <div
          key={act.id}
          className="wm-glass-elevated flex flex-col justify-between gap-3 rounded-xl p-3.5"
        >
          <div className="space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-semibold leading-snug">{act.label}</p>
              <Badge variant={act.executed ? "positive" : "secondary"}>{act.impact}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">{act.description}</p>
          </div>
          <Button
            size="sm"
            variant={
              act.executed
                ? "outline"
                : act.variant === "primary"
                ? "default"
                : act.variant === "warning"
                ? "destructive"
                : "secondary"
            }
            disabled={act.executed}
            onClick={() => executeAction(act.id)}
            className="w-full"
          >
            {act.executed ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Executed
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Execute Action
              </>
            )}
          </Button>
        </div>
      ))}
    </div>
  );
}
