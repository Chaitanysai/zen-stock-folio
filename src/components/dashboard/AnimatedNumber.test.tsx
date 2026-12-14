import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OdometerInr } from "./AnimatedNumber";

describe("OdometerInr", () => {
  it("renders a stable formatted amount without animated digit tracks", () => {
    const { container } = render(<OdometerInr value={1250} />);
    expect(container.textContent).toBe("+₹1,250");
    expect(container.querySelector(".zf-odo-row")).not.toBeInTheDocument();
  });

  it("updates values and preserves negative signs", () => {
    const { container, rerender } = render(<OdometerInr value={1250} />);
    expect(container.firstElementChild).not.toHaveAttribute("data-updated");
    const original = container.firstElementChild;
    rerender(<OdometerInr value={-480} />);
    expect(container.firstElementChild).toBe(original);
    expect(original).toHaveAttribute("data-updated", "true");
    expect(container.textContent).toBe("−₹480");
  });

  it("supports custom formatting", () => {
    const format = (value: number) => `${value.toFixed(2)} INR`;
    const { container } = render(<OdometerInr value={12.5} format={format} />);
    expect(container.textContent).toBe("12.50 INR");
  });
});
