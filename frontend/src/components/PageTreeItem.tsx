import { ChevronDown, ChevronRight, FileText, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import type { PageTreeNode } from "../api/types";

interface PageTreeItemProps {
  page: PageTreeNode;
  depth: number;
  selectedPageId: number | null;
  onSelectPage: (pageId: number) => void;
  onCreateChildPage: (parentPage: PageTreeNode) => void;
  onArchivePage: (page: PageTreeNode) => void;
}

export default function PageTreeItem({
  page,
  depth,
  selectedPageId,
  onSelectPage,
  onCreateChildPage,
  onArchivePage,
}: PageTreeItemProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const hasChildren = page.children.length > 0;

  return (
    <div className="page-tree-item">
      <div
        className={`page-tree-item__row${selectedPageId === page.id ? " is-active" : ""}`}
        style={{ paddingLeft: `${8 + depth * 16}px` }}
      >
        <button
          className="page-tree-item__toggle"
          type="button"
          onClick={() => setIsExpanded((current) => !current)}
          disabled={!hasChildren}
          title={hasChildren ? "展开或收起" : "没有子页面"}
        >
          {hasChildren ? (
            isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />
          ) : (
            <FileText size={15} />
          )}
        </button>
        <button className="page-tree-item__title" type="button" onClick={() => onSelectPage(page.id)}>
          <span>{page.icon ?? ""}</span>
          <strong>{page.title}</strong>
        </button>
        <div className="page-tree-item__menu">
          <button
            className="icon-button"
            type="button"
            onClick={() => setIsMenuOpen((current) => !current)}
            title="页面操作"
          >
            <MoreHorizontal size={15} />
          </button>
          {isMenuOpen ? (
            <div className="page-tree-item__popover">
              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  onCreateChildPage(page);
                }}
              >
                <Plus size={14} />
                <span>新建子页面</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  onArchivePage(page);
                }}
              >
                <Trash2 size={14} />
                <span>归档页面</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {hasChildren && isExpanded ? (
        <div className="page-tree-item__children">
          {page.children.map((child) => (
            <PageTreeItem
              key={child.id}
              page={child}
              depth={depth + 1}
              selectedPageId={selectedPageId}
              onSelectPage={onSelectPage}
              onCreateChildPage={onCreateChildPage}
              onArchivePage={onArchivePage}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
