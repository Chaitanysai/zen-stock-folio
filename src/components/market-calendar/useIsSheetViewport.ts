import { useEffect, useState } from "react";
/** The widest viewport that still presents the detail as a bottom sheet. */
export const SHEET_MAX_WIDTH = 1024;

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
