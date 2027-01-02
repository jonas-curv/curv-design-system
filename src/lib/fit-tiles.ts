import * as React from "react";

// A figure is never cut and never touches the next one. The CSS picks the columns by the container's width; only the
// figures themselves say whether they fit, so they are measured (`data-fit`) and the row goes to fewer columns.

const useLayout = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/** Fewer columns than `base`, still wide enough for `need`. Rows come out even, or 2 or 3 across. */
export function fittingColumns(width: number, need: number, count: number, base: number): number {
  for (let columns = base - 1; columns > 1; columns--) {
    if (width / columns >= need && (count % columns === 0 || (count > 4 && columns <= 3))) return columns;
  }
  return 1;
}

/** The widest figure inside, with the room a tile needs around it. */
function widest(root: HTMLElement, inset: number): number {
  let need = 0;
  for (const figure of root.querySelectorAll<HTMLElement>("[data-fit], .text-figure:not([data-fit] *)")) need = Math.max(need, figure.offsetWidth + Number(figure.dataset.fit || 0) + inset);
  return need;
}

/** Shares beside their figures (`data-share`) stay there only if every one fits: otherwise all go under. */
function alignShares(root: HTMLElement) {
  delete root.dataset.shareUnder;
  for (const share of root.querySelectorAll<HTMLElement>("[data-share]")) {
    const figure = share.parentElement?.firstElementChild as HTMLElement | null;
    if (figure && share.offsetHeight && share.offsetTop >= figure.offsetTop + figure.offsetHeight) root.dataset.shareUnder = "";
  }
}

/**
 * Keeps a row of tiles whole. `kind` "grid" is a grid whose CSS already names the columns; "row" is a flex row that
 * becomes a grid when a figure does not fit (`data-fitted`).
 */
export function useFitTiles<T extends HTMLElement>(ref: React.RefObject<T | null>, kind: "grid" | "row", inset = 32) {
  useLayout(() => {
    const root = ref.current;
    if (!root) return;
    let seen = -1;
    const fit = () => {
      root.style.gridTemplateColumns = "";
      delete root.dataset.shareUnder;
      if (kind === "row") delete root.dataset.fitted;
      seen = root.clientWidth;
      const count = root.children.length;
      const need = widest(root, inset);
      if (!seen || !need || count < 2) return;
      const style = window.getComputedStyle(root);
      let base = count;
      if (kind === "grid") base = style.gridTemplateColumns.split(" ").filter(Boolean).length || count;
      else if (style.flexDirection === "column") return;
      if (base < 2 || need <= seen / base) return;
      if (kind === "row") root.dataset.fitted = "";
      root.style.gridTemplateColumns = `repeat(${fittingColumns(seen, need, count, base)}, minmax(0, 1fr))`;
    };
    const both = () => { fit(); alignShares(root); };
    both();
    if (typeof ResizeObserver === "undefined") return;
    // Only a new width: the fit itself changes the height.
    const observer = new ResizeObserver(() => { if (root.clientWidth !== seen) both(); });
    observer.observe(root);
    return () => observer.disconnect();
  });
}
