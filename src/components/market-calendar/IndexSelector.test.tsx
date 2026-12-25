import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { INDEX_DISPLAY } from "@/lib/market/indexRegistry";
import { IndexSelector } from "./IndexSelector";

/**
 * Task 9.1 — four indices offered, one selected, and no second list of them.
 *
 * The count assertion is deliberately made against `INDEX_DISPLAY` rather than
 * against the literal 4: the registry is the single source of truth for which
 * indices exist, and a test that hard-codes the number would keep passing if the
 * registry gained a fifth while this component rendered four.
 */

describe("IndexSelector (9.1)", () => {
  it("offers every index in the registry, in registry order", () => {
    render(<IndexSelector selectedId="NIFTY50" onSelect={vi.fn()} />);

    const radios = screen.getAllByRole("radio");
    expect(radios.map((r) => r.getAttribute("data-index"))).toEqual(
      INDEX_DISPLAY.map((d) => d.id),
    );
    expect(radios.map((r) => r.textContent)).toEqual(INDEX_DISPLAY.map((d) => d.shortName));
  });

  it("reports exactly one selected index", () => {
    render(<IndexSelector selectedId="SP500" onSelect={vi.fn()} />);

    const checked = screen.getAllByRole("radio").filter((r) => r.getAttribute("aria-checked") === "true");
    expect(checked).toHaveLength(1);
    expect(checked[0].getAttribute("data-index")).toBe("SP500");
  });

  it("names the currency in each option's label", () => {
    // Short names alone do not tell a user whether a figure is in rupees or
    // dollars, which matters most exactly where the two look most alike.
    render(<IndexSelector selectedId="NIFTY50" onSelect={vi.fn()} />);

    for (const display of INDEX_DISPLAY) {
      const radio = screen.getByRole("radio", { name: `${display.name} (${display.currency})` });
      expect(radio.getAttribute("data-index")).toBe(display.id);
    }
  });

  it("reports the newly chosen index and does not re-report the current one", () => {
    const onSelect = vi.fn();
    render(<IndexSelector selectedId="NIFTY50" onSelect={onSelect} />);

    fireEvent.click(screen.getByRole("radio", { name: /NASDAQ/ }));
    expect(onSelect).toHaveBeenCalledWith("NASDAQ");

    onSelect.mockClear();
    fireEvent.click(screen.getByRole("radio", { name: /NIFTY 50/ }));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("is keyboard reachable and activatable", () => {
    const onSelect = vi.fn();
    render(<IndexSelector selectedId="NIFTY50" onSelect={onSelect} />);

    const sensex = screen.getByRole("radio", { name: /BSE SENSEX/ });
    sensex.focus();
    expect(document.activeElement).toBe(sensex);

    fireEvent.click(sensex);
    expect(onSelect).toHaveBeenCalledWith("SENSEX");
  });

  it("disables every option together while a caller says so", () => {
    render(<IndexSelector selectedId="NIFTY50" onSelect={vi.fn()} disabled />);
    for (const radio of screen.getAllByRole("radio")) {
      expect(radio).toBeDisabled();
    }
  });
});
