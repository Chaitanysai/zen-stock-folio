import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DataPanel, FilterToolbar, SectionHeader, StatusIndicator } from "./ui";

describe("enterprise dashboard primitives", () => {
  it("associates a section heading with its description and action", () => {
    render(<SectionHeader id="positions" title="Positions" description="Open and closed" action={<button>Export</button>} />);
    expect(screen.getByRole("heading", { name: "Positions" })).toHaveAttribute("id", "positions");
    expect(screen.getByText("Open and closed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export" })).toBeInTheDocument();
  });

  it("renders a named data panel and grouped filters", () => {
    render(<DataPanel aria-label="Position data"><FilterToolbar label="Filters"><button>Open</button></FilterToolbar></DataPanel>);
    expect(screen.getByRole("region", { name: "Position data" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Filters" })).toBeInTheDocument();
  });

  it("communicates the status in text as well as tone styling", () => {
    render(<StatusIndicator tone="warning">Unpriced</StatusIndicator>);
    expect(screen.getByText("Unpriced").parentElement).toHaveAttribute("data-tone", "warning");
    expect(screen.getByText("Unpriced").parentElement?.querySelector("svg")).toBeInTheDocument();
  });
});
