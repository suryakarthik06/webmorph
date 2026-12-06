import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { statusVariant, type WidgetProps } from "./filterUtils";

interface InsightItem {
  id: string;
  title: string;
  summary: string;
  confidence: string;
  impact: string;
  severity: string;
}

export function InsightCardWidget({ component, dataset }: WidgetProps) {
  const field = String(component.props.dataset_field || "insights");
  const insights = (dataset[field] as InsightItem[] | undefined) || [];

  return (
    <div className="space-y-2.5">
      {insights.map((ins) => (
        <article
          key={ins.id}
          className="wm-glass-elevated rounded-xl p-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <Sparkles className="h-3.5 w-3.5 text-[#A31AFF] dark:text-[#E082FF]" aria-hidden="true" />
              {ins.title}
            </h4>
            <div className="flex items-center gap-1.5">
              <Badge variant={statusVariant(ins.severity)}>{ins.impact}</Badge>
              <Badge variant="outline">{ins.confidence}</Badge>
            </div>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{ins.summary}</p>
        </article>
      ))}
    </div>
  );
}
