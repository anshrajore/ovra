import { test, expect } from "@playwright/test";

test.describe("OVRA Studio & Zero-New-Tab Verification", () => {
  test("Workspace -> Blank Canvas -> Add Nodes -> 3-Pane NDV -> Pin Data -> Zero New Tabs -> Reload", async ({
    page,
    context,
  }) => {
    const openedPages: string[] = [];
    context.on("page", (p) => openedPages.push(p.url()));

    await page.goto("/studio");
    await expect(page.getByText("Build your first workflow")).toBeVisible();

    // Assert zero target="_blank" elements in Studio
    const blankTargets = await page.locator('[target="_blank"]').count();
    expect(blankTargets).toBe(0);

    // 1. Start blank workflow (adds Manual Trigger)
    await page.getByRole("button", { name: /Create Blank Workflow/i }).click();
    await expect(page.getByText("Manual Trigger").first()).toBeVisible();

    // 2. Open 3-Pane NDV by clicking the node
    await page.getByText("Manual Trigger").first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("INPUT")).toBeVisible();
    await expect(dialog.getByText("PARAMETERS")).toBeVisible();
    await expect(dialog.getByText("OUTPUT")).toBeVisible();

    // 3. Toggle Pin Data (dev/manual)
    await dialog.getByRole("button", { name: /Pin Data/i }).click();
    await expect(dialog.getByText("Pinned (Dev)")).toBeVisible();

    // Close NDV
    await dialog.getByRole("button", { name: /Close Node Inspector/i }).click();

    // 4. Add another node via Floating Toolbar (+)
    await page.getByTitle("Add New Node").click();
    await expect(page.getByText(/HTTP Request|IF Condition/i).first()).toBeVisible();
    await page.getByText(/IF Condition/i).first().click();

    // 5. Trigger Test Run
    await page.getByRole("button", { name: /Test Run/i }).click();

    // 6. Verify health endpoint & reload persistence
    const health = await page.request.get("/api/health");
    expect(health.ok()).toBe(true);

    await page.reload();
    await expect(page.getByText("Manual Trigger").first()).toBeVisible();

    // Assert zero popups / new tabs opened throughout the journey
    expect(openedPages).toEqual([]);
  });
});
