import { test, expect } from "@playwright/test";

test.describe("OVRA Auth Boundary, Public Landing & Zero-New-Tab Verification", () => {
  test("Unauthenticated /studio redirects to /auth/login, /api/v1/executions returns 401, and public routes have zero target=_blank", async ({
    page,
    context,
  }) => {
    const openedPages: string[] = [];
    context.on("page", (p) => openedPages.push(p.url()));

    await test.step("1. Unauthenticated /studio redirects to /auth/login?next=/studio", async () => {
      await page.goto("/studio");
      await expect(page).toHaveURL(/\/auth\/login\?next=%2Fstudio/);
      await expect(page.getByRole("heading", { name: /Sign in to your account/i })).toBeVisible();
      await expect(page.getByRole("button", { name: /Sign In to OVRA/i })).toBeVisible();
    });

    await test.step("2. Unauthenticated protected API returns 401 and health endpoint returns 200", async () => {
      const unauthExec = await page.request.get("/api/v1/executions?id=test");
      expect(unauthExec.status()).toBe(401);

      const health = await page.request.get("/api/health");
      expect(health.ok()).toBe(true);
    });

    await test.step("3. Public landing page renders with zero target=_blank links and opens zero popups", async () => {
      await page.goto("/");
      const blankTargets = await page.locator('[target="_blank"]').count();
      expect(blankTargets).toBe(0);
      expect(openedPages).toEqual([]);
    });
  });
});
