/**
 * The mobile frame for the session detail.
 *
 * At narrow widths the detail is a bottom sheet rather than a panel beside the
 * grid, because there is no "beside" — a 268px column next to a seven-column
 * month grid would leave the grid unreadable.
 *
 * It is deliberately a *frame* and not a second implementation. It renders
 * whatever it is given, inside the dashboard's existing drawer, and the caller
 * passes the same `SessionDetail` it renders on desktop. Two separate detail
 * components would be two places for a figure to be stated differently, and the
 * one thing this feature cannot afford is the mobile panel disagreeing with the
 * desktop one about what a day's change was.
 *
 * Presence is decided by the viewport, not by the caller, so the caller does not
 * have to know the breakpoint — but note that "decided from the viewport" means
 * this component renders *nothing at all* above the breakpoint, including
 * nothing that a screen reader on a desktop would announce twice.
 */

import { useEffect, useState, type ReactNode } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";

/** The widest viewport that still presents the detail as a bottom sheet. */
export const SHEET_MAX_WIDTH = 1024;

export interface MobileDetailSheetProps {
  open: boolean;
  onClose: () => void;
  /** Announced as the sheet's title. */
  title?: string;
  children: ReactNode;
}

/**
 * Whether the bottom sheet is the current surface.
 *
 * Exported so a test can drive it rather than depend on a live viewport, and so
 * the desktop branch is provably a different branch rather than a CSS class.
 */
export const isSheetViewport = (width: number): boolean => width <= SHEET_MAX_WIDTH;

/**
 * Whether the current viewport is a sheet viewport.
 *
 * Starts `false` and only flips after the effect has read the real viewport, so
 * the first render on a desktop never mounts the sheet. That direction matters:
 * the drawer is a modal, and mounting one for a frame would make the rest of the
 * page inert on a device that is never going to show it.
 */
export const useIsSheetViewport = (): boolean => {
  const [isSheet, setIsSheet] = useState(false);

  useEffect(() => {
    const query = `(max-width: ${SHEET_MAX_WIDTH}px)`;
    const mql = window.matchMedia?.(query);
    const read = () => setIsSheet(isSheetViewport(window.innerWidth));
    read();
    if (!mql) {
      // No matchMedia: fall back to the resize event alone rather than assuming
      // a viewport, so an old browser still gets a surface that follows the size.
      window.addEventListener("resize", read);
      return () => window.removeEventListener("resize", read);
    }
    mql.addEventListener("change", read);
    return () => mql.removeEventListener("change", read);
  }, []);

  return isSheet;
};

export const MobileDetailSheet = ({ open, onClose, title, children }: MobileDetailSheetProps) => {
  const isSheet = useIsSheetViewport();
  // Two independent reasons to render nothing: nothing is selected, or nothing
  // would be visible. The second is not a styling concern — the drawer is a
  // modal, so mounting it at a desktop width would apply `aria-hidden` and
  // `pointer-events: none` to the grid and controls behind it.
  if (!open || !isSheet) return null;

  return (
    <div className="zf-mc-sheet" data-surface="sheet">
      <Drawer open onOpenChange={(next) => { if (!next) onClose(); }}>
        <DrawerContent className="zf-mc-sheet-content">
          {/* The handle is decorative: it signals "drag me" and is not a control. */}
          <div className="zf-mc-sheet-handle" aria-hidden="true" />
          <DrawerTitle className="zf-mc-sr-only">{title ? `${title} session` : "Session detail"}</DrawerTitle>
          <DrawerDescription className="zf-mc-sr-only">
            The previous session's close, this session's close, the point and percentage change,
            and how the day was classified.
          </DrawerDescription>
          <div className="zf-mc-sheet-body">{children}</div>
        </DrawerContent>
      </Drawer>
    </div>
  );
};

export default MobileDetailSheet;
