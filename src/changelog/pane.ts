/**
 * Whether the reader hid the detail pane. The page keeps the choice in this cookie, so an app that reads it on the
 * server (`parseChangelogPane(cookies().get(CHANGELOG_PANE_COOKIE)?.value)`, passed as `pane`) renders the page as the
 * reader left it, with no pane flashing in and out on load.
 */
export const CHANGELOG_PANE_COOKIE = "changelog_pane";

export type ChangelogPane = "shown" | "hidden";

export const parseChangelogPane = (value: string | null | undefined): ChangelogPane => (value === "hidden" ? "hidden" : "shown");

/** The `document.cookie` assignment for a choice: hidden is kept for a year, shown clears the cookie. */
export const changelogPaneCookie = (pane: ChangelogPane): string =>
  pane === "hidden"
    ? `${CHANGELOG_PANE_COOKIE}=hidden; Path=/; Max-Age=31536000; SameSite=Lax`
    : `${CHANGELOG_PANE_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;

/** The choice from a `document.cookie` string. */
export const readChangelogPane = (cookie: string): ChangelogPane =>
  parseChangelogPane(cookie.split(/;\s*/).find((c) => c.startsWith(`${CHANGELOG_PANE_COOKIE}=`))?.slice(CHANGELOG_PANE_COOKIE.length + 1));
