"use client";

import * as React from "react";

/** Where a component stands: on the page, in a number part, or in a place that keeps one size. */
type Place = "page" | "part" | "still";
const PlaceContext = React.createContext<Place>("page");

/** What theme.css enlarges on a very wide screen. A part inside a part is not enlarged again. */
const GROWS = { "data-number-part": "" } as const;

/** Around the outer element of a shared part, or of its popup, which is drawn at the end of the page. */
export function Grows({ children }: { children: React.ReactElement }) {
  if (React.useContext(PlaceContext) === "still") return children;
  return <PlaceContext.Provider value="part">{React.cloneElement(children, GROWS)}</PlaceContext.Provider>;
}

/** For a popup that any page uses: it is as large as the part it opens from. */
export function usePopupSize() {
  return React.useContext(PlaceContext) === "part" ? GROWS : undefined;
}

/**
 * NumberPart: a page's own table or card, as large as the shared number parts beside
 * it. They all grow together on a 27 inch screen; the shared ones do so by themselves.
 */
export function NumberPart(props: React.HTMLAttributes<HTMLDivElement>) {
  const still = React.useContext(PlaceContext) === "still";
  return (
    <PlaceContext.Provider value={still ? "still" : "part"}>
      <div {...props} {...(!still && GROWS)} />
    </PlaceContext.Provider>
  );
}

/**
 * UsualSize: the number parts inside keep one size on every screen, and so do their
 * popups. It adds no element. Around a page that has no room for larger parts, or
 * around what a drawer of your own holds; the shared `Drawer` and `Dialog` have it.
 */
export function UsualSize({ children }: { children?: React.ReactNode }) {
  return <PlaceContext.Provider value="still">{children}</PlaceContext.Provider>;
}
