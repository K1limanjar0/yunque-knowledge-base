import type { PageTreeNode } from "../api/types";
import PageTreeItem from "./PageTreeItem";

interface PageTreeProps {
  pages: PageTreeNode[];
  selectedPageId: number | null;
  onSelectPage: (pageId: number) => void;
  onCreateChildPage: (parentPage: PageTreeNode) => void;
  onArchivePage: (page: PageTreeNode) => void;
}

export default function PageTree({
  pages,
  selectedPageId,
  onSelectPage,
  onCreateChildPage,
  onArchivePage,
}: PageTreeProps) {
  if (pages.length === 0) {
    return <p className="workspace-empty">当前知识库还没有页面。</p>;
  }

  return (
    <div className="page-tree" role="tree">
      {pages.map((page) => (
        <PageTreeItem
          key={page.id}
          page={page}
          depth={0}
          selectedPageId={selectedPageId}
          onSelectPage={onSelectPage}
          onCreateChildPage={onCreateChildPage}
          onArchivePage={onArchivePage}
        />
      ))}
    </div>
  );
}
