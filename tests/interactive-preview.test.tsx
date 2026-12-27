import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { InteractiveLedgerPreview } from "@/components/marketing/interactive-ledger-preview";

describe("InteractiveLedgerPreview", () => {
  it("filters rows by status tab and updates checked count on toggle", () => {
    render(<InteractiveLedgerPreview />);

    expect(screen.getByText("Q2 ERP Data Migration")).toBeTruthy();
    expect(screen.getByText("Checkout API Audit")).toBeTruthy();
    expect(screen.getByText("1/3 checked")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "At Risk" }));
    expect(screen.getByText("Checkout API Audit")).toBeTruthy();
    expect(screen.queryByText("Q2 ERP Data Migration")).toBeNull();

    const toggleBtn = screen.getByRole("button", {
      name: /Mark Checkout API Audit milestone complete/i,
    });
    expect(toggleBtn.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(toggleBtn);
    expect(toggleBtn.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("2/3 checked")).toBeTruthy();
  });
});
