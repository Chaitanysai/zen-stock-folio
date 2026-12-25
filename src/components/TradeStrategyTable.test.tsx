import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { TradeStrategy } from "@/data/sampleData";
import TradeStrategyTable from "./TradeStrategyTable";

const trade: TradeStrategy = {
  ticker: "RELIANCE",
  entryPrice: 2450,
  livePrice: 2612.35,
  target1: 2700,
  target2: 2850,
  target3: 3000,
  stopLoss: 2300,
  trailingStopLoss: 2400,
};

const openEdit = async () => {
  fireEvent.keyDown(screen.getByRole("button", { name: "Actions for RELIANCE" }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: /edit trade/i }));
  return screen.findByRole("dialog");
};

describe("TradeStrategyTable edit dialog", () => {
  it("limits bulk actions to the ticker search results", () => {
    render(<TradeStrategyTable trades={[trade, { ...trade, ticker: "TCS" }]} onEdit={vi.fn()} onDelete={vi.fn()} />);
    fireEvent.click(screen.getByLabelText("Select TCS"));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "rel" } });
    expect(screen.getByText("1 of 2 setups")).toBeInTheDocument();
    expect(screen.queryByLabelText("Select TCS")).toBeNull();
    expect(screen.queryByText(/Delete 1 selected/)).toBeNull();
    fireEvent.click(screen.getByLabelText("Select all"));
    expect(screen.getByLabelText("Select RELIANCE")).toBeChecked();
  });

  it("associates every field with its visible label", async () => {
    render(<TradeStrategyTable trades={[trade]} onEdit={vi.fn()} onDelete={vi.fn()} />);
    const dialog = await openEdit();

    expect(within(dialog).getByLabelText("Ticker")).toHaveValue("RELIANCE");
    expect(within(dialog).getByLabelText("Entry Price (₹)")).toHaveValue(2450);
    expect(within(dialog).getByLabelText("Target 1 (₹)")).toHaveValue(2700);
    expect(within(dialog).getByLabelText("Target 2 (₹)")).toHaveValue(2850);
    expect(within(dialog).getByLabelText("Target 3 (₹)")).toHaveValue(3000);
    expect(within(dialog).getByLabelText("Stop Loss (₹)")).toHaveValue(2300);
    expect(within(dialog).getByLabelText("Trailing SL (₹)")).toHaveValue(2400);
  });

  it("saves edits through onEdit with the original ticker", async () => {
    const onEdit = vi.fn().mockResolvedValueOnce(true);
    render(<TradeStrategyTable trades={[trade]} onEdit={onEdit} onDelete={vi.fn()} />);
    const dialog = await openEdit();

    fireEvent.change(within(dialog).getByLabelText("Target 1 (₹)"), { target: { value: "2750" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    expect(onEdit).toHaveBeenCalledWith("RELIANCE", expect.objectContaining({ target1: 2750, livePrice: 2612.35 }));
  });

  it("shows a designed empty state when there are no setups", () => {
    render(<TradeStrategyTable trades={[]} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "No trade setups yet" })).toBeInTheDocument();
  });
});

it("creates an NSE setup without inventing a price and retains failed input", async () => {
  const create = vi.fn().mockResolvedValue(false);
  render(<TradeStrategyTable trades={[]} onEdit={vi.fn()} onDelete={vi.fn()} onCreate={create} />);
  fireEvent.click(screen.getByRole("button", { name: "Add setup" }));
  const form = within(await screen.findByRole("dialog"));
  fireEvent.change(form.getByLabelText("Ticker"), { target: { value: "infy" } });
  form.getAllByRole("spinbutton").forEach((field,i) => fireEvent.change(field,{target:{value:[100,110,120,130,90,95][i]}}));
  fireEvent.click(form.getByText("Create setup"));
  expect(await form.findByRole("alert")).toHaveTextContent(/retry/i);
  expect(create).toHaveBeenCalledWith(expect.objectContaining({ticker:"INFY",livePrice:0,entryPrice:100}));
  expect(form.getByLabelText("Ticker")).toHaveValue("infy");
});
