/**
 * The nearest ancestor that scrolls the page, or null when the window does (body and html count as the window).
 * Takes `getComputedStyle` so it stays testable without a browser.
 */
export function findScrollParent(
  el: Element | null,
  getStyle: (el: Element) => { overflowY: string },
): Element | null {
  for (let p = el?.parentElement ?? null; p; p = p.parentElement) {
    const tag = p.tagName;
    if (tag === "BODY" || tag === "HTML") return null;
    if (/^(auto|scroll|overlay)$/.test(getStyle(p).overflowY)) return p;
  }
  return null;
}
