# Curv design system

The shared look for every Curv OS app: components, theme tokens, lint rules and skills. This repository, `jonas-curv/curv-design-system`, is the live one. `curv-group/curv-design-system` is an old copy that stopped at 0.3.0.

## How we work

- **Finish the job.** Take it through to merged, released and checked in an app. Decide routine things yourself. Ask only when the answer changes what the business gets, or the step can't be undone.
- **Explain it simply.** Many people here aren't engineers. Say what changed, what you checked and what's left, in plain words. Add a sentence on why when it teaches something about building good software.
- **Show UI work.** Whole screens, before and after, side by side, on a design canvas if your tool has one. Minimal explainer text, in the interface and around it.
- **Keep it small.** Change what was asked, and reuse the component or query that already owns the job. Second copies are how two pages end up showing different numbers.
- **Share the repo.** Others work here in parallel. Check open PRs and `main` for the same work, use your own worktree from `origin/main`, and leave their edits alone.
- **Newest word wins.** The person's request beats old plans, specs and memories. If it conflicts with "What must stay true", say so and ask before acting.

## What must stay true

- **A change here reaches every app.** Say which components and screens it touches, and check it in light and dark, on desktop and at 375px.
- **[docs/design-system.md](docs/design-system.md) is the source of truth.** Read the part you need before building UI, and update it with the change.
- **Tokens only.** Colors, type sizes and radii come from `theme.css`. When a shared component lacks a variant, add it here rather than forking it in an app.
- **Apps never edit their copy.** They hold a built release in `vendor/curv-design-system/`. Change it here, merge, then vendor from `main`, so the next release can't undo someone's work.

## Commands

- Showcase: `npm run dev`, then http://localhost:6006.
- Check: `npm run typecheck`, `npm run lint:changed`, `npm test`. GitHub runs these and the showcase build on every PR.
- Release: bump `version` in `package.json`, merge on green with `gh pr merge <N> --merge`, then `npm run vendor -- /path/to/app` from a clean `main` for each app the request names. First check that the `sourceCommit` in the app's `vendor/curv-design-system/source.json` is on `main`; if it isn't, merge that work first or you will undo it. `bash scripts/vendor.sh --check /path/to/app` shows whether an app's copy was edited. Steps: [consuming in an OS](docs/consuming-in-an-os.md).

Commit as the person directing the session, with your co-author line. Never force-push or rewrite `main`.
