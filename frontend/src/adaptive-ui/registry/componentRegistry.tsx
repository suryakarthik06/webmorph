import type { ComponentType as ReactComponentType } from "react";
import type { ComponentType } from "@/types/webmorph";
import type { WidgetProps } from "@/adaptive-ui/components/filterUtils";
import { KpiGridWidget } from "@/adaptive-ui/components/KpiGridWidget";
import { BarChartWidget } from "@/adaptive-ui/components/BarChartWidget";
import { LineChartWidget } from "@/adaptive-ui/components/LineChartWidget";
import { PieChartWidget } from "@/adaptive-ui/components/PieChartWidget";
import { DataTableWidget } from "@/adaptive-ui/components/DataTableWidget";
import { FilterBarWidget } from "@/adaptive-ui/components/FilterBarWidget";
import { SearchPanelWidget } from "@/adaptive-ui/components/SearchPanelWidget";
import { TransactionListWidget } from "@/adaptive-ui/components/TransactionListWidget";
import { TimelineWidget } from "@/adaptive-ui/components/TimelineWidget";
import { ComparisonPanelWidget } from "@/adaptive-ui/components/ComparisonPanelWidget";
import { AnalyticsWidget } from "@/adaptive-ui/components/AnalyticsWidget";
import { DetailPanelWidget } from "@/adaptive-ui/components/DetailPanelWidget";
import { ActionPanelWidget } from "@/adaptive-ui/components/ActionPanelWidget";
import { NotificationBannerWidget } from "@/adaptive-ui/components/NotificationBannerWidget";
import { InsightCardWidget } from "@/adaptive-ui/components/InsightCardWidget";

/**
 * Locked-down Frontend Component Registry.
 * Mirrors backend app/ui_generation/registry.py so arbitrary AI component names
 * can never be instantiated or executed.
 */
export const FRONTEND_COMPONENT_REGISTRY: Record<ComponentType, ReactComponentType<WidgetProps>> = {
  kpi_grid: KpiGridWidget,
  bar_chart: BarChartWidget,
  line_chart: LineChartWidget,
  pie_chart: PieChartWidget,
  data_table: DataTableWidget,
  filter_bar: FilterBarWidget,
  search_panel: SearchPanelWidget,
  transaction_list: TransactionListWidget,
  timeline: TimelineWidget,
  comparison_panel: ComparisonPanelWidget,
  analytics_widget: AnalyticsWidget,
  detail_panel: DetailPanelWidget,
  action_panel: ActionPanelWidget,
  notification_banner: NotificationBannerWidget,
  insight_card: InsightCardWidget,
};

export function resolveRegisteredWidget(
  componentType: string
): ReactComponentType<WidgetProps> | null {
  if (Object.prototype.hasOwnProperty.call(FRONTEND_COMPONENT_REGISTRY, componentType)) {
    return FRONTEND_COMPONENT_REGISTRY[componentType as ComponentType];
  }
  return null;
}
