import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import type { WidgetProps } from "./filterUtils";

export function SearchPanelWidget({ component }: WidgetProps) {
  const placeholder = String(component.props.placeholder || "Search workspace records...");
  const quickTags = (component.props.quick_tags as string[] | undefined) || [];
  const searchQuery = useWorkspaceStore((s) => s.searchQuery);
  const setSearchQuery = useWorkspaceStore((s) => s.setSearchQuery);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground"
        />
        <label htmlFor={`search-panel-${component.id}`} className="visually-hidden">
          {component.title}
        </label>
        <Input
          id={`search-panel-${component.id}`}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={placeholder}
          className="pl-9"
        />
      </div>
      {quickTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Quick terms:</span>
          {quickTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSearchQuery(tag)}
              className="rounded-md border border-border bg-secondary/60 px-2 py-0.5 text-xs hover:bg-secondary"
            >
              {tag}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
