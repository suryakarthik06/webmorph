import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("WebMorph End-to-End Adaptive Flows", () => {
  test("login, multi-window morphing across all 4 scenarios, interaction, evaluation, settings, and history restore", async ({
    page,
  }) => {
    // 1. Landing page, hanging lamp pull-cord theme toggle & demo sign-in
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /reconfigure around user intent/i })
    ).toBeVisible();

    const lampCord = page.getByTestId("hanging-lamp-cord");
    await expect(lampCord).toBeVisible();
    const initiallyDark = await page.evaluate(() =>
      document.documentElement.classList.contains("dark")
    );
    const box = await lampCord.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 28, { steps: 6 });
      await page.mouse.up();
    }
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains("dark")))
      .toBe(!initiallyDark);
    await lampCord.press("Enter");
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains("dark")))
      .toBe(initiallyDark);

    await page.getByRole("link", { name: /sign in/i }).first().click();
    await expect(page).toHaveURL(/\/login/);

    await page.getByRole("button", { name: /Sign in with Demo Account/i }).click();

    // 2. Command & Overview Window
    await expect(page).toHaveURL(/\/workspace/);
    await expect(page.getByLabel("Intent Command Center")).toBeVisible();

    // 3. Submit Financial Investigation intent
    const input = page.getByLabel("Enter your workspace objective");
    await input.fill(
      "Investigate today's failed transactions and identify the most common failure reasons."
    );
    await page.getByRole("button", { name: /Morph Workspace/i }).click();

    // 4. Verify Overview window KPIs & task workflow
    await expect(
      page.getByRole("heading", { name: /Failed Transaction & Root-Cause Investigation/i })
    ).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole("button", { name: /Failure Overview/i })).toBeVisible();

    await page.getByRole("button", { name: /Pin Failed Transaction KPIs/i }).click();
    await expect(page.getByText(/Pinned "Failed Transaction KPIs"/i)).toBeVisible({ timeout: 8000 });

    // 5. Dedicated Charts & Insights Window
    await page.getByRole("link", { name: /Charts & Insights/i }).click();
    await expect(page).toHaveURL(/\/analytics/);
    await expect(page.getByRole("heading", { name: "Failure Reason Distribution" })).toBeVisible();

    // 6. Dedicated Records & CSV Studio Window
    await page.getByRole("link", { name: /Records & CSV Studio/i }).click();
    await expect(page).toHaveURL(/\/records/);
    await expect(page.getByRole("heading", { name: "Failed Transaction Ledger" })).toBeVisible();

    await page.getByRole("button", { name: "EMEA", exact: true }).click();
    await page.getByText("NordicCloud AB").first().click();
    await expect(page.getByRole("button", { name: /Mark TXN-98412 Resolved/i })).toBeVisible();

    // 7. Dedicated Actions & Context Window
    await page.getByRole("link", { name: /Actions & Context/i }).click();
    await expect(page).toHaveURL(/\/actions/);
    await page.getByRole("button", { name: /Execute Action/i }).first().click();
    await expect(page.getByText(/Action Executed/i)).toBeVisible({ timeout: 8000 });

    // 8. Return to Command & Overview Window and test Sales -> Project -> Incidents
    await page.getByRole("link", { name: /Command & Overview/i }).click();
    await expect(page).toHaveURL(/\/workspace/);

    await page.getByRole("button", { name: "Sales Analysis" }).click();
    await expect(
      page.getByRole("heading", { name: /Quarterly Regional & Product Sales Intelligence/i })
    ).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole("button", { name: /Regional Analysis/i })).toBeVisible();

    await page.getByRole("button", { name: "Project Management" }).click();
    await expect(
      page.getByRole("heading", { name: /Overdue Deliverables & Release Triage/i })
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page
        .getByRole("navigation", { name: "Task-Specific Adaptive" })
        .getByRole("button", { name: /Priority Matrix/i })
    ).toBeVisible();

    await page.getByRole("button", { name: "Urgent Incident Monitoring" }).click();
    await expect(
      page.getByRole("heading", { name: /Critical Incident & SLA Command Center/i })
    ).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/4 Critical SEV-1 Alerts Firing/i).first()).toBeVisible();

    // 9. Evaluation & 14-case benchmark
    await page.getByRole("link", { name: /Evaluation & Telemetry/i }).click();
    await expect(page).toHaveURL(/\/evaluation/);
    await page.getByRole("button", { name: /Run 14-Case Intent Benchmark/i }).click();
    await expect(page.getByText(/Benchmark Run Summary/i)).toBeVisible({ timeout: 10000 });

    // 10. Settings & Accessibility
    await page.getByRole("link", { name: /Settings & Accessibility/i }).click();
    await expect(page).toHaveURL(/\/settings/);
    await expect(page.getByRole("heading", { name: /Settings & Context Preferences/i })).toBeVisible();

    // 11. Workspace History & Restore
    await page.getByRole("link", { name: /Workspace History/i }).click();
    await expect(page).toHaveURL(/\/history/);
    await expect(
      page.getByText("Failed Transaction & Root-Cause Investigation").first()
    ).toBeVisible();

    const finCard = page
      .locator("section[aria-label='Saved Workspaces'] > div")
      .filter({ hasText: "Failed Transaction & Root-Cause Investigation" })
      .first();
    await finCard.getByRole("button", { name: /Restore/i }).click();

    await expect(page).toHaveURL(/\/workspace/);
    await expect(
      page.getByRole("heading", { name: /Failed Transaction & Root-Cause Investigation/i, level: 1 })
    ).toBeVisible({ timeout: 10000 });
  });

  test("device viewport simulation, undo transformation, registration, and logout", async ({
    page,
  }) => {
    const uniqueEmail = `qa-${Date.now()}@webmorph.ai`;
    await page.goto("/register");
    await page.getByLabel("Full Name").fill("Meera Krishnan");
    await page.getByLabel("Work Email").fill(uniqueEmail);
    await page.getByLabel("Password", { exact: true }).fill("SecureMorph2026!");
    await page.getByRole("button", { name: /Create Account/i }).click();

    await expect(page).toHaveURL(/\/workspace/, { timeout: 10000 });
    await expect(page.getByLabel("Intent Command Center")).toBeVisible();

    await page.getByRole("button", { name: "Sales Analysis" }).click();
    await expect(
      page.getByRole("heading", { name: /Quarterly Regional & Product Sales Intelligence/i })
    ).toBeVisible({ timeout: 10000 });

    await page.getByRole("button", { name: "Mobile viewport" }).click();
    await expect(page.locator(".wm-adaptive-grid")).toHaveAttribute("data-cols", "4", {
      timeout: 10000,
    });
    await expect(page.locator(".wm-adaptive-grid")).toHaveAttribute(
      "data-layout-mode",
      "compact_stream"
    );

    await page.getByRole("button", { name: /Undo last workspace transformation/i }).click();
    await expect(page.locator(".wm-adaptive-grid")).toHaveAttribute(
      "data-layout-mode",
      "executive_grid",
      { timeout: 10000 }
    );

    await page.getByRole("button", { name: /Undo last workspace transformation/i }).click();
    await expect(
      page.getByRole("heading", { name: /Executive Operations Pulse/i })
    ).toBeVisible({ timeout: 10000 });

    await page.getByRole("button", { name: /Sign out/i }).click();
    await expect(page).toHaveURL(/\/login/);
  });

  test("dedicated gemini co-pilot window, command palette, custom CSV upload window, and popout route", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /Sign in with Demo Account/i }).click();
    await expect(page).toHaveURL(/\/workspace/);

    // 1. Open Dedicated Gemini AI Co-Pilot Window from header pill
    await page.getByRole("button", { name: /Open Gemini AI Co-Pilot window/i }).click();
    await expect(page).toHaveURL(/\/copilot/);
    await expect(page.getByRole("heading", { name: /Gemini AI Co-Pilot/i })).toBeVisible();
    await page.getByLabel("Gemini chat message").fill("Switch to split focus layout");
    await page.getByRole("button", { name: /Send message to Gemini Co-Pilot/i }).click();
    await expect(page.getByRole("button", { name: "Switch to Split Focus" })).toBeVisible({
      timeout: 10000,
    });

    // 2. Open Cmd+K Command Palette
    await page.getByRole("button", { name: /Open quick command palette/i }).click();
    await expect(page.getByRole("dialog", { name: /Global Command Palette/i })).toBeVisible();
    await page.keyboard.press("Escape");

    // 3. Dedicated Records & CSV Studio -> Import Sample CSV
    await page.getByRole("link", { name: /Records & CSV Studio/i }).click();
    await expect(page).toHaveURL(/\/records/);
    await page.getByRole("button", { name: /Import CSV \/ JSON/i }).click();
    await expect(page.getByRole("dialog", { name: /Import Custom CSV or JSON Dataset/i })).toBeVisible();
    await page.getByRole("button", { name: /Load Sample CSV/i }).click();
    await page.getByRole("button", { name: /Build Adaptive Workspace/i }).click();

    await expect(page.getByRole("heading", { name: /Imported Records Explorer/i })).toBeVisible({
      timeout: 10000,
    });

    // 4. Dedicated Pop-Out route renders chromeless standalone window
    await page.goto("/popout/analytics");
    await expect(page.getByText(/\/ Pop-Out Window/i)).toBeVisible();
    await expect(page.getByRole("heading", { name: /Charts & Insights/i })).toBeVisible();
    await page.getByRole("button", { name: /Live Pulse/i }).click();
    await expect(page.getByRole("button", { name: /Live Pulse: ON/i })).toBeVisible();
  });

  test("automated WCAG 2.0/2.1 AA Axe accessibility audit across dark and light themes", async ({
    page,
  }) => {
    const checkPageA11y = async (label: string) => {
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        // Exclude Recharts SVG wrappers where third-party SVGs lack internal ARIA roles
        .exclude(".recharts-wrapper")
        .analyze();
      const severe = results.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious"
      );
      expect(
        severe,
        `[${label}] WCAG violations: ${JSON.stringify(
          severe.map((s) => ({ id: s.id, impact: s.impact, nodes: s.nodes.map((n) => n.html) })),
          null,
          2
        )}`
      ).toEqual([]);
    };

    // Audit Landing in Dark and Light modes (allowing CSS theme transition to settle)
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "WebMorph" })).toBeVisible();
    await page.waitForTimeout(350);
    await checkPageA11y("Landing Dark");

    await page.getByTestId("hanging-lamp-cord").press("Enter");
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    await page.waitForTimeout(450);
    await checkPageA11y("Landing Light");
    await page.getByTestId("hanging-lamp-cord").press("Enter");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await page.waitForTimeout(450);

    // Sign in and audit dedicated workspace windows
    await page.goto("/login");
    await checkPageA11y("Login Dark");
    await page.getByRole("button", { name: /Sign in with Demo Account/i }).click();
    await expect(page).toHaveURL(/\/workspace/);
    await expect(page.getByLabel("Intent Command Center")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(500);
    await checkPageA11y("Overview Dark");

    await page.getByRole("link", { name: /Gemini AI Co-Pilot/i }).click();
    await expect(page).toHaveURL(/\/copilot/);
    await expect(page.getByRole("heading", { name: /Gemini AI Co-Pilot/i })).toBeVisible();
    await page.waitForTimeout(350);
    await checkPageA11y("Copilot Dark");

    await page.getByTestId("hanging-lamp-cord").press("Enter");
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    await page.waitForTimeout(450);
    await checkPageA11y("Copilot Light");
    await page.getByTestId("hanging-lamp-cord").press("Enter");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  });
});
