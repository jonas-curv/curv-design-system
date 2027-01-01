# How consistency actually works

> The canonical answer to "if I change a component here, does it really update
> every OS?" and "do we need to keep running an agent to keep things consistent?"

Short version: **a change reaches an app when its release is vendored in; keeping *new* work on-system
is enforced in layers — and the top layer is a skill that loads itself, not a
person babysitting an agent.**

---

## Two different questions, two different answers

People conflate these. Separate them and it's clear.

### 1. "I changed a component. Do all the OS's get it?" → Yes, once the release is vendored in.

Once an OS **imports** a component (`import { Button } from "@curvgroup/design-system"`),
a change here reaches it in four steps:

1. Change the component, merge to `main`.
2. Bump the version (semver: patch/minor for restyles, major for breaking API).
3. Vendor the release into each app from `main` with `npm run vendor -- /path/to/app`.
   That also refreshes the rules and skills the app's builders read.
4. Each app's checks run on that PR, and it merges on green.

You changed it in **one place**, and every app gets the same release. Nothing
updates on its own: an app keeps its copy until someone vendors the new one.

> The nuance: semver is about the **API**, not the look. A pure restyle is
> "non-breaking", but it changes the look of every app that takes the release.
> That's the point — but it means restyle discipline matters (verify in-browser,
> review before releasing).

### 2. "Does *new* work actually build on the system?" → Enforced, not automatic.

A package **cannot force anyone to use it.** When someone builds a net-new page,
or a pattern that has no component yet, nothing structural stops them from
hand-rolling a button, dropping a raw hex, or inventing a second KPI style. This
is the half Jonas is really pointing at — and it's what the enforcement layers
below exist for.

---

## The four enforcement layers (strongest first)

| Layer | What it enforces | Needs an agent? |
|---|---|---|
| **1. Components** | `AppFrame` / `Sidebar` / `DataTable` — deviation is *structurally impossible*. Consuming apps never rebuild a cradle, so that whole class of mistake disappears. | No |
| **2. `@curvgroup/design-system/eslint`** | Mechanical, deterministic, **fails CI**: bans full uppercase / `tracking-wider`, over-round radii, raw hex in `className`. | No |
| **3. `curv-ui` skill** | "Read `design-system.md` first, reach for a shared component before hand-rolling." It **auto-loads** whenever UI is written. Vendoring [installs it in the app](consuming-in-an-os.md#6-point-claude-code-at-the-rules). | It *is* the agent, but automatic |
| **4. `design-review` agent** | The taste layer lint can't see: clutter, weak hierarchy, hand-rolled copies of shared components. Runs **on the diff (at PR time)**. | Yes — but on diffs, not perpetually |

Layers 1–2 are machine-enforced. Layers 3–4 keep humans and agents honest for
the parts that *aren't* a shared component yet.

---

## Why "keep running an agent" is the wrong mental model

The design system **ships its own skills and docs** (`skills/`, `docs/`, `agents/`
are in the vendored package), and `scripts/install-skills.mjs` copies the skills
and the agent into an app's `.claude/`. So "reference this system" isn't a person nagging
an agent — it's a skill that **loads by default** the moment Claude Code touches
UI in an OS repo. Jonas's "just keep running an agent saying reference this
system" collapses into **"the skill is installed, so it always does."**
Set-and-forget, not babysit. And the design-review agent runs **on a PR's diff**,
not in a perpetual loop.

**One line for the exec conversation:**
> A *change* is made once here, then vendored into each app.
> Keeping *new* work on-system is a skill that auto-loads + lint that fails CI +
> a review on PRs — not an agent anyone has to keep running.
