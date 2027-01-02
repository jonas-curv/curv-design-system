/**
 * eslint-plugin-curv — mechanical guards for the Curv design language.
 *
 * These catch the exact mistakes a human (or an agent) makes when they write UI
 * without reading docs/design-system.md: full uppercase, wide tracking, raw hex
 * and palette colours instead of tokens, and font sizes off the seven-size type
 * scale. They scan the *static* strings inside every `className`
 * (including inside `cn(...)`, arrays and template literals), so deviations fail
 * CI instead of reaching a review.
 *
 * Radius, spacing and card edges are linted only where the answer does not
 * depend on context: a corner or a gap that is not one of the steps at all.
 * Which step is right (outer = inner + padding) is still curv-ui's and the
 * design-review agent's call.
 *
 * They are deliberately narrow and deterministic. Taste-level judgment (clutter,
 * hierarchy, "does this need to exist") is the design-review agent's job, not
 * lint's.
 */

// The only sanctioned raw hex: the top-bar chrome colour, fixed in both themes
// (see design-system.md → App shell). Everything else must be a token.
const HEX_ALLOWLIST = new Set(["1b1b1b"]);

/**
 * Strip Tailwind variant prefixes (`sm:`, `hover:`, `[&>svg]:`) → the base
 * utility. Colons inside brackets belong to the value (`text-[length:13px]`).
 */
function baseUtility(token) {
  let depth = 0;
  let start = 0;
  for (let i = 0; i < token.length; i++) {
    const c = token[i];
    if (c === "[" || c === "(") depth++;
    else if (c === "]" || c === ")") depth--;
    else if (c === ":" && depth === 0) start = i + 1;
  }
  return token.slice(start);
}

/** Collect every static string reachable inside a className attribute value. */
function collectStrings(node, out) {
  if (!node) return;
  switch (node.type) {
    case "Literal":
      if (typeof node.value === "string") out.push({ text: node.value, node });
      break;
    case "TemplateLiteral":
      for (const q of node.quasis) out.push({ text: q.value.cooked ?? "", node: q });
      break;
    case "JSXExpressionContainer":
      collectStrings(node.expression, out);
      break;
    case "CallExpression":
      for (const arg of node.arguments) collectStrings(arg, out);
      break;
    case "ArrayExpression":
      for (const el of node.elements) collectStrings(el, out);
      break;
    case "LogicalExpression":
      collectStrings(node.left, out);
      collectStrings(node.right, out);
      break;
    case "ConditionalExpression":
      collectStrings(node.consequent, out);
      collectStrings(node.alternate, out);
      break;
    default:
      break;
  }
}

function classNameStrings(attr) {
  if (!attr.value) return [];
  const out = [];
  collectStrings(attr.value, out);
  return out;
}

function tokensOf(text) {
  return text.split(/\s+/).filter(Boolean);
}

/** Build a rule that reports any className token matching `test(base, raw)`. */
function makeClassRule({ description, messageId, message, test }) {
  return {
    meta: {
      type: "problem",
      docs: { description },
      schema: [],
      messages: { [messageId]: message },
    },
    create(context) {
      return {
        JSXAttribute(attr) {
          const name = attr.name && attr.name.name;
          if (name !== "className" && name !== "class") return;
          for (const { text, node } of classNameStrings(attr)) {
            for (const raw of tokensOf(text)) {
              const hit = test(baseUtility(raw), raw);
              if (hit) {
                context.report({ node, messageId, data: { token: raw, ...hit } });
              }
            }
          }
        },
      };
    },
  };
}

const HEX_ARBITRARY = /\[#([0-9a-fA-F]{3,8})\]/;

// Tailwind's default colour scales. Banned in className — a raw `bg-neutral-100`
// or `border-amber-400` bypasses the theme and drifts from every other OS. Use a
// semantic token instead (bg-background/-card/-muted, text-foreground/
// -muted-foreground, border-border, the verdict-*/chart-* families). This is the
// rule that catches a page shell hand-rolled with `bg-neutral-100` instead of
// `bg-background`. `black`/`white` are NOT scales, so `outline-black/10` (the
// sanctioned image-outline) and `bg-white/10` stay legal.
const PALETTE_SCALE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|" +
  "emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const PALETTE_PREFIX =
  "bg|text|border|border-[trblxyse]|ring|ring-offset|from|via|to|fill|" +
  "stroke|divide|outline|placeholder|caret|accent|decoration|shadow";
const PALETTE_UTILITY = new RegExp(
  `^(?:${PALETTE_PREFIX})-(?:${PALETTE_SCALE})-\\d{2,3}(?:\\/\\d{1,3})?$`,
);

// The seven type sizes (theme.css → @theme, design-system.md → Type scale).
// An arbitrary pixel or rem size is reported with the token it folds to.
const TYPE_SCALE = [
  [32, "text-display"],
  [24, "text-figure"],
  [20, "text-title"],
  [16, "text-section"],
  [13, "text-body"],
  [12, "text-caption"],
  [11, "text-micro"],
];
// `text-[13px]`, `text-[0.8125rem]`, `text-[length:13px]`; `!` (important) allowed.
// Relative sizes (`text-[0.55em]`, a superscript) are not a size on the scale.
const ARBITRARY_TEXT_SIZE = /^!?text-\[(?:length:)?(\d*\.?\d+)(px|rem)\]!?$/;

/**
 * The scale token an arbitrary size folds to: 10 and 9 → micro, 14 → body,
 * 15 → section (the nearest step, so a title keeps its place above body text),
 * then the nearest step, ties to the larger. The stream C codemod folds the same.
 */
function foldToScale(px) {
  if (px <= 11) return "text-micro";
  if (px < 12.5) return "text-caption";
  if (px < 14.5) return "text-body";
  if (px < 16) return "text-section";
  // TYPE_SCALE runs large to small and only a strictly nearer step replaces
  // the best so far, so a tie keeps the larger.
  let best = TYPE_SCALE[0];
  for (const entry of TYPE_SCALE) {
    if (Math.abs(entry[0] - px) < Math.abs(best[0] - px)) best = entry;
  }
  return best[1];
}

// Positive tracking is the "spaced caps label" style. Negative tracking on big
// type (`tracking-tight`, `tracking-[-0.02em]`) stays legal.
const WIDE_TRACKING_ARBITRARY = /^!?tracking-\[\+?(\d*\.?\d+)(em|rem|px)\]!?$/;

/** Like makeClassRule, but `test` sees all the tokens of one class string at once. */
function makeStringRule({ description, messageId, message, test }) {
  return {
    meta: {
      type: "problem",
      docs: { description },
      schema: [],
      messages: { [messageId]: message },
    },
    create(context) {
      return {
        JSXAttribute(attr) {
          const name = attr.name && attr.name.name;
          if (name !== "className" && name !== "class") return;
          for (const { text, node } of classNameStrings(attr)) {
            const hit = test(tokensOf(text).map((raw) => ({ raw, base: baseUtility(raw).replace(/^!|!$/g, "") })));
            if (hit) context.report({ node, messageId, data: hit });
          }
        },
      };
    },
  };
}

// Corners: 8 (rounded-sm), 10 (rounded-md), 12 (rounded-lg) and rounded-full.
// `rounded-none`, `rounded-xs`, `rounded-[inherit]` and percentages pass, and so
// does anything under 6px: a bar end, a swatch or a 16px tick box is not a surface.
const RADIUS_UTILITY = /^(rounded(?:-(?:t|r|b|l|s|e|tl|tr|bl|br|ss|se|es|ee))?)(?:-(xl|2xl|3xl|4xl|\[[^\]]+\]))?$/;
const SMALLEST_CORNER = 6;
const LENGTH = /^\[(\d*\.?\d+)(px|rem|em)\]$/;
const toPx = (match) => (match[2] === "px" ? Number(match[1]) : Number(match[1]) * 16);

function radiusSuggestion(base) {
  const m = base.match(RADIUS_UTILITY);
  if (!m) return null;
  const [, side, size] = m; // `side` keeps the corner it was on: rounded-t-[10px] -> rounded-t-md
  if (size === undefined) return `${side}-sm (8), ${side}-md (10) or ${side}-lg (12)`;
  if (!size.startsWith("[")) return `${side}-lg (12)`;
  const length = size.match(LENGTH);
  if (!length) return null;
  const px = toPx(length);
  if (px < SMALLEST_CORNER) return null;
  return px <= 8 ? `${side}-sm (8)` : px <= 10 ? `${side}-md (10)` : `${side}-lg (12)`;
}

// Space: 4, 8, 12, 16, 24. The small optical values and anything 32 or more pass.
const SPACE_UTILITY = /^(p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y)-(\d*\.?\d+|\[[^\]]+\])$/;
const SPACE_ALLOWED = new Set([0, 0.5, 1, 1.5, 2, 3, 4, 6]);
const SPACE_STEPS = [1, 2, 3, 4, 6];

/** The nearest step or steps (a tie names both), as `<property>-<step>`. */
function spaceSuggestion(property, units) {
  if (units >= 8) return `${property}-${Math.round(units)}`;
  const best = Math.min(...SPACE_STEPS.map((step) => Math.abs(step - units)));
  return SPACE_STEPS.filter((step) => Math.abs(step - units) === best)
    .map((step) => `${property}-${step}`)
    .join(" or ");
}

// A full border (not one side, not a colour) and the raised-card shadows. `shadow-md`
// and up are floating surfaces (menus, tooltips), which keep their border.
const FULL_BORDER = /^border(?:-(?:[1-9]\d*|\[\d*\.?\d+(?:px|rem)\]))?$/;
const CARD_SHADOW = /^shadow-(?:card|card-hover|sm|xs)$/;
const SOFT_FILL = new RegExp(`^bg-(?:[a-z0-9-]+-soft(?:\\/\\d{1,3})?|(?:${PALETTE_SCALE})-500\\/\\d{1,3})$`);

// A hyphen typed as a minus in front of "$" in a template string. It has to open the
// string or follow a space or "(": `$${low}-$${high}` is a range, not a minus.
const HYPHEN_BEFORE_DOLLAR = /[\s(]-\$$/;
const isText = (node, ...values) => node.type === "Literal" && values.includes(node.value);

/** `negative ? "-" : ""` (either way round, "+" also counts as the other side). */
function isHyphenSign(node) {
  if (node.type !== "ConditionalExpression") return false;
  const { consequent: a, alternate: b } = node;
  return (isText(a, "-") && isText(b, "", "+")) || (isText(b, "-") && isText(a, "", "+"));
}

const noHyphenMinus = {
  meta: {
    type: "problem",
    docs: { description: 'Disallow a hyphen used as a minus sign before "$" in a template string.' },
    schema: [],
    messages: {
      noHyphenMinus:
        'A hyphen used as a minus before "$": on screen, use the shared money formatter (formatMoney writes "−"). An export or text that is read back keeps the hyphen: disable this line there.',
    },
  },
  create(context) {
    return {
      TemplateLiteral(template) {
        const { quasis, expressions } = template;
        const text = (i) => quasis[i].value.cooked ?? "";
        const found =
          // `-$${amount}`: the "$" is followed by a value.
          expressions.some((_, i) => (i === 0 && text(i) === "-$") || HYPHEN_BEFORE_DOLLAR.test(text(i))) ||
          // `${negative ? "-" : ""}$${amount}`
          expressions.some((e, i) => isHyphenSign(e) && text(i + 1) === "$" && i + 1 < expressions.length);
        if (found) context.report({ node: template, messageId: "noHyphenMinus" });
      },
    };
  },
};

/* ---- number pages: one chart, one way to write a figure ---- */

const TEST_FILE = /\.(?:test|spec|stories)\.[cm]?[jt]sx?$/;

const allTypes = (specifiers) => specifiers.length > 0 && specifiers.every((s) => s.importKind === "type" || s.exportKind === "type");

const noRawRecharts = {
  meta: {
    type: "problem",
    docs: { description: "Disallow a chart built on recharts; the shared parts draw every chart of figures." },
    schema: [],
    messages: {
      noRawRecharts: 'A new chart on recharts: use NumberChart (over time) or BreakdownCard (table, bars, pie) from "@curvgroup/design-system". They bring the axes, the card on hover, loading and dark mode.',
    },
  },
  create(context) {
    if (TEST_FILE.test(context.filename)) return {};
    const check = (node, source) => {
      if (source?.type === "Literal" && typeof source.value === "string" && /^recharts(?:\/|$)/.test(source.value)) context.report({ node, messageId: "noRawRecharts" });
    };
    return {
      ImportDeclaration(node) {
        if (node.importKind !== "type" && !allTypes(node.specifiers)) check(node, node.source);
      },
      ExportNamedDeclaration(node) {
        if (node.exportKind !== "type" && !allTypes(node.specifiers)) check(node, node.source);
      },
      ExportAllDeclaration(node) {
        if (node.exportKind !== "type") check(node, node.source);
      },
      ImportExpression(node) {
        check(node, node.source);
      },
      CallExpression(node) {
        if (node.callee.type === "Identifier" && node.callee.name === "require") check(node, node.arguments[0]);
      },
    };
  },
};

/** Without `as const`, `satisfies` and `!`. */
const bare = (node) => (/^TS(?:As|Satisfies|NonNull)Expression$/.test(node?.type ?? "") ? bare(node.expression) : node);

const named = (node) => (node?.type === "Identifier" ? node.name : node?.type === "Literal" ? String(node.value) : undefined);

/** `{ style: "currency" }`, `{ style: "percent" }`, `{ notation: "compact" }`: a figure, not a plain count or a date. */
const isFigureFormat = (node, style = /^(?:currency|percent)$/) =>
  bare(node)?.type === "ObjectExpression" &&
  bare(node).properties.some((p) => {
    const value = p.type === "Property" ? bare(p.value) : undefined;
    return value?.type === "Literal" && ((named(p.key) === "style" && style.test(value.value)) || (named(p.key) === "notation" && value.value === "compact"));
  });

/** `x.toFixed(1)`, `x.toLocaleString()`, `money.format(x)` or `Math.round(x)`: which one, or undefined. */
const printedBy = (node) => {
  const inner = node?.type === "ChainExpression" ? node.expression : bare(node);
  if (inner?.type === "ConditionalExpression") return printedBy(inner.consequent) ?? printedBy(inner.alternate);
  if (inner?.type === "LogicalExpression") return printedBy(inner.left) ?? printedBy(inner.right);
  const name = inner?.type === "CallExpression" && inner.callee.type === "MemberExpression" ? named(inner.callee.property) : undefined;
  if (/^(?:round|floor|ceil)$/.test(name ?? "") && named(inner.callee.object) === "Math") return "round";
  // Three decimals and more place something on a drawing; nobody reads them.
  if (name === "toFixed" && Number(named(inner.arguments[0]) ?? 0) > 2) return undefined;
  return name === "toFixed" || name === "toLocaleString" || name === "format" ? name : undefined;
};

// `width: ${share.toFixed(1)}%` is a length, not a figure.
const CSS_LENGTH = /^(?:width|height|left|right|top|bottom|inset|flexBasis|transform|translate|background|background(?:Size|Position|Image)|margin(?:Left|Right|Top|Bottom)?|padding(?:Left|Right|Top|Bottom)?|gridTemplate(?:Columns|Rows)|clipPath|flex|gap|offset|r|[cd]?[xy][12]?|(?:min|max)(?:Width|Height))$|^--/;
function isLength(node) {
  for (let at = node.parent; at; at = at.parent) {
    if (at.type === "JSXAttribute") return /^(?:style|className)$/.test(at.name.name) || CSS_LENGTH.test(at.name.name);
    if (at.type === "Property" && CSS_LENGTH.test(named(at.key) ?? "")) return true;
    if (at.type === "AssignmentExpression") return at.left.type === "MemberExpression" && CSS_LENGTH.test(named(at.left.property) ?? "");
    if (at.type === "CallExpression" && at.callee.type === "MemberExpression" && named(at.callee.property) === "setProperty") return true;
    if (at.type === "VariableDeclarator") return CSS_LENGTH.test(named(at.id) ?? "");
    if (at.type === "ReturnStatement" || at.type.endsWith("Function") || at.type === "FunctionDeclaration") return false;
  }
  return false;
}

const noHandMadeNumber = {
  meta: {
    type: "problem",
    docs: { description: "Disallow money, percents and short figures formatted by hand; the shared formatters write every figure." },
    schema: [],
    messages: {
      noHandMadeNumber:
        'A figure formatted by hand: use formatFigure, formatCompact or formatDifference from "@curvgroup/design-system" (in server code from "@curvgroup/design-system/table"), so it is written the same on every page. An export or text that is read back may keep its own: disable this line there.',
    },
  },
  create(context) {
    if (TEST_FILE.test(context.filename)) return {};
    const report = (node) => {
      if (!isLength(node)) context.report({ node, messageId: "noHandMadeNumber" });
    };
    /** Text, a printed number, text: is it "$1,300" or "4.2%"? */
    const isFigure = (before, printed, after) => {
      const by = printedBy(printed);
      if (!by) return false;
      return /\$$/.test(before ?? "") || ((by === "toFixed" || by === "round") && /^(?:%|[KMk]\b)/.test(after ?? ""));
    };
    const literal = (node) => (node?.type === "Literal" && typeof node.value === "string" ? node.value : undefined);
    const call = (node) => {
      const { callee } = node;
      if (callee.type !== "MemberExpression") return;
      const intl = named(callee.object) === "Intl" && named(callee.property) === "NumberFormat";
      if ((intl || named(callee.property) === "toLocaleString") && node.arguments.some((a) => isFigureFormat(a))) report(node);
    };
    // Options kept for later: `const usd = { style: "currency", currency: "USD" }`.
    const kept = (node) => {
      if (isFigureFormat(node.init, /^currency$/)) report(node.init);
    };
    const children = (node) =>
      node.children.forEach((child, i) => {
        if (child.type !== "JSXExpressionContainer") return;
        const text = (at) => (at?.type === "JSXText" ? at.value : at?.type === "JSXExpressionContainer" ? literal(at.expression) : undefined);
        if (isFigure(text(node.children[i - 1]), child.expression, text(node.children[i + 1]))) report(child);
      });
    return {
      VariableDeclarator: kept,
      NewExpression: call,
      CallExpression: call,
      TemplateLiteral(node) {
        const text = (i) => node.quasis[i].value.cooked ?? "";
        if (node.expressions.some((e, i) => isFigure(text(i), e, text(i + 1)))) report(node);
      },
      BinaryExpression(node) {
        if (node.operator !== "+") return;
        const before = literal(node.left) ?? (node.left.type === "BinaryExpression" ? literal(node.left.right) : undefined);
        if (isFigure(before, node.right) || isFigure(undefined, node.left, literal(node.right))) report(node);
        else if (node.left.type === "BinaryExpression" && isFigure(undefined, node.left.right, literal(node.right))) report(node);
      },
      JSXElement: children,
      JSXFragment: children,
    };
  },
};

/* ---- one size on every screen ---- */

// `zoom-in-95` and `zoom-out-95` are a popover's entrance, not a size.
const ZOOM_UTILITY = /^(?:zoom-(?!in\b|out\b)|\[zoom:)/;
// The declaration, not `--ui-zoom:` or a comment.
const ZOOM_IN_CSS = /(?<![\w-])zoom\s*:/g;
/** The whole app at another size, sidebar included, is a person's own setting. */
const WHOLE_PAGE = /(?:^|[\s,}])(?:html|:root|body)\s*$/;

/** Where a stylesheet enlarges a part of the page, as offsets in its text. */
export function zoomsIn(css) {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));
  return [...plain.matchAll(ZOOM_IN_CSS)]
    .filter(({ index }) => {
      // Back to the brace that is still open: its selector is what the zoom is on.
      let depth = 0;
      let at = index - 1;
      for (; at >= 0; at--) {
        if (plain[at] === "}") depth++;
        else if (plain[at] === "{" && depth-- === 0) break;
      }
      return !WHOLE_PAGE.test(plain.slice(0, Math.max(0, at)));
    })
    .map(({ index }) => index);
}

const noZoom = {
  meta: {
    type: "problem",
    docs: { description: "Disallow zoom on a part of a page: text and controls have one size on every screen." },
    schema: [],
    messages: {
      noZoom:
        "Never zoom a part of a page: it stops matching the sidebar and the tabs. Give a wide screen more beside each other (ChartWithTable, a second column), at the same size.",
    },
  },
  create(context) {
    const source = context.sourceCode;
    if (/\.css$/.test(context.filename)) {
      return {
        Program() {
          for (const index of zoomsIn(source.text)) context.report({ loc: source.getLocFromIndex(index), messageId: "noZoom" });
        },
      };
    }
    const named = (key) => key.type === "Identifier" ? key.name === "zoom" : key.type === "Literal" && key.value === "zoom";
    return {
      // style={{ zoom: 1.4 }}. A map or a chart may have a `zoom` of its own elsewhere.
      "JSXAttribute[name.name='style'] Property"(node) {
        if (!node.computed && named(node.key)) context.report({ node, messageId: "noZoom" });
      },
      // element.style.zoom = "1.4"
      "AssignmentExpression > MemberExpression.left"(node) {
        const on = node.object;
        if (!node.computed && node.property.name === "zoom" && on.type === "MemberExpression" && on.property.name === "style" && !/^document\.(?:documentElement|body)\.style$/.test(source.getText(on))) context.report({ node, messageId: "noZoom" });
      },
      JSXAttribute(attr) {
        if (attr.name.name !== "className") return;
        for (const { text, node } of classNameStrings(attr)) {
          if (tokensOf(text).some((token) => ZOOM_UTILITY.test(baseUtility(token).replace(/^!/, "")))) context.report({ node, messageId: "noZoom" });
        }
      },
    };
  },
};

/** Lets ESLint open a stylesheet for `no-zoom`: no syntax tree, only the text. */
export const stylesheet = {
  meta: { name: "curv-stylesheet" },
  parse(text) {
    const lines = text.split("\n");
    return { type: "Program", sourceType: "module", body: [], tokens: [], comments: [], range: [0, text.length], loc: { start: { line: 1, column: 0 }, end: { line: lines.length, column: lines.at(-1).length } } };
  },
};

const noOwnControls = {
  meta: {
    type: "problem",
    docs: { description: "Disallow a date picker or a search field of a page's own; the shared control row has both." },
    schema: [],
    messages: {
      noOwnCalendar: 'A calendar of its own: use DayPeriodStepper (a page that reads by day), MonthPeriodStepper (by month), PeriodCompareMenu or DateRangePicker from "@curvgroup/design-system", so dates are picked the same way everywhere.',
      noOwnSearch: 'A search field of its own: use RowSearch from "@curvgroup/design-system", first in the ControlRow.',
    },
  },
  create(context) {
    if (TEST_FILE.test(context.filename)) return {};
    return {
      ImportDeclaration(node) {
        if (node.importKind !== "type" && !allTypes(node.specifiers) && /^react-day-picker(?:\/|$)/.test(String(node.source.value)) && !/\.css$/.test(String(node.source.value))) context.report({ node, messageId: "noOwnCalendar" });
      },
      JSXOpeningElement(node) {
        if (node.name.type !== "JSXIdentifier" || !/^(?:input|Input)$/.test(node.name.name)) return;
        const type = node.attributes.find((a) => a.type === "JSXAttribute" && a.name.name === "type");
        if (type?.value?.type === "Literal" && type.value.value === "search") context.report({ node, messageId: "noOwnSearch" });
      },
    };
  },
};

const rules = {
  "no-zoom": noZoom,
  "no-own-controls": noOwnControls,
  "no-raw-recharts": noRawRecharts,
  "no-hand-made-number": noHandMadeNumber,
  "no-hyphen-minus": noHyphenMinus,
  "no-arbitrary-text-size": makeClassRule({
    description:
      "Disallow arbitrary font sizes (text-[13px]); use the seven type-scale tokens.",
    messageId: "noArbitraryTextSize",
    message:
      'Arbitrary size "{{token}}": use {{suggestion}}. The type scale is text-display (32), text-figure (24), text-title (20), text-section (16), text-body (13), text-caption (12) and text-micro (11); 14 folds to body, 15 to section, 10 and 9 to micro.',
    test: (base) => {
      const m = base.match(ARBITRARY_TEXT_SIZE);
      if (!m) return null;
      const px = m[2] === "rem" ? Number(m[1]) * 16 : Number(m[1]);
      return { suggestion: foldToScale(px) };
    },
  }),
  "no-wide-tracking": makeClassRule({
    description: "Disallow wide letter-spacing (tracking-wide and positive arbitrary tracking).",
    messageId: "noWideTracking",
    message:
      'Avoid "{{token}}". design-system.md forbids wide tracking: labels are sentence case at normal tracking.',
    test: (base) => {
      const plain = base.replace(/^!|!$/g, "");
      if (plain === "tracking-wide") return {};
      const m = plain.match(WIDE_TRACKING_ARBITRARY);
      return m && Number(m[1]) > 0 ? {} : null;
    },
  }),
  "no-uppercase-utility": makeClassRule({
    description: "Disallow full-uppercase / wide-tracking label styles.",
    messageId: "noUppercase",
    message:
      'Avoid "{{token}}". design-system.md forbids full uppercase and wide tracking — use sentence case.',
    test: (base) =>
      base === "uppercase" || base === "tracking-wider" || base === "tracking-widest"
        ? {}
        : null,
  }),
  "no-raw-hex": makeClassRule({
    description: "Disallow raw hex colours in className; use theme tokens.",
    messageId: "noRawHex",
    message:
      'Raw hex "{{token}}" — use a theme token (bg-card, text-muted-foreground, …) instead of a hardcoded colour.',
    test: (_base, raw) => {
      const m = raw.match(HEX_ARBITRARY);
      if (!m) return null;
      return HEX_ALLOWLIST.has(m[1].toLowerCase()) ? null : {};
    },
  }),
  "no-palette-utility": makeClassRule({
    description:
      "Disallow raw Tailwind colour-scale utilities in className; use theme tokens.",
    messageId: "noPalette",
    message:
      'Raw palette utility "{{token}}" — use a semantic token (bg-background, bg-card, bg-muted, text-foreground, text-muted-foreground, border-border, or the verdict-*/chart-* families) instead of a Tailwind default colour scale.',
    test: (base) => (PALETTE_UTILITY.test(base) ? {} : null),
  }),
  "no-odd-radius": makeClassRule({
    description: "Disallow corners off the 8, 10, 12 and full set.",
    messageId: "noOddRadius",
    message:
      '"{{token}}" is not a corner we use: {{suggestion}}. Cards and floating surfaces are rounded-lg, buttons and fields rounded-md, rows and segments rounded-sm, pills rounded-full.',
    test: (base) => {
      const suggestion = radiusSuggestion(base.replace(/^!|!$/g, ""));
      return suggestion ? { suggestion } : null;
    },
  }),
  "no-odd-spacing": makeClassRule({
    description: "Disallow padding, margin and gap off the 4, 8, 12, 16, 24 steps.",
    messageId: "noOddSpacing",
    message: '"{{token}}" is off the spacing steps (4, 8, 12, 16, 24): use {{suggestion}}.',
    test: (base) => {
      // A negative margin starts with "-", so it never matches.
      const m = base.replace(/^!|!$/g, "").match(SPACE_UTILITY);
      if (!m) return null;
      const [, property, value] = m;
      if (!value.startsWith("[")) {
        const units = Number(value);
        return units >= 8 || SPACE_ALLOWED.has(units) ? null : { suggestion: spaceSuggestion(property, units) };
      }
      // Only a plain length; calc(), var(), env() and percentages pass.
      const length = value.match(LENGTH);
      if (!length || length[2] === "em") return null;
      const px = toPx(length);
      return { suggestion: px <= 1 ? `${property}-px` : spaceSuggestion(property, px / 4) };
    },
  }),
  "no-border-and-shadow": makeStringRule({
    description: "Disallow a full border and a card shadow on the same element.",
    messageId: "noBorderAndShadow",
    message:
      '"{{border}}" with "{{shadow}}": never a border and a shadow on the same card. A card is shadow-card with no border; a field is border-input with no shadow.',
    test: (tokens) => {
      const border = tokens.find((t) => FULL_BORDER.test(t.base));
      const shadow = tokens.find((t) => CARD_SHADOW.test(t.base));
      if (!border || !shadow || tokens.some((t) => t.base === "border-transparent")) return null;
      return { border: border.raw, shadow: shadow.raw };
    },
  }),
  "no-hand-tinted-pill": makeStringRule({
    description: "Disallow hand-built tinted pills; use StatusPill.",
    messageId: "noHandTintedPill",
    message: 'A hand-tinted pill ("rounded-full" with "{{fill}}"): use <StatusPill tone="..."> (or <Badge> for a label).',
    test: (tokens) => {
      const fill = tokens.find((t) => SOFT_FILL.test(t.base));
      if (!fill || !tokens.some((t) => t.base === "rounded-full")) return null;
      return { fill: fill.raw };
    },
  }),
};

export default { rules, meta: { name: "eslint-plugin-curv" } };
