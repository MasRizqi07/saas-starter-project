import { expect, test } from "@playwright/test";

test.describe("Hydration & Dev Runtime Guardrails", () => {
  test("hydrates cleanly with zero errors even when a browser extension prepends a script into <head>", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const scrollWarnings: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
      if (msg.text().includes("scroll-behavior")) {
        scrollWarnings.push(msg.text());
      }
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // Simulate an extension (e.g. ad/popup blocker) injecting a <script> at the top of <head> before hydration.
    await page.addInitScript(() => {
      const inject = () => {
        if (!document.head || document.getElementById("sim-ext-script")) return;
        const s = document.createElement("script");
        s.id = "sim-ext-script";
        s.setAttribute("data-simulated-extension", "true");
        document.head.prepend(s);
      };
      if (document.head) {
        inject();
      } else {
        document.addEventListener("DOMContentLoaded", inject, { once: true });
      }
    });

    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Run client projects");

    // Navigate to signup route (the exact route transition that triggered the scroll-behavior warning)
    await page.getByRole("link", { name: "Choose Studio" }).click();
    await page.waitForURL("**/signup?plan=pro");
    await expect(page.getByRole("heading", { name: "Create your workspace" })).toBeVisible();

    // Navigate back home
    await page.goto("/", { waitUntil: "networkidle" });

    expect(consoleErrors, `Console errors: ${consoleErrors.join(" | ")}`).toEqual([]);
    expect(scrollWarnings, `Scroll warnings: ${scrollWarnings.join(" | ")}`).toEqual([]);
    expect(pageErrors, `Page errors: ${pageErrors.join(" | ")}`).toEqual([]);
  });
});
