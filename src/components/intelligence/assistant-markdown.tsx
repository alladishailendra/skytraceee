import type { ReactNode } from "react";

function safeHref(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function InlineContent({ text }: { text: string }) {
  const tokenPattern = /(\[[^\]]+\]\(https?:\/\/[^)\s]+\)|\x60[^\x60\n]+\x60|\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_)/g;
  const pieces = text.split(tokenPattern).filter(Boolean);

  return (
    <>
      {pieces.map((piece, index) => {
        const link = piece.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
        if (link) {
          const href = safeHref(link[2]);
          return href ? (
            <a key={index} href={href} target="_blank" rel="noreferrer" className="st-md-link">
              {link[1]}
            </a>
          ) : link[1];
        }
        if (piece.startsWith("\x60") && piece.endsWith("\x60")) {
          return <code key={index} className="st-md-inline-code">{piece.slice(1, -1)}</code>;
        }
        if ((piece.startsWith("**") && piece.endsWith("**")) ||
            (piece.startsWith("__") && piece.endsWith("__"))) {
          return <strong key={index}>{piece.slice(2, -2)}</strong>;
        }
        if ((piece.startsWith("*") && piece.endsWith("*")) ||
            (piece.startsWith("_") && piece.endsWith("_"))) {
          return <em key={index}>{piece.slice(1, -1)}</em>;
        }
        return <span key={index}>{piece}</span>;
      })}
    </>
  );
}

function splitTableRow(line: string) {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
}

function isTableDivider(line: string) {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
}

function isBlockStart(lines: string[], index: number) {
  const line = lines[index] ?? "";
  return /^#{1,6}\s/.test(line) ||
    /^(\x60{3,}|~{3,})/.test(line) ||
    /^\s*>/.test(line) ||
    /^\s*([-+*]|\d+[.)])\s+/.test(line) ||
    /^\s*(---+|___+|\*\s*\*\s*\*)\s*$/.test(line) ||
    (line.includes("|") && isTableDivider(lines[index + 1] ?? ""));
}

type Block =
  | { kind: "heading"; level: number; text: string; key: number }
  | { kind: "paragraph"; text: string; key: number }
  | { kind: "code"; language: string; text: string; key: number }
  | { kind: "quote"; text: string; key: number }
  | { kind: "list"; ordered: boolean; items: string[]; key: number }
  | { kind: "table"; rows: string[][]; key: number }
  | { kind: "rule"; key: number };

function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fence = line.match(/^\s*(\x60{3,}|~{3,})\s*([\w+-]*)/);
    if (fence) {
      const marker = fence[1];
      const language = fence[2] || "text";
      index += 1;
      const code: string[] = [];
      while (index < lines.length && !new RegExp("^\\s*" + marker[0] + "{" + marker.length + ",}\\s*$").test(lines[index])) {
        code.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push({ kind: "code", language, text: code.join("\n"), key: blocks.length });
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      blocks.push({ kind: "heading", level: heading[1].length, text: heading[2], key: blocks.length });
      index += 1;
      continue;
    }

    if (/^\s*(---+|___+|\*\s*\*\s*\*)\s*$/.test(line)) {
      blocks.push({ kind: "rule", key: blocks.length });
      index += 1;
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quote: string[] = [];
      while (index < lines.length && /^\s*>/.test(lines[index])) {
        quote.push(lines[index].replace(/^\s*>\s?/, ""));
        index += 1;
      }
      blocks.push({ kind: "quote", text: quote.join(" "), key: blocks.length });
      continue;
    }

    const listMatch = line.match(/^\s*([-+*]|\d+[.)])\s+(.+)$/);
    if (listMatch) {
      const ordered = /^\d/.test(listMatch[1]);
      const items: string[] = [];
      while (index < lines.length) {
        const item = lines[index].match(/^\s*([-+*]|\d+[.)])\s+(.+)$/);
        if (!item || /^\d/.test(item[1]) !== ordered) break;
        items.push(item[2]);
        index += 1;
      }
      blocks.push({ kind: "list", ordered, items, key: blocks.length });
      continue;
    }

    if (line.includes("|") && isTableDivider(lines[index + 1] ?? "")) {
      const rows: string[][] = [splitTableRow(line)];
      index += 2;
      while (index < lines.length && lines[index].trim() && lines[index].includes("|")) {
        rows.push(splitTableRow(lines[index]));
        index += 1;
      }
      blocks.push({ kind: "table", rows, key: blocks.length });
      continue;
    }

    const paragraph = [line.trim()];
    index += 1;
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines, index)) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    blocks.push({ kind: "paragraph", text: paragraph.join(" "), key: blocks.length });
  }

  return blocks;
}

export function AssistantMarkdown({ content }: { content: string }) {
  const blocks = parseBlocks(content);

  return (
    <div className="st-md-content">
      {blocks.map((block) => {
        if (block.kind === "heading") {
          const headingClass = "st-md-heading st-md-heading--" + block.level;
          if (block.level <= 2) return <h2 key={block.key} className={headingClass}><InlineContent text={block.text} /></h2>;
          return <h3 key={block.key} className={headingClass}><InlineContent text={block.text} /></h3>;
        }
        if (block.kind === "paragraph") {
          return <p key={block.key}><InlineContent text={block.text} /></p>;
        }
        if (block.kind === "code") {
          return (
            <div key={block.key} className="st-md-code">
              <div className="st-md-code__language">{block.language}</div>
              <pre><code>{block.text}</code></pre>
            </div>
          );
        }
        if (block.kind === "quote") {
          return <blockquote key={block.key}><InlineContent text={block.text} /></blockquote>;
        }
        if (block.kind === "rule") {
          return <hr key={block.key} />;
        }
        if (block.kind === "list") {
          const ListTag = block.ordered ? "ol" : "ul";
          return (
            <ListTag key={block.key}>
              {block.items.map((item, index) => (
                <li key={index}><InlineContent text={item} /></li>
              ))}
            </ListTag>
          );
        }
        if (block.kind === "table") {
          const [header, ...rows] = block.rows;
          return (
            <div key={block.key} className="st-md-table-wrap">
              <table>
                <thead><tr>{header.map((cell, index) => <th key={index}><InlineContent text={cell} /></th>)}</tr></thead>
                <tbody>
                  {rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {header.map((_, cellIndex) => (
                        <td key={cellIndex}><InlineContent text={row[cellIndex] ?? "—"} /></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return null;
      })}
    </div>
  );
}
