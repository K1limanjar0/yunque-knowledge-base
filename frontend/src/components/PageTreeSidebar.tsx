import { Archive, BookOpen, Clock3, FilePlus2, Plus, RefreshCw, RotateCcw } from "lucide-react";

import type { KnowledgeBase, Page, PageTreeNode } from "../api/types";
import { formatApiDateTime } from "../utils/date";
import PageTree from "./PageTree";

interface PageTreeSidebarProps {
  knowledgeBases: KnowledgeBase[];
  selectedKnowledgeBaseId: number | null;
  tree: PageTreeNode[];
  recentPages: Page[];
  archivedKnowledgeBases: KnowledgeBase[];
  archivedPages: Page[];
  selectedPageId: number | null;
  isLoadingKnowledgeBases: boolean;
  isLoadingTree: boolean;
  isLoadingArchive: boolean;
  treeError: string | null;
  onSelectKnowledgeBase: (id: number | null) => void;
  onCreateKnowledgeBase: () => void;
  onArchiveKnowledgeBase: () => void;
  onRestoreKnowledgeBase: (knowledgeBase: KnowledgeBase) => void;
  onCreateRootPage: () => void;
  onSelectPage: (pageId: number) => void;
  onCreateChildPage: (parentPage: PageTreeNode) => void;
  onArchivePage: (page: PageTreeNode) => void;
  onRestorePage: (page: Page) => void;
  onReloadTree: () => void;
  onReloadArchive: () => void;
}

export default function PageTreeSidebar({
  knowledgeBases,
  selectedKnowledgeBaseId,
  tree,
  recentPages,
  archivedKnowledgeBases,
  archivedPages,
  selectedPageId,
  isLoadingKnowledgeBases,
  isLoadingTree,
  isLoadingArchive,
  treeError,
  onSelectKnowledgeBase,
  onCreateKnowledgeBase,
  onArchiveKnowledgeBase,
  onRestoreKnowledgeBase,
  onCreateRootPage,
  onSelectPage,
  onCreateChildPage,
  onArchivePage,
  onRestorePage,
  onReloadTree,
  onReloadArchive,
}: PageTreeSidebarProps) {
  return (
    <aside className="page-tree-sidebar">
      <div className="page-tree-sidebar__header">
        <div className="surface__header">
          <BookOpen size={17} />
          <h3>文档空间</h3>
        </div>
        <button className="icon-button" type="button" onClick={onCreateKnowledgeBase} title="新建知识库">
          <Plus size={16} />
        </button>
      </div>

      <label className="kb-switcher">
        <span className="eyebrow">知识库</span>
        <select
          value={selectedKnowledgeBaseId ?? ""}
          onChange={(event) => onSelectKnowledgeBase(event.target.value ? Number(event.target.value) : null)}
          disabled={isLoadingKnowledgeBases || knowledgeBases.length === 0}
        >
          {knowledgeBases.length === 0 ? <option value="">暂无知识库</option> : null}
          {knowledgeBases.map((knowledgeBase) => (
            <option key={knowledgeBase.id} value={knowledgeBase.id}>
              {knowledgeBase.name}
            </option>
          ))}
        </select>
      </label>

      <div className="page-tree-sidebar__actions">
        <button className="primary-button primary-button--wide" type="button" onClick={onCreateRootPage}>
          <FilePlus2 size={16} />
          <span>新建页面</span>
        </button>
        <button className="icon-button" type="button" onClick={onReloadTree} disabled={isLoadingTree} title="刷新">
          <RefreshCw size={16} className={isLoadingTree ? "is-spinning" : ""} />
        </button>
        <button
          className="icon-button"
          type="button"
          onClick={onArchiveKnowledgeBase}
          disabled={selectedKnowledgeBaseId === null}
          title="归档知识库"
        >
          <Archive size={16} />
        </button>
      </div>

      {treeError ? (
        <div className="form-message form-message--error" role="alert">
          {treeError}
        </div>
      ) : null}

      <section className="page-tree-sidebar__section">
        <div className="page-tree-sidebar__section-header">
          <span className="eyebrow">页面树</span>
        </div>
        {isLoadingTree ? (
          <p className="workspace-empty">正在加载页面...</p>
        ) : (
          <PageTree
            pages={tree}
            selectedPageId={selectedPageId}
            onSelectPage={onSelectPage}
            onCreateChildPage={onCreateChildPage}
            onArchivePage={onArchivePage}
          />
        )}
      </section>

      <section className="page-tree-sidebar__section page-tree-sidebar__section--recent">
        <div className="page-tree-sidebar__section-header">
          <Clock3 size={14} />
          <span className="eyebrow">最近编辑</span>
        </div>
        <div className="recent-page-list">
          {recentPages.length === 0 ? (
            <p className="workspace-empty">暂无最近页面。</p>
          ) : (
            recentPages.slice(0, 6).map((page) => (
              <button key={page.id} type="button" onClick={() => onSelectPage(page.id)}>
                <strong>{page.title}</strong>
                <span>{formatApiDateTime(page.updated_at)}</span>
              </button>
            ))
          )}
        </div>
      </section>

      <section className="page-tree-sidebar__section archive-panel">
        <div className="page-tree-sidebar__section-header">
          <Archive size={14} />
          <span className="eyebrow">归档箱</span>
          <button
            className="icon-button icon-button--small"
            type="button"
            onClick={onReloadArchive}
            disabled={isLoadingArchive}
            title="刷新归档箱"
          >
            <RefreshCw size={13} className={isLoadingArchive ? "is-spinning" : ""} />
          </button>
        </div>

        <div className="archive-panel__group">
          <span>知识库</span>
          {archivedKnowledgeBases.length === 0 ? (
            <p className="workspace-empty">暂无归档知识库。</p>
          ) : (
            archivedKnowledgeBases.map((knowledgeBase) => (
              <button key={knowledgeBase.id} type="button" onClick={() => onRestoreKnowledgeBase(knowledgeBase)}>
                <strong>{knowledgeBase.name}</strong>
                <RotateCcw size={13} />
              </button>
            ))
          )}
        </div>

        <div className="archive-panel__group">
          <span>页面</span>
          {archivedPages.length === 0 ? (
            <p className="workspace-empty">暂无归档页面。</p>
          ) : (
            archivedPages.slice(0, 8).map((page) => (
              <button key={page.id} type="button" onClick={() => onRestorePage(page)}>
                <strong>{page.title}</strong>
                <RotateCcw size={13} />
              </button>
            ))
          )}
        </div>
      </section>
    </aside>
  );
}
