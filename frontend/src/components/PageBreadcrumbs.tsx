import { ChevronRight, Home } from "lucide-react";

import type { PageTreeNode } from "../api/types";

interface PageBreadcrumbsProps {
  path: PageTreeNode[];
  onSelectPage: (pageId: number) => void;
}

export default function PageBreadcrumbs({ path, onSelectPage }: PageBreadcrumbsProps) {
  if (path.length === 0) {
    return (
      <div className="page-breadcrumbs">
        <Home size={15} />
        <span>未选择页面</span>
      </div>
    );
  }

  return (
    <nav className="page-breadcrumbs" aria-label="页面路径">
      <Home size={15} />
      {path.map((page, index) => (
        <span className="page-breadcrumbs__segment" key={page.id}>
          {index > 0 ? <ChevronRight size={14} /> : null}
          <button type="button" onClick={() => onSelectPage(page.id)}>
            {page.title}
          </button>
        </span>
      ))}
    </nav>
  );
}
