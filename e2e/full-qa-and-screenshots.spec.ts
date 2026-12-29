import fs from "fs";
import path from "path";
import { expect, test, type Page } from "@playwright/test";

const SHOTS_DIR = path.resolve(process.cwd(), "docs", "screenshots");

function ensureShotsDir() {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
}

async function assertNoHorizontalOverflow(page: Page, contextLabel: string) {
  const dims = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    dims.scrollWidth,
    `Horizontal overflow detected on ${contextLabel}: scrollWidth=${dims.scrollWidth}, innerWidth=${dims.innerWidth}`
  ).toBeLessThanOrEqual(dims.innerWidth + 1);
}

async function dismissAllToasts(page: Page) {
  const dismissButtons = page.getByRole("button", { name: "Dismiss notification" });
  while ((await dismissButtons.count()) > 0) {
    await dismissButtons.first().click();
  }
  await page.waitForTimeout(150);
}

async function captureCleanShot(page: Page, filename: string) {
  await dismissAllToasts(page);
  await page.waitForTimeout(260);
  await page.screenshot({
    path: path.join(SHOTS_DIR, filename),
    fullPage: false,
  });
}

test.describe("LedgerOps Full-Stack QA & Screenshot Verification", () => {
  test("exercises public pages, auth, CRUD, CQRS projections, RBAC, billing, settings, themes, and responsive viewports", async ({
    page,
  }) => {
    ensureShotsDir();

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const serverErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });
    page.on("response", (res) => {
      if (res.status() >= 500) {
        serverErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    // 1. Public Landing Page (Desktop Light, Dark, Tablet, Mobile)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Run client projects");
    await assertNoHorizontalOverflow(page, "landing-desktop-1440");

    // Interactive Ledger Preview tabs + toggle
    await expect(page.getByText("1/3 checked")).toBeVisible();
    await page.getByRole("tab", { name: "At Risk" }).click();
    await expect(page.getByText("Checkout API Audit")).toBeVisible();
    await expect(page.getByText("Q2 ERP Data Migration")).toHaveCount(0);
    await page.getByRole("button", { name: /Mark Checkout API Audit milestone complete/i }).click();
    await expect(page.getByText("2/3 checked")).toBeVisible();
    await page.getByRole("tab", { name: "All" }).click();

    await captureCleanShot(page, "01-landing-light.png");

    // Dark mode toggle on landing
    await page.getByRole("button", { name: /Switch to dark theme/i }).first().click();
    await expect
      .poll(async () =>
        page.evaluate(() => document.documentElement.classList.contains("dark"))
      )
      .toBe(true);
    await captureCleanShot(page, "02-landing-dark.png");

    await page.getByRole("button", { name: /Switch to light theme/i }).first().click();
    await expect
      .poll(async () =>
        page.evaluate(() => document.documentElement.classList.contains("dark"))
      )
      .toBe(false);

    // Tablet check
    await page.setViewportSize({ width: 768, height: 1024 });
    await assertNoHorizontalOverflow(page, "landing-tablet-768");

    // Mobile check + labeled Menu sheet + Escape close
    await page.setViewportSize({ width: 375, height: 812 });
    await assertNoHorizontalOverflow(page, "landing-mobile-375");
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await captureCleanShot(page, "03-landing-mobile.png");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await page.setViewportSize({ width: 1440, height: 900 });

    // 2. Legal pages & unauthenticated proxy guard
    await page.goto("/terms", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Terms of Service" })).toBeVisible();

    await page.goto("/privacy", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Privacy Policy" })).toBeVisible();

    await page.goto("/dashboard", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);

    // 3. Login & Forgot Password UI checks
    const passwordInput = page.getByLabel("Password", { exact: true });
    await expect(passwordInput).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(passwordInput).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password" }).click();
    await captureCleanShot(page, "04-auth-login.png");

    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page).toHaveURL(/\/forgot-password/);
    await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();

    // 4. Real Signup via GoTrue + automatic workspace provisioning
    const uniqueEmail = `qa.ops.${Date.now()}@ledgerops.local`;
    await page.goto("/signup", { waitUntil: "networkidle" });
    await expect(page.getByPlaceholder("Your full name")).toBeVisible();
    await page.getByLabel("Full name").fill("Nadia Pratama");
    await page.getByLabel("Work email").fill(uniqueEmail);
    await page.getByLabel("Password", { exact: true }).fill("LedgerOps2026!");
    await page.getByRole("button", { name: "Create free workspace" }).click();

    await page.waitForURL("**/dashboard", { timeout: 20_000 });
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Nadia Pratama's Studio");

    const sidebarNav = page.getByRole("navigation", { name: "Workspace navigation" });

    // 5. Clients Directory CRUD
    await sidebarNav.getByRole("link", { name: "Clients", exact: true }).click();
    await page.waitForURL("**/dashboard/clients");
    await expect(page.getByText("No clients registered yet")).toBeVisible();

    await page.getByRole("button", { name: "Add first client" }).click();
    let dialog = page.getByRole("dialog");
    await dialog.getByLabel("Client name").fill("Meridian Freight Logistics");
    await dialog.getByLabel("Contact email").fill("ops@meridianfreight.example");
    await dialog.getByLabel("Company domain").fill("meridianfreight.example");
    await dialog.getByLabel("Notes").fill("Quarterly warehouse integration retainer.");
    await dialog.getByRole("button", { name: "Add client" }).click();
    await expect(page.getByText("Meridian Freight Logistics")).toBeVisible();

    await page.getByRole("button", { name: "Add client" }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByLabel("Client name").fill("Kencana Industrial Supply");
    await dialog.getByLabel("Contact email").fill("finance@kencana-supply.example");
    await dialog.getByLabel("Company domain").fill("kencana-supply.example");
    await dialog.getByRole("button", { name: "Add client" }).click();
    await expect(page.getByText("Kencana Industrial Supply")).toBeVisible();

    // Test search filter & reset
    await page.getByPlaceholder(/Search clients/i).fill("Nonexistent Corp");
    await expect(page.getByText("No clients match your search")).toBeVisible();
    await page.getByRole("button", { name: "Reset filters" }).click();
    await expect(page.getByText("Meridian Freight Logistics")).toBeVisible();

    // 6. Projects Ledger CRUD + Starter Quota Enforcement + CSV Export
    await sidebarNav.getByRole("link", { name: "Projects", exact: true }).click();
    await page.waitForURL("**/dashboard/projects");
    await expect(page.getByText("No projects in this workspace yet")).toBeVisible();

    const seedProjects = [
      {
        name: "Q2 Warehouse Portal Rollout",
        client: "Meridian Freight Logistics",
        status: "ACTIVE",
        priority: "HIGH",
        budget: "18500",
        due: "2027-02-15",
        desc: "Multi-warehouse dispatch dashboard and EDI invoice sync.",
      },
      {
        name: "Customs API Security Audit",
        client: "Kencana Industrial Supply",
        status: "AT_RISK",
        priority: "URGENT",
        budget: "9400",
        due: "2027-01-20",
        desc: "Resolve webhook replay vulnerabilities and RLS role review.",
      },
      {
        name: "Supplier Onboarding Spec",
        client: "Meridian Freight Logistics",
        status: "PLANNING",
        priority: "MEDIUM",
        budget: "6200",
        due: "2027-03-01",
        desc: "Vendor portal KYC schema and CSV ledger export specification.",
      },
    ];

    for (let i = 0; i < seedProjects.length; i++) {
      const p = seedProjects[i];
      if (i === 0) {
        await page.getByRole("button", { name: "Create first project" }).click();
      } else {
        await page.getByRole("button", { name: "New project" }).click();
      }
      const prjDialog = page.getByRole("dialog");
      await prjDialog.getByLabel("Project name").fill(p.name);
      await prjDialog.getByLabel("Client account").selectOption({ label: p.client });
      await prjDialog.getByLabel("Status", { exact: true }).selectOption(p.status);
      await prjDialog.getByLabel("Priority", { exact: true }).selectOption(p.priority);
      await prjDialog.getByLabel("Budget (USD)").fill(p.budget);
      await prjDialog.getByLabel("Target date").fill(p.due);
      await prjDialog.getByLabel("Scope summary").fill(p.desc);
      await prjDialog.getByRole("button", { name: "Create project" }).click();
      await expect(page.getByText(p.name)).toBeVisible();
    }

    // Negative quota test: 4th active project on FREE Starter plan must be rejected server-side
    await page.getByRole("button", { name: "New project" }).click();
    const quotaDialog = page.getByRole("dialog");
    await quotaDialog.getByLabel("Project name").fill("Overflow Quota Project");
    await quotaDialog.getByRole("button", { name: "Create project" }).click();
    await expect(page.getByText(/Active project limit reached/i)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Verify CSV Export endpoint returns valid sanitized CSV
    const csvRes = await page.request.get("/api/workspaces/export/projects");
    expect(csvRes.status()).toBe(200);
    expect(csvRes.headers()["content-type"]).toContain("text/csv");
    const csvBody = await csvRes.text();
    expect(csvBody).toContain("PRJ-001");
    expect(csvBody).toContain("Q2 Warehouse Portal Rollout");

    await captureCleanShot(page, "06-projects-ledger.png");

    // Capture Clients Directory now that linked projects & scope totals are populated
    await sidebarNav.getByRole("link", { name: "Clients", exact: true }).click();
    await page.waitForURL("**/dashboard/clients");
    await expect(page.getByText("$24,700")).toBeVisible();
    await captureCleanShot(page, "07-clients-directory.png");

    // 7. Project Detail & Deliverables CRUD (CQRS ProjectHealthProjection)
    await sidebarNav.getByRole("link", { name: "Projects", exact: true }).click();
    await page.waitForURL("**/dashboard/projects");
    await page.getByRole("link", { name: /Q2 Warehouse Portal Rollout/i }).click();
    await page.waitForURL("**/dashboard/projects/**");
    await expect(page.getByRole("heading", { name: "Q2 Warehouse Portal Rollout" })).toBeVisible();

    const tasks = [
      { title: "Verify PostgreSQL RLS policies across 12 tables", priority: "HIGH" },
      { title: "Ship sanitized CSV ledger export endpoint", priority: "HIGH" },
      { title: "Complete staging QA sign-off checklist", priority: "MEDIUM" },
    ];

    for (const t of tasks) {
      await page.getByLabel("Deliverable title").fill(t.title);
      await page.getByLabel("Priority", { exact: true }).selectOption(t.priority);
      await page.getByRole("button", { name: "Add" }).click();
      await expect(page.getByText(t.title, { exact: true })).toBeVisible();
    }

    await page
      .getByLabel("Status for Verify PostgreSQL RLS policies across 12 tables")
      .selectOption("DONE");
    await page
      .getByLabel("Status for Ship sanitized CSV ledger export endpoint")
      .selectOption("DONE");
    await page
      .getByLabel("Status for Complete staging QA sign-off checklist")
      .selectOption("IN_PROGRESS");
    await expect(page.getByText("67% (2/3)")).toBeVisible();

    await captureCleanShot(page, "08-project-detail.png");

    // 8. Dashboard Overview (Real CQRS Projected Metrics + Light & Dark + Mobile)
    await sidebarNav.getByRole("link", { name: "Overview", exact: true }).click();
    await page.waitForURL("**/dashboard");
    await expect(page.getByText("$34,100")).toBeVisible();
    await expect(page.getByText("2 clients")).toBeVisible();
    await expect(page.getByText("2 done (7d)")).toBeVisible();
    await assertNoHorizontalOverflow(page, "dashboard-overview-1440");

    // Verify notification popover opens with live events
    await page.getByRole("button", { name: "Open recent workspace activity" }).click();
    await expect(page.getByText("Recent Activity")).toBeVisible();
    await page.keyboard.press("Escape");

    // Verify sidebar collapse & expand
    await page.getByRole("button", { name: "Collapse navigation sidebar" }).click();
    await expect(page.getByRole("button", { name: "Expand navigation sidebar" })).toBeVisible();
    await page.getByRole("button", { name: "Expand navigation sidebar" }).click();

    await captureCleanShot(page, "05-dashboard-overview-light.png");

    // Dark mode on dashboard overview
    await page.getByRole("button", { name: /Switch to dark theme/i }).first().click();
    await expect
      .poll(async () =>
        page.evaluate(() => document.documentElement.classList.contains("dark"))
      )
      .toBe(true);
    await captureCleanShot(page, "05b-dashboard-overview-dark.png");
    await page.getByRole("button", { name: /Switch to light theme/i }).first().click();

    // Dashboard mobile view
    await page.setViewportSize({ width: 375, height: 812 });
    await assertNoHorizontalOverflow(page, "dashboard-mobile-375");
    await captureCleanShot(page, "12-dashboard-mobile.png");
    await page.setViewportSize({ width: 1440, height: 900 });

    // 9. Team & RBAC Invite Flow
    await sidebarNav.getByRole("link", { name: "Team", exact: true }).click();
    await page.waitForURL("**/dashboard/team");
    await page.getByRole("button", { name: "Invite member" }).click();
    const inviteDialog = page.getByRole("dialog");
    await inviteDialog.getByLabel("Teammate email").fill("analyst@ledgerops.local");
    await inviteDialog.getByLabel("Assigned role").selectOption("MEMBER");
    await inviteDialog.getByRole("button", { name: "Generate invite link" }).click();
    await expect(inviteDialog.getByLabel("Shareable invite link")).toBeVisible();
    await inviteDialog.getByRole("button", { name: "Done" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText("analyst@ledgerops.local").first()).toBeVisible();

    await captureCleanShot(page, "09-team-rbac.png");

    // 10. Activity & Audit Ledger
    await sidebarNav.getByRole("link", { name: "Activity", exact: true }).click();
    await page.waitForURL("**/dashboard/activity");
    await expect(page.getByRole("heading", { name: "Activity & Audit Ledger" })).toBeVisible();
    await page.getByRole("link", { name: "Deliverables" }).click();
    await expect(page).toHaveURL(/type=task/);
    await page.getByRole("link", { name: "All", exact: true }).click();
    await page.waitForURL(/\/dashboard\/activity$/);
    await captureCleanShot(page, "10-activity-ledger.png");

    // 11. Billing & Plans
    await sidebarNav.getByRole("link", { name: "Billing", exact: true }).click();
    await page.waitForURL("**/dashboard/billing");
    await expect(page.getByText("3 / 3").first()).toBeVisible();
    await expect(page.getByText("2 / 2").first()).toBeVisible();
    await expect(
      page.getByText("Stripe keys are not configured in this environment")
    ).toBeVisible();
    await captureCleanShot(page, "11-billing-plans.png");

    // 12. Settings (Profile + Workspace + Security & Real TOTP MFA QR)
    await sidebarNav.getByRole("link", { name: "Settings", exact: true }).click();
    await page.waitForURL("**/dashboard/settings");
    await page.getByLabel("Timezone").selectOption("Asia/Jakarta");
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.getByText("Profile updated")).toBeVisible();

    await page.getByRole("tab", { name: "Security & MFA" }).click();
    await page.getByRole("button", { name: "Set up authenticator app" }).click();
    await expect(page.getByAltText("Authenticator QR code")).toBeVisible();
    await captureCleanShot(page, "13-settings-security.png");

    // Sign out cleanly & verify route protection
    await page.getByRole("button", { name: "Sign out of this session" }).click();
    await page.waitForURL("**/login");

    expect(consoleErrors, `Console errors: ${consoleErrors.join(" | ")}`).toEqual([]);
    expect(pageErrors, `Page errors: ${pageErrors.join(" | ")}`).toEqual([]);
    expect(serverErrors, `Server 5xx errors: ${serverErrors.join(" | ")}`).toEqual([]);
  });
});
