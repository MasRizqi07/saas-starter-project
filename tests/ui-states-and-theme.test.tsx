import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { PublicNavbar } from "@/components/marketing/public-navbar";
import { StatePanel } from "@/components/ui/state-panel";

beforeEach(() => {
  document.documentElement.classList.remove("dark");
  window.localStorage.clear();
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation(() => ({
      matches: false,
      media: "",
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))
  );
});

describe("Theme Toggle, Public Navbar, and UI States", () => {
  it("toggles document dark class and persists theme preference", () => {
    render(
      <ThemeProvider>
        <ThemeToggle showLabel />
      </ThemeProvider>
    );

    const btn = screen.getByRole("button", { name: /switch to dark theme/i });
    expect(btn.getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.classList.contains("dark")).toBe(false);

    fireEvent.click(btn);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(window.localStorage.getItem("ledgerops-theme")).toBe("dark");
    expect(
      screen.getByRole("button", { name: /switch to light theme/i }).getAttribute("aria-pressed")
    ).toBe("true");
  });

  it("renders public navbar links strictly to real destinations with labeled mobile menu", () => {
    render(
      <ThemeProvider>
        <PublicNavbar />
      </ThemeProvider>
    );

    expect(screen.getByRole("link", { name: "Capabilities" }).getAttribute("href")).toBe("#capabilities");
    expect(screen.getByRole("link", { name: "Workflow" }).getAttribute("href")).toBe("#workflow");
    expect(screen.getByRole("link", { name: "Plans" }).getAttribute("href")).toBe("#pricing");
    expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe("/login");
    expect(screen.getByRole("link", { name: "Create workspace" }).getAttribute("href")).toBe("/signup");
    expect(screen.getByRole("button", { name: "Open menu" })).toBeTruthy();
  });

  it("exposes accessible roles for error and empty states", () => {
    const { rerender } = render(
      <StatePanel
        variant="empty"
        title="No projects yet"
        description="Create your first project to start tracking deliverables."
      />
    );
    expect(screen.getByRole("status")).toBeTruthy();

    rerender(
      <StatePanel
        variant="error"
        title="Database unreachable"
        description="Retry once PostgreSQL is reachable."
      />
    );
    expect(screen.getByRole("alert")).toBeTruthy();
  });
});
