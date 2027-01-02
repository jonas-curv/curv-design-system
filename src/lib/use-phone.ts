import * as React from "react";

const PHONE = "(max-width: 639px)";
const now = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(PHONE).matches;
function watch(changed: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

/** Below `sm`, for what classes cannot do: another part, not another size. False on the server. */
export const usePhone = (): boolean => React.useSyncExternalStore(watch, now, () => false);

const never = () => () => {};
/** False on the server and while its markup is being hydrated, when the width is not known yet. */
export const useHydrated = (): boolean => React.useSyncExternalStore(never, () => true, () => false);
