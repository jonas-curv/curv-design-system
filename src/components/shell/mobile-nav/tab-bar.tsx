"use client";
import * as React from "react";
import { cn } from "../../../lib/cn";
import { MobileConnectionNotice, useConnectionStatus, useKeyboardInset, useScrollCollapse, useSoftwareKeyboard } from "./bar-state";
import { isDevelopment } from "./dev";
import { CloseIcon, MenuIcon, SearchIcon } from "./icons";
import { idPart } from "./id-part";
import { useIsomorphicLayoutEffect } from "../mobile-content/shared";
import type { MobileBreakpoint, MobileNavLinkProps, MobileNavRenderLink } from "./types";
import { useAppLink } from "../../../lib/app-link";

export interface MobileTabBarItem {
  id: string;
  /** Icon-only destination: the label is its accessible name. */
  label: string;
  icon: React.ReactNode;
  href: string;
  active?: boolean;
  /** Unread or pending count. Hidden when 0 or empty; numbers above 99 read 99+. */
  badge?: number | string;
  /** What assistive technology reads for the badge. Default "<n> unread" for a count, the text itself for a string. */
  badgeLabel?: (badge: number | string) => string;
}
/** Record mode: the hub's icon, a link back to the hub. */
export interface MobileTabBarLeading {
  label: string;
  icon: React.ReactNode;
  href: string;
}
/** Search mode: the pill becomes the field. */
export interface MobileTabBarSearch {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Accessible name of the field. */
  label: string;
  onClose: () => void;
  /** Accessible name of the close circle. Default "Close search". */
  closeLabel?: string;
}
export interface MobileTabBarProps {
  /** Already permission-filtered destinations, in the shared slot order: Home, work, report, inbox, then the menu. Up to 5
   *  including the menu button; extra items are dropped (a console warning says which, outside production). The active one is
   *  the black pill with its label; the others are icons. */
  items?: MobileTabBarItem[];
  renderLink?: MobileNavRenderLink<MobileTabBarItem>;
  /** @deprecated Search lives in `MobileHeader` (`onSearch`), not in the bar. Still shows the legacy 64px circle on the left when
   *  passed, so an app moving to the shared shell can drop it in its own time. */
  onSearch?: () => void;
  searchLabel?: string;
  /** Shows the hamburger as the last slot of the pill. The app opens `MobileMenu` (or `MobileMoreMenu`) from it and reports `menuOpen`. */
  onMenu?: () => void;
  menuOpen?: boolean;
  menuLabel?: string;
  /** `record` needs `action` and `search` needs `search`; without them the bar stays in `tabs` mode. */
  mode?: "tabs" | "record" | "search";
  /** mode "record": the left circle. */
  leading?: MobileTabBarLeading;
  /** mode "record": fills the pill (a composer and camera button, or one primary button). */
  action?: React.ReactNode;
  /** mode "search": the field and its close circle. */
  search?: MobileTabBarSearch;
  /** Shrink to the current destination (and the legacy search circle) while the page is read downwards. Default false: the shared bar keeps
   *  all five slots on screen. */
  collapseOnScroll?: boolean;
  /** Explicit read refresh, owned by the authenticated app router. Never replay writes. */
  onRefresh?: () => void;
  /** Hide the bar (a search surface or sheet is covering the page). The software keyboard hides it on its own. */
  hidden?: boolean;
  breakpoint?: MobileBreakpoint;
  className?: string;
}

const badgeText = (badge: MobileTabBarItem["badge"]) => {
  if (badge == null || badge === "" || badge === 0) return null;
  return typeof badge === "number" ? (badge > 99 ? "99+" : String(badge)) : badge;
};
const badgeDescription = (item: MobileTabBarItem) => {
  const badge = item.badge as number | string;
  if (item.badgeLabel) return item.badgeLabel(badge);
  return typeof badge === "number" ? `${badge} unread` : badge;
};
const tabLabels = { tabs: "Mobile navigation", record: "Record actions" } as const;
const CAP = 5;

/**
 * The one glass bar (docs/mobile.md rule 5): 64px tall, 12px from the edges, five slots in the same order in every OS. The
 * active slot is a black pill with its label; the other four are 24px icons. Three modes share one position: `tabs`, `record`
 * (hub circle, the page's one action) and `search` (the field, down where the thumb is). It hides behind the keyboard in
 * `tabs` mode and rides above it in the two modes that hold a field. Reserve its room with `--curv-mobile-dock-height`.
 */
export function MobileTabBar({ items = [], renderLink, onSearch, searchLabel = "Search", onMenu, menuOpen = false, menuLabel = "Menu", mode: requestedMode = "tabs", leading, action, search, collapseOnScroll = false, onRefresh, hidden = false, breakpoint = "md", className }: MobileTabBarProps) {
  const appLink = useAppLink();
  const uid = React.useId();
  const keyboard = useSoftwareKeyboard();
  const keyboardInset = useKeyboardInset();
  const [connection, dismissConnection] = useConnectionStatus();
  // A mode with nothing to show is the tab bar, not an empty pill.
  const mode = requestedMode === "search" && !search ? "tabs" : requestedMode === "record" && !action ? "tabs" : requestedMode;
  const cap = CAP - Number(Boolean(onMenu));
  const destinations = items.slice(0, cap);
  const dropped = mode === "tabs" ? items.slice(cap).map(item => item.label) : [];
  const droppedKey = dropped.join("\u0000");
  const compactId = (destinations.find(item => item.active) ?? destinations[0])?.id;
  const [scrolled, expand] = useScrollCollapse(collapseOnScroll && mode === "tabs" && destinations.length > 0);
  const collapsed = scrolled && !menuOpen;
  const lifted = mode !== "tabs" && keyboardInset > 0;
  // The label of the active slot is never cut: while the legacy search circle takes room, or when the slots could not keep 44px beside the
  // label, the bar goes back to equal icon-only slots (the label is still the accessible name, and the black pill still marks the page).
  const pill = React.useRef<HTMLDivElement>(null);
  const [crowded, setCrowded] = React.useState(false);
  const activeLabel = mode === "tabs" ? destinations.find(item => item.active && !menuOpen)?.label : undefined;
  const slotCount = destinations.length + Number(Boolean(onMenu));
  useIsomorphicLayoutEffect(() => {
    const element = pill.current;
    if (!element || mode !== "tabs") return;
    const measure = () => {
      const label = element.querySelector<HTMLElement>(".curv-mobile-tabbar-item[aria-current=\"page\"] .curv-mobile-tabbar-label");
      // 6px of padding each side of the pill; the active slot is its icon, 8px, the label and 12px each side; the others are 44px at the least.
      setCrowded(Boolean(label && label.scrollWidth > 0 && 24 + 8 + label.scrollWidth + 24 + (slotCount - 1) * 44 > element.clientWidth - 12));
    };
    measure();
    // The pill's own size, and the window's (a rotation or a browser that reports one and not the other).
    window.addEventListener("resize", measure);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(element);
    return () => { window.removeEventListener("resize", measure); observer?.disconnect(); };
  }, [mode, activeLabel, slotCount]);
  const tight = mode === "tabs" && (crowded || Boolean(onSearch));
  const field = React.useRef<HTMLInputElement>(null);
  const searchCircle = React.useRef<HTMLButtonElement>(null);
  const previousMode = React.useRef(mode);
  React.useEffect(() => {
    if (mode === "search") field.current?.focus();
    // Closing search unmounts the field the person was typing in. If focus fell to the page, put it on the circle that opens search.
    else if (previousMode.current === "search" && mode === "tabs") {
      const focused = document.activeElement;
      if (!focused || focused === document.body || !focused.isConnected) searchCircle.current?.focus();
    }
    previousMode.current = mode;
  }, [mode]);
  React.useEffect(() => {
    if (droppedKey && isDevelopment()) console.warn(`MobileTabBar shows at most ${CAP} items including the menu button. Dropped: ${droppedKey.split("\u0000").map(label => `"${label}"`).join(", ")}.`);
  }, [droppedKey]);

  const link = (item: MobileTabBarItem, props: MobileNavLinkProps) => renderLink ? renderLink(item, props) : appLink ? appLink(props) : <a {...props} />;
  const renderItem = (item: MobileTabBarItem) => {
    const badge = badgeText(item.badge);
    const badgeId = badge ? `${uid}-badge-${idPart(item.id)}` : undefined;
    const compact = collapsed && item.id === compactId;
    const current = Boolean(item.active) && !menuOpen;
    return <React.Fragment key={item.id}>{link(item, {
      href: item.href,
      className: "curv-mobile-tabbar-item",
      "aria-label": item.label,
      "aria-current": current ? "page" : undefined,
      "aria-describedby": badgeId,
      "data-compact": compact ? "true" : undefined,
      children: <>
        {/* The badge lives in the icon's box, so it sits on the icon's corner in the full bar and the shrunken one alike and never reaches the label. */}
        <span className="curv-mobile-tabbar-icon" aria-hidden="true">{item.icon}{badge && <span className="curv-mobile-tabbar-badge" aria-hidden="true">{badge}</span>}</span>
        {(current || compact) && <span className="curv-mobile-tabbar-label" aria-hidden="true">{item.label}</span>}
        {badge && <span id={badgeId} className="curv-mobile-nav-sr">{badgeDescription(item)}</span>}
      </>,
    })}</React.Fragment>;
  };
  // A tap on the shrunken pill brings the full bar back instead of navigating.
  const restore = collapsed ? (event: React.MouseEvent) => { event.preventDefault(); event.stopPropagation(); expand(); } : undefined;
  const restoreOnKeyboardFocus = collapsed ? (event: React.FocusEvent) => { if (event.target.matches(":focus-visible")) expand(); } : undefined;

  // Search mode holds a `role="search"` landmark, so it is a plain container: landmarks do not nest.
  const Root = mode === "search" ? "div" : "nav";
  return <Root
    aria-label={mode === "search" ? undefined : tabLabels[mode]}
    className={cn("curv-mobile-tabbar curv-mobile-only", className)}
    data-breakpoint={breakpoint}
    data-mode={mode}
    data-collapsed={collapsed || undefined}
    data-tight={tight || undefined}
    data-lifted={lifted || undefined}
    style={lifted ? { "--curv-mobile-keyboard-inset": `${keyboardInset}px` } as React.CSSProperties : undefined}
    hidden={hidden || (keyboard && mode === "tabs")}
    onFocusCapture={restoreOnKeyboardFocus}
  >
    <MobileConnectionNotice connection={connection} onRefresh={onRefresh} onDismiss={dismissConnection} />
    <div className="curv-mobile-tabbar-row">
      {mode === "tabs" && onSearch && <button ref={searchCircle} type="button" className="curv-mobile-tabbar-circle curv-mobile-tabbar-glass" aria-label={searchLabel} onClick={onSearch}><SearchIcon /></button>}
      {mode === "record" && leading && <>{link({ id: "leading", ...leading }, {
        href: leading.href,
        className: "curv-mobile-tabbar-circle curv-mobile-tabbar-glass",
        "aria-label": leading.label,
        children: <span className="curv-mobile-tabbar-icon" aria-hidden="true">{leading.icon}</span>,
      })}</>}
      {mode === "tabs" && <div ref={pill} className="curv-mobile-tabbar-pill curv-mobile-tabbar-glass" onClickCapture={restore}>
        {destinations.map(renderItem)}
        {onMenu && <button type="button" className="curv-mobile-tabbar-item" aria-label={menuLabel} aria-expanded={menuOpen} aria-haspopup="dialog" onClick={onMenu}><span className="curv-mobile-tabbar-icon" aria-hidden="true"><MenuIcon /></span></button>}
      </div>}
      {mode === "record" && <div className="curv-mobile-tabbar-pill curv-mobile-tabbar-glass"><div className="curv-mobile-tabbar-action">{action}</div></div>}
      {mode === "search" && search && <>
        <form role="search" aria-label={search.label} className="curv-mobile-tabbar-pill curv-mobile-tabbar-glass curv-mobile-tabbar-search" onSubmit={event => event.preventDefault()}>
          <SearchIcon />
          <input
            ref={field}
            type="search"
            aria-label={search.label}
            placeholder={search.placeholder}
            value={search.value}
            onChange={event => search.onChange(event.target.value)}
            onKeyDown={event => { if (event.key === "Escape") search.onClose(); }}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
        </form>
        <button type="button" className="curv-mobile-tabbar-circle curv-mobile-tabbar-glass" aria-label={search.closeLabel ?? "Close search"} onClick={search.onClose}><CloseIcon /></button>
      </>}
    </div>
  </Root>;
}
