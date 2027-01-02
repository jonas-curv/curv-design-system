import * as React from "react";

const PHONE = "(max-width: 639px)";
/** The width as it is this moment. */
export const isPhone = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(PHONE).matches;
function watch(changed: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

/** Below `sm`, for what classes cannot do: another part, not another size. False on the server. */
export const usePhone = (): boolean => React.useSyncExternalStore(watch, isPhone, () => false);

const never = () => () => {};
/** False on the server and while its markup is being hydrated, when the width is not known yet. */
export const useHydrated = (): boolean => React.useSyncExternalStore(never, () => true, () => false);

const NARROW = "(max-width: 767px)";
const isNarrow = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(NARROW).matches;
function watchNarrow(changed: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

const TABLET = "(min-width: 768px) and (max-width: 1023.98px)";
const watchTablet = (changed: () => void) => {
  const query = window.matchMedia?.(TABLET);
  query?.addEventListener?.("change", changed);
  return () => query?.removeEventListener?.("change", changed);
};
const isTablet = () => window.matchMedia?.(TABLET).matches ?? false;
/** From 768 to 1023. False on the server and in the first paint: what must look right then is drawn by CSS. */
export const useTablet = (): boolean => React.useSyncExternalStore(watchTablet, isTablet, () => false);

/** Below `md` (768): below a tablet. False on the server. */
export const useBelowTablet = (): boolean => React.useSyncExternalStore(watchNarrow, isNarrow, () => false);
