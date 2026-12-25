import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import AccentPicker from "./AccentPicker";
import { ACCENT_STORAGE_KEY } from "@/lib/theme/accent";
import { setAccent, startAccentSync } from "@/hooks/useAccent";

describe("AccentPicker", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("style");
    document.documentElement.className = "light";
    setAccent("blue");
  });

  it("applies a preset, persists it and keeps it across a theme flip", async () => {
    const stop = startAccentSync();
    render(<AccentPicker />);
    fireEvent.click(screen.getByRole("button", { name: /Accent colour/ }));
    const teal = screen.getByRole("radio", { name: "Teal" });
    fireEvent.click(teal);
    expect(teal).toHaveAttribute("aria-checked", "true");
    expect(localStorage.getItem(ACCENT_STORAGE_KEY)).toBe("teal");
    expect(document.documentElement.style.getPropertyValue("--primary")).toBe("174 72% 27%");
    await act(async () => {
      document.documentElement.className = "dark";
      await Promise.resolve();
    });
    expect(document.documentElement.style.getPropertyValue("--primary")).toBe("174 72% 40%");
    stop();
  });

  it("moves the selection with arrow keys and says gains keep their colours", () => {
    render(<AccentPicker />);
    fireEvent.click(screen.getByRole("button", { name: /Accent colour/ }));
    expect(screen.getByRole("radio", { name: "Steel blue" })).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(screen.getByRole("radio", { name: "Steel blue" }), { key: "ArrowRight" });
    expect(screen.getByRole("radio", { name: "Violet" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText(/Gains and losses keep their green and red/)).toBeInTheDocument();
  });
});
