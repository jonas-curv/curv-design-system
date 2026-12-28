// This repo dogfoods its own shared config — the same guards every OS app gets.
import curv, { strict } from "./eslint/index.js";

export default [
  { ignores: ["dist/**", "node_modules/**"] },
  ...curv,
  // The package's own source is clean of the type rules, so it holds them as errors.
  ...strict.map((config) => ({ ...config, files: ["src/**/*.{ts,tsx}"] })),
  {
    // The top bar, the sidebar and what hangs off them stay exactly as they are
    // (0.9.0 consistency rules), so the corner and spacing rules skip them.
    files: ["src/components/shell/{top-bar,sidebar,app-frame,account-menu,notification-bell}.tsx"],
    rules: { "curv/no-odd-radius": "off", "curv/no-odd-spacing": "off" },
  },
];
