import tseslint from "typescript-eslint";
import curvPlugin, { stylesheet } from "./plugin.js";

/**
 * Shared ESLint flat config for every Curv OS app + this repo.
 *
 * Three presets, one rule set (see ./plugin.js):
 *
 *   import curv from "@curvgroup/design-system/eslint";      // default
 *   import { strict, migration } from "@curvgroup/design-system/eslint";
 *
 *   default    the established rules error; rules added since 0.5.0 warn, so an
 *              app that upgrades keeps a green CI while it migrates.
 *   strict     every rule errors. The target once an app is clean.
 *   migration  every rule warns. For an app still clearing the older rules.
 *
 * `no-zoom` is an error in all three, in stylesheets too: text and controls have
 * one size on every screen.
 *
 * `existing(lists)` lets the files an app already had keep a rule off.
 *
 *   export default [ ...curv, /* your app rules *​/ ];
 *
 * It only carries the design-language guards. Framework rules (React, Next,
 * import order) stay in each app so this never fights their setup.
 */

/** Every rule, with the severity the default preset gives it. */
const RULES = {
  "curv/no-uppercase-utility": "error",
  "curv/no-raw-hex": "error",
  "curv/no-palette-utility": "error",
  // New in 0.5.0: warnings first, errors once the apps are clean.
  "curv/no-arbitrary-text-size": "warn",
  "curv/no-wide-tracking": "warn",
  // New in 0.9.0, warnings in the default preset like the ones above.
  "curv/no-odd-radius": "warn",
  "curv/no-odd-spacing": "warn",
  "curv/no-border-and-shadow": "warn",
  "curv/no-hand-tinted-pill": "warn",
  // New in 0.9.4.
  "curv/no-hyphen-minus": "warn",
  // New in 0.12.0, for what is new: list what an app already has with `existing`.
  "curv/no-raw-recharts": "warn",
  "curv/no-hand-made-number": "warn",
  // New in 0.23.0, for what is new, like the two above.
  "curv/no-own-controls": "warn",
};

/** An error in every preset: no app has one left, and none may come back. */
const ALWAYS = { "curv/no-zoom": "error" };

const every = (severity) => Object.fromEntries(Object.keys(RULES).map((rule) => [rule, severity]));

const preset = (rules) => [
  {
    files: ["**/*.{ts,tsx,js,jsx}"],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaFeatures: { jsx: true }, sourceType: "module" },
    },
    plugins: { curv: curvPlugin },
    rules: { ...rules, ...ALWAYS },
  },
  // Stylesheets are opened for this one rule.
  { files: ["**/*.css"], languageOptions: { parser: stylesheet }, plugins: { curv: curvPlugin }, rules: ALWAYS },
];

// A path is not a pattern: `app/(app)/[id]/page.tsx` has brackets of its own.
const asPattern = (path) => path.replace(/[\\*?[\]{}()!@+|]/g, "\\$&");

/**
 * What an app had before a rule: these files keep what they do, and every other
 * file is held to the rule. Take a file off its list when it moves over.
 *
 *   existing({ "curv/no-raw-recharts": ["components/OldChart.tsx"] })
 */
export const existing = (lists) =>
  Object.entries(lists)
    .filter(([, files]) => files.length > 0)
    .map(([rule, files]) => ({ files: files.map(asPattern), rules: { [rule]: "off" } }));

export const recommended = preset(RULES);
export const strict = preset(every("error"));
export const migration = preset(every("warn"));

export default recommended;
