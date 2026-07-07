import { ListTree } from "lucide-react";

import type { RichTextContent } from "../api/types";

interface OutlineItem {
  id: string;
  level: number;
  text: string;
}

interface PageOutlinePanelProps {
  content: RichTextContent;
}

function collectText(node: unknown): string {
  if (!node || typeof node !== "object") {
    return "";
  }

  const record = node as Record<string, unknown>;
  if (typeof record.text === "string") {
    return record.text;
  }

  const content = Array.isArray(record.content) ? record.content : [];
  return content.map(collectText).join("");
}

function collectHeadings(node: unknown, headings: OutlineItem[] = []): OutlineItem[] {
  if (!node || typeof node !== "object") {
    return headings;
  }

  const record = node as Record<string, unknown>;
  if (record.type === "heading") {
    const attrs = record.attrs && typeof record.attrs === "object" ? record.attrs as Record<string, unknown> : {};
    const level = typeof attrs.level === "number" ? attrs.level : 2;
    const text = collectText(record).trim();
    if (text) {
      headings.push({
        id: `${headings.length}-${text}`,
        level,
        text,
      });
    }
  }

  const content = Array.isArray(record.content) ? record.content : [];
  for (const child of content) {
    collectHeadings(child, headings);
  }

  return headings;
}

export default function PageOutlinePanel({ content }: PageOutlinePanelProps) {
  const headings = collectHeadings(content);

  return (
    <aside className="page-outline-panel">
      <div className="surface__header">
        <ListTree size={16} />
        <h3>本文目录</h3>
      </div>
      {headings.length === 0 ? (
        <p className="workspace-empty">使用标题后会在这里生成目录。</p>
      ) : (
        <nav className="page-outline-list" aria-label="本文目录">
          {headings.map((heading) => (
            <div
              className="page-outline-list__item"
              key={heading.id}
              style={{ paddingLeft: `${Math.max(0, heading.level - 1) * 10}px` }}
            >
              {heading.text}
            </div>
          ))}
        </nav>
      )}
    </aside>
  );
}
