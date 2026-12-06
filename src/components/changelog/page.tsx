"use client";

import * as React from "react";
import { Button } from "../button";
import { Drawer } from "../drawer";
import { PageContainer } from "../shell/page-container";
import { Tooltip, TooltipProvider } from "../tooltip";
import { changelogHref, CHANGELOG_PAGE_SIZE } from "../../changelog/query";
import { changelogPaneCookie, readChangelogPane, type ChangelogPane } from "../../changelog/pane";
import { findScrollParent } from "../../changelog/scroll-parent";
import type { ChangelogEntry, ChangelogGrouping, ChangelogQuery, ChangelogView } from "../../changelog/types";
import { ActivityChart } from "./activity";
import { ChangelogNow, useChangelog, useChangelogClock } from "./context";
import { ChangelogDetail } from "./detail";
import { ChangelogList } from "./list";
import { PanelRightCloseIcon } from "./marks";
import { ChangelogToolbar, type Patch } from "./toolbar";

// The detail pane sits beside the list once the PAGE (not the window) is this wide: the content width at a
// 1920px window with the standard 240px sidebar is about 1617px, so a docked panel or a wider sidebar tips the
// page into the Drawer. Keep in step with the `@min-[1600px]/page` classes below and in the toolbar.
const PANE_MIN_WIDTH = 1600;

function useWide(ref: React.RefObject<HTMLElement | null>): boolean {
  const [wide, setWide] = React.useState(false);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWide(el.clientWidth >= PANE_MIN_WIDTH);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return wide;
}

export interface ChangelogPageProps {
  view: ChangelogView;
  query: ChangelogQuery;
  /** The route, e.g. "/changelog". Every filter link is built from it. */
  basePath: string;
  /** ISO time of the reader's previous visit: draws the "Last visit" divider. */
  lastSeenAt?: string;
  /** Business time zone for clock times. Default America/New_York. */
  timeZone?: string;
  /**
   * The detail pane as the reader left it: `parseChangelogPane(cookies().get(CHANGELOG_PANE_COOKIE)?.value)`. Pass it
   * so a hidden pane is never drawn on load; without it the page reads the cookie once it mounts.
   */
  pane?: ChangelogPane;
}

/** The whole page: chart card, list card (toolbar as its header) and detail pane. Props are serializable, so a server page passes them straight in. */
export function ChangelogPage({ view, query, basePath, lastSeenAt, timeZone, pane }: ChangelogPageProps) {
  const { navigate, replace } = useChangelog();
  const now = useChangelogClock(view.now);
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const wide = useWide(bodyRef);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  // The reader can hide the side pane to give the list the whole page; a row then opens the Drawer, as on a narrower page.
  const [paneHidden, setPaneHidden] = React.useState(pane === "hidden");
  React.useLayoutEffect(() => {
    if (pane === undefined) setPaneHidden(readChangelogPane(document.cookie) === "hidden");
  }, [pane]);
  const showPane = (show: boolean) => {
    setPaneHidden(!show);
    document.cookie = changelogPaneCookie(show ? "shown" : "hidden");
  };
  const docked = wide && !paneHidden;
  const [picked, setPicked] = React.useState<string | null>(null);
  const toolbarRef = React.useRef<HTMLDivElement>(null);
  // The divider marks where the reader left off when they ARRIVED. The app marks the page seen right after it
  // reads lastSeenAt, so every later server render (a filter click) carries the new time: keep whatever the first render
  // received (none included: a first-time visitor has no divider) for the life of the mounted page. A different
  // basePath starts over.
  const seen = React.useRef<{ basePath: string; at: string | undefined }>({ basePath, at: lastSeenAt });
  if (seen.current.basePath !== basePath) seen.current = { basePath, at: lastSeenAt };
  const [toolbarH, setToolbarH] = React.useState(52);
  // Sticky `top` is relative to the scroll container. When the page scrolls inside an element that already starts
  // below the app top bar, the offset is 0; when the window scrolls, the top bar's height applies.
  const [topAuto, setTopAuto] = React.useState<string | undefined>(undefined);
  React.useLayoutEffect(() => {
    const check = () => setTopAuto(findScrollParent(toolbarRef.current, (e) => getComputedStyle(e)) ? "0px" : undefined);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // A new view (a filter, a page) starts from its own selection; picking a row alone does not make one.
  React.useEffect(() => setPicked(null), [view]);
  React.useEffect(() => {
    const el = toolbarRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setToolbarH(el.offsetHeight));
    ro.observe(el);
    setToolbarH(el.offsetHeight);
    return () => ro.disconnect();
  }, []);

  // Day / Week / Month is client state: instant, no server round trip. The URL follows through `replace`, and every
  // later href carries it. A different `by` arriving from the server (back button) wins.
  const [by, setBy] = React.useState<ChangelogGrouping>(query.by ?? "day");
  React.useEffect(() => setBy(query.by ?? "day"), [query.by]);

  const go = (patch: Patch) => navigate(changelogHref(basePath, query, { show: CHANGELOG_PAGE_SIZE, by, ...patch }));
  const changeBy = (next: ChangelogGrouping) => {
    setBy(next);
    replace(changelogHref(basePath, query, { by: next, selected: picked ? picked.slice(0, 7) : query.selected }));
  };

  const selectedHash = picked ?? view.selected?.hash ?? null;
  const entry: ChangelogEntry | null =
    view.groups.flatMap((g) => g.entries).find((e) => e.hash === selectedHash) ?? view.selected;

  const pick = (e: ChangelogEntry) => {
    setPicked(e.hash);
    if (!docked) setDrawerOpen(true);
    replace(changelogHref(basePath, query, { by, selected: e.hash.slice(0, 7) }));
  };

  return (
    <ChangelogNow value={now}>
      <TooltipProvider>
        <PageContainer bleed style={{ ["--changelog-toolbar-h" as string]: `${toolbarH}px`, ["--changelog-top-auto" as string]: topAuto }}>
          <div ref={bodyRef} className="@container/page flex flex-col gap-4">
            <ActivityChart view={view} query={query} by={by} onBy={changeBy} go={go} />
            <div className="flex items-start gap-5">
              <div className="@container/list min-w-0 flex-1">
                <ChangelogList
                  view={view}
                  query={{ ...query, by }}
                  basePath={basePath}
                  selectedHash={selectedHash}
                  lastSeenAt={seen.current.at}
                  timeZone={timeZone}
                  onPick={pick}
                  header={
                    <div
                      ref={toolbarRef}
                      className="sticky top-[var(--changelog-top,var(--changelog-top-auto,calc(3.5rem_+_env(safe-area-inset-top))))] z-20 border-b border-border bg-card px-3 py-2.5"
                    >
                      <ChangelogToolbar view={view} query={query} go={go} onShowPane={entry && paneHidden ? () => showPane(true) : undefined} />
                    </div>
                  }
                />
              </div>
              {entry && !paneHidden && (
                <aside
                  aria-label="Change detail"
                  className="sticky top-[calc(var(--changelog-top,var(--changelog-top-auto,calc(3.5rem_+_env(safe-area-inset-top))))+16px)] hidden max-h-[calc(100dvh_-_var(--changelog-top,var(--changelog-top-auto,calc(3.5rem_+_env(safe-area-inset-top))))_-_32px)] w-[600px] shrink-0 overflow-y-auto overscroll-contain rounded-xl bg-card p-6 shadow-card @min-[1600px]/page:block"
                >
                  <div className="absolute right-4 top-4">
                    <Tooltip content="Hide details">
                      <Button variant="ghost" size="icon" aria-label="Hide details" onClick={() => showPane(false)} className="text-muted-foreground sm:size-8">
                        <PanelRightCloseIcon />
                      </Button>
                    </Tooltip>
                  </div>
                  <ChangelogDetail entry={entry} timeZone={timeZone} />
                </aside>
              )}
            </div>
          </div>
          {entry && !docked && (
            <Drawer open={drawerOpen} onOpenChange={setDrawerOpen} title={<span className="proportional-nums">{entry.title}</span>} className="w-[30rem]">
              <ChangelogDetail entry={entry} timeZone={timeZone} showType hideTitle />
            </Drawer>
          )}
        </PageContainer>
      </TooltipProvider>
    </ChangelogNow>
  );
}
