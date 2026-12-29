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

export interface NumberPartProps extends React.HTMLAttributes<HTMLDivElement> {
  /** `false`: everything inside keeps its usual size on every screen, popups too. */
  grows?: boolean;
}

/**
 * NumberPart: a page's own table or card, as large as the shared number parts beside
 * it. They all grow together on a 27 inch screen; the shared ones do so by themselves.
 */
export function NumberPart({ grows = true, ...props }: NumberPartProps) {
  const still = React.useContext(PlaceContext) === "still" || !grows;
  return (
    <PlaceContext.Provider value={still ? "still" : "part"}>
      <div {...props} {...(!still && GROWS)} />
    </PlaceContext.Provider>
  );
}
