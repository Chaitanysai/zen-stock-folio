import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** A single native scroll surface for touch, keyboard, wheel and pointer users. */
export default function ColumnScroller({ label, className = "", children }: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const region = useRef<HTMLDivElement>(null);
  const id = useId();
  const [edges, setEdges] = useState({ left: false, right: false });
  useEffect(() => {
    const el = region.current!;
    const measure = () => {
      const left = el.scrollLeft > 1;
      const right = el.scrollWidth - el.clientWidth - el.scrollLeft > 1;
      setEdges(prev => prev.left === left && prev.right === right ? prev : { left, right });
    };
    measure();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    observer?.observe(el);
    const table = el.querySelector("table");
    if (table) observer?.observe(table);
    el.addEventListener("scroll", measure);
    return () => {
      observer?.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, []);
  const move = (direction: number) => {
    const el = region.current!;
    el.scrollLeft += direction * el.clientWidth * 0.65;
  };
  return <div className={"c2-table-frame " + className}>
    {(edges.left || edges.right) && <div className="c2-column-controls">
      <span>Scroll for more columns</span>
      <button type="button" aria-label="Previous columns" aria-controls={id} disabled={!edges.left}
        onClick={() => move(-1)}><ChevronLeft size={18} aria-hidden /></button>
      <button type="button" aria-label="Next columns" aria-controls={id} disabled={!edges.right}
        onClick={() => move(1)}><ChevronRight size={18} aria-hidden /></button>
    </div>}
    <div className="c2-column-scroll" ref={region} id={id} tabIndex={0} role="region" aria-label={label}
      onKeyDown={event => {
        if (event.target !== event.currentTarget || event.altKey || event.metaKey || event.ctrlKey) return;
        const el = event.currentTarget;
        switch (event.key) {
          case "Home": el.scrollLeft = 0; break;
          case "End": el.scrollLeft = el.scrollWidth; break;
          case "ArrowLeft": move(-1); break;
          case "ArrowRight": move(1); break;
          default: return;
        }
        event.preventDefault();
      }}>{children}</div>
  </div>;
}
