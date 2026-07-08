import { FileText, LoaderCircle, Search, UserRound } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import type { KnowledgeBase, Page, User } from "../api/types";
import CommandPalette from "../components/CommandPalette";
import InteractionPanel from "../components/InteractionPanel";
import PageBreadcrumbs from "../components/PageBreadcrumbs";
import PageHeaderActions from "../components/PageHeaderActions";
import PageOutlinePanel from "../components/PageOutlinePanel";
import PageTreeSidebar from "../components/PageTreeSidebar";
import RichTextEditor from "../editor/RichTextEditor";
import { useCurrentPageDraft } from "../hooks/useCurrentPageDraft";
import { usePageTree } from "../hooks/usePageTree";
import { findPagePath, flattenPageTree, isDescendantPage } from "../utils/pageTree";

interface WorkspacePageProps {
  currentUser: User;
  requestedPageId?: number | null;
  requestedKnowledgeBaseId?: number | null;
  onRequestedPageConsumed?: () => void;
}

export default function WorkspacePage({
  currentUser,
  requestedPageId = null,
  requestedKnowledgeBaseId = null,
  onRequestedPageConsumed,
}: WorkspacePageProps) {
  const pageTree = usePageTree();
  const [selectedPageId, setSelectedPageId] = useState<number | null>(null);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const handlePageSaved = useCallback(() => {
    void pageTree.reloadTree();
  }, [pageTree]);
  const draft = useCurrentPageDraft(selectedPageId, handlePageSaved);

  const flatPages = useMemo(() => flattenPageTree(pageTree.tree), [pageTree.tree]);
  const selectedPath = useMemo(
    () => (selectedPageId === null ? [] : findPagePath(pageTree.tree, selectedPageId)),
    [pageTree.tree, selectedPageId],
  );

  // 当有页面跳转请求时，先切换对应的知识库再设置页面 ID
  useEffect(() => {
    if (requestedPageId === null || requestedKnowledgeBaseId === null) {
      return;
    }

    if (pageTree.selectedKnowledgeBaseId === requestedKnowledgeBaseId) {
      setSelectedPageId(requestedPageId);
      onRequestedPageConsumed?.();
      return;
    }

    pageTree.setSelectedKnowledgeBaseId(requestedKnowledgeBaseId);
    setSelectedPageId(null);
  }, [
    pageTree.selectedKnowledgeBaseId,
    pageTree.setSelectedKnowledgeBaseId,
    requestedKnowledgeBaseId,
    requestedPageId,
    onRequestedPageConsumed,
  ]);

  // 知识库树加载完成后，设置请求的页面 ID
  useEffect(() => {
    if (requestedPageId === null || requestedKnowledgeBaseId === null) {
      return;
    }

    if (pageTree.selectedKnowledgeBaseId !== requestedKnowledgeBaseId) {
      return;
    }

    if (pageTree.isLoadingTree) {
      return;
    }

    setSelectedPageId(requestedPageId);
    onRequestedPageConsumed?.();
  }, [
    pageTree.isLoadingTree,
    pageTree.selectedKnowledgeBaseId,
    requestedKnowledgeBaseId,
    requestedPageId,
    onRequestedPageConsumed,
  ]);

  // 无跳转请求时的默认页面选择
  useEffect(() => {
    if (requestedPageId !== null) {
      return;
    }

    if (selectedPageId !== null && flatPages.some((page) => page.id === selectedPageId)) {
      return;
    }

    const recentPage = pageTree.recentPages.find((page) => flatPages.some((item) => item.id === page.id));
    setSelectedPageId(recentPage?.id ?? flatPages[0]?.id ?? null);
  }, [flatPages, pageTree.recentPages, requestedPageId, selectedPageId]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsCommandPaletteOpen(true);
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void draft.saveCurrentDraft();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [draft]);

  const createKnowledgeBase = async () => {
    const name = window.prompt("新知识库名称")?.trim();
    if (!name) {
      return;
    }

    const created = await pageTree.createKnowledgeBase(name);
    pageTree.setSelectedKnowledgeBaseId(created.id);
    setSelectedPageId(null);
  };

  const createPage = async (parentNoteId: number | null = selectedPageId) => {
    const title = window.prompt(parentNoteId === null ? "新页面标题" : "新子页面标题")?.trim();
    if (!title) {
      return null;
    }

    const created = await pageTree.createPage(title, parentNoteId);
    setSelectedPageId(created.id);
    return created;
  };

  const archivePage = async (page: Page) => {
    const shouldArchive = window.confirm(`确定归档“${page.title}”及其子页面吗？`);
    if (!shouldArchive) {
      return;
    }

    await pageTree.archivePage(page);
    if (selectedPageId === page.id || isDescendantPage(pageTree.tree, page.id, selectedPageId ?? -1)) {
      setSelectedPageId(null);
    }
  };

  const archiveKnowledgeBase = async () => {
    const current = pageTree.knowledgeBases.find((item) => item.id === pageTree.selectedKnowledgeBaseId);
    if (!current) {
      return;
    }

    const shouldArchive = window.confirm(`确定归档知识库“${current.name}”吗？归档后默认列表将隐藏它。`);
    if (!shouldArchive) {
      return;
    }

    await pageTree.archiveKnowledgeBase(current.id);
    setSelectedPageId(null);
  };

  const restoreKnowledgeBase = async (knowledgeBase: KnowledgeBase) => {
    await pageTree.restoreKnowledgeBase(knowledgeBase.id);
    pageTree.setSelectedKnowledgeBaseId(knowledgeBase.id);
    setSelectedPageId(null);
  };

  const restorePage = async (page: Page) => {
    const restored = await pageTree.restorePage(page);
    setSelectedPageId(restored.id);
  };

  const moveCurrentPage = async () => {
    if (!draft.page) {
      return;
    }

    const currentPage = draft.page;
    const movableTargets = flatPages.filter(
      (page) => page.id !== currentPage.id && !isDescendantPage(pageTree.tree, currentPage.id, page.id),
    );
    const options = movableTargets.map((page) => `${page.id}: ${page.title}`).join("\n");
    const answer = window.prompt(
      `输入目标父页面 ID；留空则移动到根部。\n\n${options || "当前没有可选父页面。"}`,
      "",
    );
    if (answer === null) {
      return;
    }

    const parentNoteId = answer.trim() ? Number(answer.trim()) : null;
    if (parentNoteId !== null && !movableTargets.some((page) => page.id === parentNoteId)) {
      window.alert("目标页面不存在，或不能移动到该页面下。");
      return;
    }

    const moved = await pageTree.movePage(currentPage, parentNoteId, 0);
    setSelectedPageId(moved.id);
    await draft.loadPage(moved.id);
  };

  const createPageFromPalette = async (title: string) => {
    const created = await pageTree.createPage(title, selectedPageId);
    setSelectedPageId(created.id);
    return created;
  };

  const renderEditor = () => {
    if (pageTree.selectedKnowledgeBaseId === null) {
      return (
        <div className="document-empty-state">
          <FileText size={24} />
          <h2>还没有知识库</h2>
          <p>先创建一个知识库，再开始整理团队文档。</p>
          <button className="primary-button" type="button" onClick={() => void createKnowledgeBase()}>
            创建知识库
          </button>
        </div>
      );
    }

    if (selectedPageId === null) {
      return (
        <div className="document-empty-state">
          <FileText size={24} />
          <h2>新建第一页</h2>
          <p>当前知识库还没有页面。创建第一页后，就可以继续添加子页面。</p>
          <button className="primary-button" type="button" onClick={() => void createPage(null)}>
            新建页面
          </button>
        </div>
      );
    }

    if (draft.isLoadingPage) {
      return (
        <div className="document-empty-state">
          <LoaderCircle size={24} className="is-spinning" />
          <h2>正在加载页面</h2>
        </div>
      );
    }

    if (draft.pageError) {
      return (
        <div className="document-empty-state">
          <FileText size={24} />
          <h2>页面加载失败</h2>
          <p>{draft.pageError}</p>
          <button className="secondary-button" type="button" onClick={() => void draft.reloadPage()}>
            重试
          </button>
        </div>
      );
    }

    if (!draft.page) {
      return null;
    }

    return (
      <article className="document-editor">
        <div className="document-editor__topline">
          <PageBreadcrumbs path={selectedPath} onSelectPage={setSelectedPageId} />
          <div className="document-editor__user">
            <UserRound size={15} />
            <span>{currentUser.display_name}</span>
          </div>
        </div>

        <div className="document-editor__header">
          <div>
            <p className="eyebrow">当前页面</p>
            <h2>{draft.draftTitle || draft.page.title}</h2>
          </div>
          <PageHeaderActions
            page={draft.page}
            draftVersion={draft.draftVersion}
            saveState={draft.saveState}
            saveMessage={draft.saveMessage}
            lastSavedAt={draft.lastSavedAt}
            hasUnsavedChanges={draft.hasUnsavedChanges}
            onSave={() => void draft.saveCurrentDraft()}
            onReload={() => void draft.reloadPage()}
            onMove={() => void moveCurrentPage()}
            onArchive={() => void archivePage(draft.page as Page)}
          />
        </div>

        <RichTextEditor
          noteId={draft.page.id}
          title={draft.draftTitle}
          content={draft.draftContent}
          onTitleChange={draft.setDraftTitle}
          onContentChange={draft.setDraftContent}
        />
        <InteractionPanel targetType="page" targetId={draft.page.id} />
      </article>
    );
  };

  return (
    <div className="knowledge-shell">
      <PageTreeSidebar
        knowledgeBases={pageTree.knowledgeBases}
        selectedKnowledgeBaseId={pageTree.selectedKnowledgeBaseId}
        tree={pageTree.tree}
        recentPages={pageTree.recentPages}
        archivedKnowledgeBases={pageTree.archivedKnowledgeBases}
        archivedPages={pageTree.archivedPages}
        selectedPageId={selectedPageId}
        isLoadingKnowledgeBases={pageTree.isLoadingKnowledgeBases}
        isLoadingTree={pageTree.isLoadingTree}
        isLoadingArchive={pageTree.isLoadingArchive}
        treeError={pageTree.treeError}
        onSelectKnowledgeBase={(id) => {
          pageTree.setSelectedKnowledgeBaseId(id);
          setSelectedPageId(null);
        }}
        onCreateKnowledgeBase={() => void createKnowledgeBase()}
        onArchiveKnowledgeBase={() => void archiveKnowledgeBase()}
        onRestoreKnowledgeBase={(knowledgeBase) => void restoreKnowledgeBase(knowledgeBase)}
        onCreateRootPage={() => void createPage(null)}
        onSelectPage={setSelectedPageId}
        onCreateChildPage={(parentPage) => void createPage(parentPage.id)}
        onArchivePage={(page) => void archivePage(page)}
        onRestorePage={(page) => void restorePage(page)}
        onReloadTree={() => void pageTree.reloadTree()}
        onReloadArchive={() => void pageTree.reloadArchive()}
      />

      <main className="page-editor-pane">
        <button className="command-trigger" type="button" onClick={() => setIsCommandPaletteOpen(true)}>
          <Search size={16} />
          <span>搜索页面或新建</span>
          <kbd>Ctrl K</kbd>
        </button>
        {renderEditor()}
      </main>

      <PageOutlinePanel content={draft.draftContent} />

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        knowledgeBaseId={pageTree.selectedKnowledgeBaseId}
        onClose={() => setIsCommandPaletteOpen(false)}
        onSelectPage={(page) => setSelectedPageId(page.id)}
        onCreatePage={createPageFromPalette}
      />
    </div>
  );
}
