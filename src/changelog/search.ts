/**
 * Boolean search over free text.
 *
 *   term          a bare word, a substring match
 *   "two words"   a quoted phrase
 *   a b           AND (a space, or uppercase AND)
 *   a OR b        OR (uppercase OR, or "|")
 *   -a  /  NOT a  negation (a leading "-", or uppercase NOT)
 *   (a OR b) c    grouping; precedence is NOT > AND > OR
 *
 * Lowercase and/or/not are ordinary words. Anything malformed (a dangling quote or
 * paren) degrades to a plain match instead of throwing.
 */
type Token = { type: "TERM"; value: string } | { type: "AND" | "OR" | "NOT" | "LPAREN" | "RPAREN" };
type Node = { t: "term"; v: string } | { t: "and" | "or"; c: Node[] } | { t: "not"; c: Node };

const WORD_STOP = new Set([" ", "\t", "\n", "\r", "(", ")", '"', "|"]);
const NEGATION_STOP = new Set([" ", "\t", "\n", "\r", ")", "|"]);

function tokenize(query: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const n = query.length;
  while (i < n) {
    const c = query[i];
    if (c === " " || c === "\t" || c === "\n" || c === "\r") {
      i += 1;
    } else if (c === "(") {
      tokens.push({ type: "LPAREN" });
      i += 1;
    } else if (c === ")") {
      tokens.push({ type: "RPAREN" });
      i += 1;
    } else if (c === "|") {
      tokens.push({ type: "OR" });
      i += 1;
    } else if (c === '"') {
      i += 1;
      let phrase = "";
      while (i < n && query[i] !== '"') phrase += query[i++];
      if (i < n) i += 1;
      if (phrase.length > 0) tokens.push({ type: "TERM", value: phrase.toLowerCase() });
    } else if (c === "-") {
      const next = query[i + 1];
      if (next !== undefined && !NEGATION_STOP.has(next)) tokens.push({ type: "NOT" });
      i += 1;
    } else {
      let word = "";
      while (i < n && !WORD_STOP.has(query[i])) word += query[i++];
      if (word === "OR") tokens.push({ type: "OR" });
      else if (word === "AND") tokens.push({ type: "AND" });
      else if (word === "NOT") tokens.push({ type: "NOT" });
      else tokens.push({ type: "TERM", value: word.toLowerCase() });
    }
  }
  return tokens;
}

function parse(tokens: Token[]): Node | null {
  let pos = 0;
  const peek = (): Token | null => tokens[pos] ?? null;
  const next = (): Token | null => tokens[pos++] ?? null;

  function parseOr(): Node | null {
    const nodes: Node[] = [];
    const first = parseAnd();
    if (first) nodes.push(first);
    while (peek()?.type === "OR") {
      next();
      const rhs = parseAnd();
      if (rhs) nodes.push(rhs);
    }
    if (nodes.length === 0) return null;
    return nodes.length === 1 ? nodes[0] : { t: "or", c: nodes };
  }

  function parseAnd(): Node | null {
    const nodes: Node[] = [];
    for (;;) {
      const tok = peek();
      if (tok === null || tok.type === "OR" || tok.type === "RPAREN") break;
      if (tok.type === "AND") {
        next();
        continue;
      }
      const factor = parseUnary();
      if (factor === null) break;
      nodes.push(factor);
    }
    if (nodes.length === 0) return null;
    return nodes.length === 1 ? nodes[0] : { t: "and", c: nodes };
  }

  function parseUnary(): Node | null {
    let negate = false;
    while (peek()?.type === "NOT") {
      next();
      negate = !negate;
    }
    const primary = parsePrimary();
    if (primary === null) return null;
    return negate ? { t: "not", c: primary } : primary;
  }

  function parsePrimary(): Node | null {
    const tok = peek();
    if (tok === null) return null;
    if (tok.type === "TERM") {
      next();
      return { t: "term", v: tok.value };
    }
    if (tok.type === "LPAREN") {
      next();
      const inner = parseOr();
      if (peek()?.type === "RPAREN") next();
      return inner;
    }
    next(); // a stray operator: consume it so the parser always makes progress
    return null;
  }

  return parseOr();
}

function evaluate(node: Node, haystack: string): boolean {
  switch (node.t) {
    case "term":
      return haystack.includes(node.v);
    case "and":
      return node.c.every((child) => evaluate(child, haystack));
    case "or":
      return node.c.some((child) => evaluate(child, haystack));
    case "not":
      return !evaluate(node.c, haystack);
  }
}

export type SearchMatcher = (haystack: string) => boolean;

/** Parse once, match many rows. An empty query matches everything. */
export function compileSearch(query: string): SearchMatcher {
  const ast = parse(tokenize(query));
  if (ast === null) return () => true;
  return (haystack) => evaluate(ast, haystack.toLowerCase());
}
