// This repo dogfoods its own shared config — the same guards every OS app gets.
import curv, { existing, strict } from "./eslint/index.js";

export default [
  { ignores: ["dist/**", "node_modules/**"] },
  ...curv,
  // The package's own source is clean of the type rules, so it holds them as errors.
  { ...strict[0], files: ["src/**/*.{ts,tsx}"] },
  {
    // The top bar, the sidebar and what hangs off them stay exactly as they are
    // (0.9.0 consistency rules), so the corner and spacing rules skip them.
    files: ["src/components/shell/{top-bar,sidebar,app-frame,account-menu,notification-bell}.tsx"],
    rules: { "curv/no-odd-radius": "off", "curv/no-odd-spacing": "off" },
  },
  // The parts the two number rules point to, and what was here before them.
  ...existing({
    "curv/no-raw-recharts": ["src/components/breakdown-card.tsx"],
    "curv/no-own-controls": ["src/components/control-row.tsx", "src/components/day-range-panel.tsx", "src/components/row-search.tsx", "src/components/changelog/toolbar.tsx", "src/components/shell/mobile-command.tsx", "src/components/shell/mobile-content/list-toolbar.tsx", "src/components/shell/mobile-nav/tab-bar.tsx"],
    "curv/no-hand-made-number": ["src/lib/statement-format.ts", "src/components/chart.tsx", "site/registry.tsx"],
  }),
];
