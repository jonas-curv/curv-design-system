"use client";

import * as React from "react";

/** What the app's link is given: pass it all on. */
export type AppLinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children?: React.ReactNode };
export type AppRenderLink = (props: AppLinkProps) => React.ReactElement;

// The main and the mobile entry are bundled apart, so the one context is shared by name.
const KEY = Symbol.for("curvgroup.design-system.app-link");
const shared = globalThis as { [KEY]?: React.Context<AppRenderLink | undefined> };
const context = () => (shared[KEY] ??= React.createContext<AppRenderLink | undefined>(undefined));

/**
 * LinkProvider: says once, in a client file at the top of the app, how every link of the library is drawn. A page then
 * passes no `renderLink`, which a server page cannot do: it may not hand a function to a browser component.
 */
export function LinkProvider({ renderLink, children }: { renderLink: AppRenderLink; children: React.ReactNode }) {
  const { Provider } = context();
  return <Provider value={renderLink}>{children}</Provider>;
}

/** The app's link, or undefined for a plain `<a>`. A part's own `renderLink` comes before it. */
export const useAppLink = (): AppRenderLink | undefined => React.useContext(context());

/** One link of a part's own: the app's, or a plain `<a>`. */
export function AppLink(props: AppLinkProps) {
  const draw = useAppLink();
  return draw ? draw(props) : <a {...props} />;
}
