/** A commit body, ready to render: editor hard wraps undone, list items as items. Server-safe. */
export type ChangelogBodyBlock =
  | { kind: "text"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] };

const ITEM = /^\s*(?:[-*+\u2022]|(\d+)[.)])\s+/;
const HEADING = /^#{1,6}\s+/;
/** A line at least this long was wrapped by the author's editor, so the next line carries on the same sentence. */
const WRAP_MIN = 40;

/** Lines into one string: a wrapped line joins the next with a space, a short one keeps its line break. */
function joinLines(lines: string[]): string {
  let out = "";
  let previous = 0;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    out = out ? `${out}${previous >= WRAP_MIN ? " " : "\n"}${line}` : line;
    previous = raw.trimEnd().length;
  }
  return out;
}

/**
 * Paragraphs (split on blank lines), and in each the lines before a list, the list items (`-`, `*`, `+`, `•`,
 * `1.`, `1)`) with their wrapped continuation lines, and `#` headings.
 */
export function bodyBlocks(body: string | null | undefined): ChangelogBodyBlock[] {
  if (!body) return [];
  const blocks: ChangelogBodyBlock[] = [];
  for (const paragraph of body.replace(/\r\n?/g, "\n").split(/\n{2,}/)) {
    let text: string[] = [];
    const list = { ordered: false, items: [] as string[][] };
    const flushText = () => {
      const joined = joinLines(text);
      text = [];
      if (!joined) return;
      if (HEADING.test(joined)) blocks.push({ kind: "heading", text: joined.replace(HEADING, "") });
      else blocks.push({ kind: "text", text: joined });
    };
    const flushList = () => {
      const items = list.items.map(joinLines).filter(Boolean);
      list.items = [];
      if (items.length) blocks.push({ kind: "list", ordered: list.ordered, items });
    };
    for (const line of paragraph.split("\n")) {
      const item = line.match(ITEM);
      if (item) {
        const ordered = item[1] !== undefined;
        if (!list.items.length || list.ordered !== ordered) {
          flushText();
          flushList();
          list.ordered = ordered;
        }
        list.items.push([line.slice(item[0].length)]);
      } else if (list.items.length) {
        list.items[list.items.length - 1].push(line);
      } else if (HEADING.test(line.trim())) {
        flushText();
        text.push(line);
        flushText();
      } else {
        text.push(line);
      }
    }
    flushText();
    flushList();
  }
  return blocks;
}
