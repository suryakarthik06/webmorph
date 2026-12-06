import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { api } from "@/services/api";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import type { WidgetProps } from "./filterUtils";
import { cn } from "@/utils/cn";

export function FilterBarWidget({ component, dataset }: WidgetProps) {
  const field = String(component.props.dataset_field || "filters");
  const filterGroups = (dataset[field] as Record<string, string[]> | undefined) || {};
  const searchable = Boolean(component.props.searchable ?? true);

  const current = useWorkspaceStore((s) => s.current);
  const searchQuery = useWorkspaceStore((s) => s.searchQuery);
  const filterValues = useWorkspaceStore((s) => s.filterValues);
  const setSearchQuery = useWorkspaceStore((s) => s.setSearchQuery);
  const setFilterValue = useWorkspaceStore((s) => s.setFilterValue);

  const handleFilterClick = (groupKey: string, option: string) => {
    setFilterValue(groupKey, option);
    if (current) {
      api
        .logInteraction({
          workspace_id: current.id,
          event_type: "filter_change",
          target_id: groupKey,
          intent_category: current.intent_category,
          payload: { filter_key: groupKey, value: option },
        })
        .catch(() => {});
    }
  };

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-3">
        {Object.entries(filterGroups).map(([groupKey, options]) => (
          <div key={groupKey} className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium capitalize text-muted-foreground">
              {groupKey}:
            </span>
            {options.map((opt) => {
              const active = (filterValues[groupKey] || "All") === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleFilterClick(groupKey, opt)}
                  aria-pressed={active}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
                    active
                      ? "wm-glossy-tab-active"
                      : "wm-glossy-pill text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {searchable && (
        <div className="relative w-full lg:w-72">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground"
          />
          <label htmlFor={`filter-search-${component.id}`} className="visually-hidden">
            Search filtered records
          </label>
          <Input
            id={`filter-search-${component.id}`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter records..."
            className="pl-9 pr-8"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear filter search"
              className="absolute right-2 top-2 rounded p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
