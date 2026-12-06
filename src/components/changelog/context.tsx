"use client";

import * as React from "react";

export interface ChangelogLinkProps {
  href: string;
  scroll?: boolean;
  className?: string;
  children?: React.ReactNode;
}

export interface ChangelogContextValue {
  /** Client-side navigation to a changelog URL (filters, selection, day). */
  navigate: (href: string) => void;
  /**
   * Update the URL without a server round trip (selecting a row only changes `c`, and the page already holds the
   * entry). Pass `(href) => window.history.replaceState(null, "", href)`, which Next.js syncs into its router.
   */
  replace: (href: string) => void;
  /** The app's link component (next/link), for plain links. */
  Link: React.ComponentType<ChangelogLinkProps>;
}

const DefaultLink: React.ComponentType<ChangelogLinkProps> = ({ scroll, ...rest }) => {
  void scroll;
  return <a {...rest} />;
};

const defaults: ChangelogContextValue = {
  navigate: (href) => window.location.assign(href),
  replace: (href) => window.history.replaceState(null, "", href),
  Link: DefaultLink,
};

const ChangelogContext = React.createContext<ChangelogContextValue>(defaults);

/**
 * Injects the app's navigation so the kit imports nothing from next/*:
 * `<ChangelogProvider navigate={(href) => router.push(href, { scroll: false })} Link={NextLink}>`.
 * All are optional: without them filters do full page loads and selecting a row uses history.replaceState.
 */
export function ChangelogProvider({
  navigate,
  replace,
  Link,
  children,
}: {
  navigate?: ChangelogContextValue["navigate"];
  replace?: ChangelogContextValue["replace"];
  Link?: ChangelogContextValue["Link"];
  children: React.ReactNode;
}) {
  const value = React.useMemo(
    () => ({ navigate: navigate ?? defaults.navigate, replace: replace ?? defaults.replace, Link: Link ?? defaults.Link }),
    [navigate, replace, Link],
  );
  return <ChangelogContext.Provider value={value}>{children}</ChangelogContext.Provider>;
}

export function useChangelog(): ChangelogContextValue {
  return React.useContext(ChangelogContext);
}

const NowContext = React.createContext<Date | null>(null);

/** One clock for the page: starts at the server's `now` (so hydration matches), then ticks every minute. */
export function useChangelogClock(initialIso: string): Date {
  const [now, setNow] = React.useState(() => new Date(initialIso));
  React.useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

export const ChangelogNow = NowContext.Provider;

export function useNow(): Date {
  return React.useContext(NowContext) ?? new Date();
}
