/**
 * Changelog kit entry: types, pure helpers and the page every Curv OS renders for its shipped changes.
 *
 * Standalone like the home entry: no next/*, React and the design-system dependencies only. The types and
 * helpers (parseCommitMessage, createAuthorResolver, parseChangelogQuery, queryChangelog, ...) are
 * server-safe; the components live in ./changelog-client.js, which carries "use client", so both halves
 * import from here in a server page or a client component alike. Navigation is injected by the app through
 * <ChangelogProvider>. See docs/changelog.md.
 */
export * from "./changelog/index";
export {
  ChangelogPage,
  ChangelogProvider,
  ChangelogSkeleton,
  type ChangelogPageProps,
  type ChangelogLinkProps,
  type ChangelogContextValue,
} from "./changelog-client.js";
