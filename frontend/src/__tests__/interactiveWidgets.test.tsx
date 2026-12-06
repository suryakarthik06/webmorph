import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DataTableWidget } from "@/adaptive-ui/components/DataTableWidget";
import { DetailPanelWidget } from "@/adaptive-ui/components/DetailPanelWidget";
import { FilterBarWidget } from "@/adaptive-ui/components/FilterBarWidget";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import type { ComponentConfig } from "@/types/webmorph";

const baseScore = {
  intent_relevance: 35,
  task_importance: 20,
  user_preference_boost: 0,
  urgency_alignment: 8,
  screen_fit: 8,
  accessibility_fit: 0,
  feedback_delta: 0,
  total_score: 71,
  rationale: "test",
};

const filterComp: ComponentConfig = {
  id: "f1",
  component_type: "filter_bar",
  title: "Filters",
  subtitle: "",
  zone: "primary",
  order: 0,
  col_span: 12,
  priority_score: 71,
  score_breakdown: baseScore,
  pinned: false,
  hidden: false,
  nav_section_id: "nav-records",
  props: { dataset_field: "filters", searchable: true },
};

const tableComp: ComponentConfig = {
  id: "t1",
  component_type: "data_table",
  title: "Failed Transactions",
  subtitle: "",
  zone: "primary",
  order: 1,
  col_span: 8,
  priority_score: 71,
  score_breakdown: baseScore,
  pinned: false,
  hidden: false,
  nav_section_id: "nav-records",
  props: {
    dataset_field: "records",
    columns: [
      { key: "id", label: "Txn ID" },
      { key: "merchant", label: "Merchant" },
      { key: "region", label: "Region" },
      { key: "status", label: "Status", format: "badge" },
    ],
  },
};

const detailComp: ComponentConfig = {
  id: "d1",
  component_type: "detail_panel",
  title: "Inspector",
  subtitle: "",
  zone: "sidebar",
  order: 2,
  col_span: 4,
  priority_score: 65,
  score_breakdown: baseScore,
  pinned: false,
  hidden: false,
  nav_section_id: "nav-records",
  props: { dataset_field: "records" },
};

const dataset = {
  filters: { region: ["All", "EMEA", "APAC"] },
  records: [
    { id: "TXN-1", merchant: "NordicCloud", region: "EMEA", status: "failed" },
    { id: "TXN-2", merchant: "KaitoRobotics", region: "APAC", status: "failed" },
  ],
};

describe("Interactive Filter, Table, and Detail Inspector", () => {
  beforeEach(() => {
    useWorkspaceStore.setState({
      searchQuery: "",
      filterValues: {},
      selectedRecord: null,
    });
  });

  it("filters data table rows and updates detail panel when a row is clicked", () => {
    render(
      <div>
        <FilterBarWidget component={filterComp} dataset={dataset} />
        <DataTableWidget component={tableComp} dataset={dataset} />
        <DetailPanelWidget component={detailComp} dataset={dataset} />
      </div>
    );

    expect(screen.getByText("NordicCloud")).toBeInTheDocument();
    expect(screen.getByText("KaitoRobotics")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "APAC" }));
    expect(screen.queryByText("NordicCloud")).not.toBeInTheDocument();
    expect(screen.getByText("KaitoRobotics")).toBeInTheDocument();

    fireEvent.click(screen.getByText("KaitoRobotics"));
    expect(screen.getByRole("button", { name: /Mark TXN-2 Resolved/i })).toBeInTheDocument();
  });
});
