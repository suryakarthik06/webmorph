import { Badge } from "@/components/ui/badge";
import { statusVariant, type WidgetProps } from "./filterUtils";
import { cn } from "@/utils/cn";

interface TimelineItem {
  id: string;
  time: string;
  title: string;
  detail: string;
  severity: string;
}

export function TimelineWidget({ component, dataset }: WidgetProps) {
  const field = String(component.props.dataset_field || "timeline");
  const events = (dataset[field] as TimelineItem[] | undefined) || [];

  return (
    <ol className="relative space-y-4 border-l border-border pl-4">
      {events.map((evt) => (
        <li key={evt.id} className="relative">
          <span
            aria-hidden="true"
            className={cn(
              "absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-card",
              evt.severity === "critical"
                ? "bg-red-500"
                : evt.severity === "warning"
                ? "bg-amber-500"
                : "bg-primary"
            )}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs font-medium text-muted-foreground">{evt.time}</span>
            <Badge variant={statusVariant(evt.severity)}>{evt.severity}</Badge>
          </div>
          <p className="mt-1 text-sm font-medium">{evt.title}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{evt.detail}</p>
        </li>
      ))}
    </ol>
  );
}
