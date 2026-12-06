import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  FRONTEND_COMPONENT_REGISTRY,
  resolveRegisteredWidget,
} from "@/adaptive-ui/registry/componentRegistry";
import { AdaptiveWidgetShell } from "@/adaptive-ui/AdaptiveWidgetShell";
import type { ComponentConfig } from "@/types/webmorph";

describe("Frontend Component Registry & Adaptive Shell", () => {
  it("registers all 15 approved adaptive components and rejects unknown types", () => {
    expect(Object.keys(FRONTEND_COMPONENT_REGISTRY)).toHaveLength(15);
    expect(resolveRegisteredWidget("kpi_grid")).not.toBeNull();
    expect(resolveRegisteredWidget("action_panel")).not.toBeNull();
    expect(resolveRegisteredWidget("arbitrary_llm_html")).toBeNull();
    expect(resolveRegisteredWidget("<script>")).toBeNull();
  });

  it("renders KPI grid widget inside AdaptiveWidgetShell with priority breakdown", () => {
    const comp: ComponentConfig = {
      id: "fin-kpis",
      component_type: "kpi_grid",
      title: "Failed Transaction KPIs",
      subtitle: "Real-time losses",
      zone: "hero",
      order: 0,
      col_span: 12,
      priority_score: 77.0,
      score_breakdown: {
        intent_relevance: 40,
        task_importance: 24,
        user_preference_boost: 0,
        urgency_alignment: 9,
        screen_fit: 8,
        accessibility_fit: 0,
        feedback_delta: 0,
        total_score: 81,
        rationale: "intent=40.0",
      },
      pinned: false,
      hidden: false,
      nav_section_id: "nav-overview",
      props: { dataset_field: "kpis" },
    };

    const dataset = {
      kpis: [
        {
          id: "k1",
          label: "Failed Transactions",
          value: "142",
          delta: "+28.4%",
          status: "critical",
          subtitle: "Out of 4,918",
        },
      ],
    };

    render(
      <AdaptiveWidgetShell
        component={comp}
        dataset={dataset}
        gridCols={12}
        index={0}
        totalVisible={1}
        isHighlighted={false}
        onMove={vi.fn()}
      />
    );

    expect(screen.getByText("Failed Transaction KPIs")).toBeInTheDocument();
    expect(screen.getByText("142")).toBeInTheDocument();
    expect(screen.getByText("77.0")).toBeInTheDocument();
  });

  it("safely blocks unregistered component types in AdaptiveWidgetShell", () => {
    const badComp = {
      id: "bad-1",
      component_type: "unregistered_eval_widget",
      title: "Unsafe Widget",
      subtitle: "",
      zone: "primary",
      order: 0,
      col_span: 6,
      priority_score: 10,
      score_breakdown: {
        intent_relevance: 0,
        task_importance: 0,
        user_preference_boost: 0,
        urgency_alignment: 0,
        screen_fit: 0,
        accessibility_fit: 0,
        feedback_delta: 0,
        total_score: 10,
        rationale: "",
      },
      pinned: false,
      hidden: false,
      nav_section_id: "nav-x",
      props: {},
    } as unknown as ComponentConfig;

    render(
      <AdaptiveWidgetShell
        component={badComp}
        dataset={{}}
        gridCols={12}
        index={0}
        totalVisible={1}
        isHighlighted={false}
        onMove={vi.fn()}
      />
    );

    expect(screen.getByText(/Blocked unregistered component type/i)).toBeInTheDocument();
  });
});
