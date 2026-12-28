// Rendu Markdown sûr (sans dangerouslySetInnerHTML) : titres, listes,
// tableaux, blocs de code, citations, liens sûrs et mise en forme inline.

import { Fragment, type ReactNode } from "react";

const INLINE_RE = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]\n]+\]\((https?:\/\/[^\s)]+|#[^\s)]*)\))/g;

function renderInline(text: string): ReactNode[] {
  const parts = text.split(INLINE_RE);
  return parts.map((part, index) => {
    if (!part) return null;
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={index} className="rounded-md bg-lime-soft px-1.5 py-0.5 font-mono text-[0.85em] text-forest">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index} className="font-bold text-ink">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+|#[^\s)]*)\)$/.exec(part);
    if (link) {
      const [, label, href] = link;
      return (
        <a key={index} href={href} target={href.startsWith("#") ? undefined : "_blank"} rel="noopener noreferrer" className="font-semibold text-forest-500 underline decoration-lime underline-offset-2 hover:text-forest">
          {label}
        </a>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

function splitTableRow(line: string): string[] {
  return line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
}

export function AIMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i]!;

    // Bloc de code délimité par ```
    const fence = /^\s*```(\w*)\s*$/.exec(line);
    if (fence) {
      const lang = fence[1] ?? "";
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i]!)) {
        code.push(lines[i]!);
        i += 1;
      }
      i += 1;
      blocks.push(
        <div key={key++} className="my-3 overflow-hidden rounded-2xl border border-forest/10 bg-forest text-white">
          {lang && <div className="border-b border-white/10 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-lime">{lang}</div>}
          <pre className="overflow-x-auto p-4 text-xs leading-relaxed"><code>{code.join("\n")}</code></pre>
        </div>,
      );
      continue;
    }

    // Tableau Markdown : ligne d'en-tête + séparateur + lignes
    if (line.trim().startsWith("|") && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[i + 1]!) && lines[i + 1]!.includes("-")) {
      const headers = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.trim().startsWith("|")) {
        rows.push(splitTableRow(lines[i]!));
        i += 1;
      }
      blocks.push(
        <div key={key++} className="my-3 overflow-x-auto rounded-2xl border border-forest/10">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-lime-pale text-forest">
              <tr>{headers.map((h, idx) => <th key={idx} className="px-3 py-2 font-bold">{renderInline(h)}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-forest/10">
              {rows.map((r, ri) => (
                <tr key={ri}>{r.map((cell, ci) => <td key={ci} className="px-3 py-2 text-ink">{renderInline(cell)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Titre
    const heading = /^(#{1,4})\s+(.+)$/.exec(line);
    if (heading) {
      const level = heading[1]!.length;
      const classes = level <= 2 ? "mt-5 mb-2 text-lg font-extrabold text-forest" : "mt-4 mb-1.5 text-base font-bold text-ink";
      const Tag = (["h2", "h3", "h4", "h5"] as const)[level - 1]!;
      blocks.push(<Tag key={key++} className={classes}>{renderInline(heading[2]!)}</Tag>);
      i += 1;
      continue;
    }

    // Séparateur horizontal
    if (/^\s*---+\s*$/.test(line)) {
      blocks.push(<hr key={key++} className="my-4 border-forest/10" />);
      i += 1;
      continue;
    }

    // Citation
    if (/^\s*>\s?/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i]!)) {
        quote.push(lines[i]!.replace(/^\s*>\s?/, ""));
        i += 1;
      }
      blocks.push(
        <blockquote key={key++} className="my-3 border-l-2 border-lime pl-4 text-[15px] leading-7 text-neutral-600">
          {renderInline(quote.join(" "))}
        </blockquote>,
      );
      continue;
    }

    // Liste à puces ou numérotée
    const bullet = /^\s*[-*]\s+(.+)$/.exec(line);
    const ordered = /^\s*\d+[.)]\s+(.+)$/.exec(line);
    if (bullet || ordered) {
      const isOrdered = Boolean(ordered);
      const pattern = isOrdered ? /^\s*\d+[.)]\s+(.+)$/ : /^\s*[-*]\s+(.+)$/;
      const items: string[] = [];
      while (i < lines.length) {
        const match = pattern.exec(lines[i]!);
        if (!match) break;
        items.push(match[1]!);
        i += 1;
      }
      const ListTag = isOrdered ? "ol" : "ul";
      blocks.push(
        <ListTag key={key++} className={`my-2 space-y-1 pl-5 text-[15px] leading-7 text-ink ${isOrdered ? "list-decimal" : "list-disc"}`}>
          {items.map((item, idx) => <li key={idx}>{renderInline(item)}</li>)}
        </ListTag>,
      );
      continue;
    }

    // Paragraphe
    if (!line.trim()) {
      i += 1;
      continue;
    }
    const paragraph: string[] = [];
    while (i < lines.length && lines[i]!.trim() && !/^\s*```/.test(lines[i]!) && !/^(#{1,4})\s+/.test(lines[i]!) && !/^\s*[-*]\s+/.test(lines[i]!) && !/^\s*\d+[.)]\s+/.test(lines[i]!) && !lines[i]!.trim().startsWith("|") && !/^\s*>/.test(lines[i]!)) {
      paragraph.push(lines[i]!);
      i += 1;
    }
    blocks.push(<p key={key++} className="my-2 text-[15px] leading-7 text-ink">{renderInline(paragraph.join(" "))}</p>);
  }

  return <div className="overflow-wrap-anywhere">{blocks}</div>;
}
