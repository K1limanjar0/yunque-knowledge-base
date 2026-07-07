import { useCallback, useEffect, useState } from "react";

import { api } from "../api/client";
import type {
  ArchivePageRequest,
  CreateKnowledgeBaseRequest,
  CreatePageRequest,
  KnowledgeBase,
  MovePageRequest,
  Page,
  PageTreeNode,
} from "../api/types";

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "请求未能完成。";
}

export interface PageTreeState {
  knowledgeBases: KnowledgeBase[];
  selectedKnowledgeBaseId: number | null;
  tree: PageTreeNode[];
  recentPages: Page[];
  archivedKnowledgeBases: KnowledgeBase[];
  archivedPages: Page[];
  isLoadingKnowledgeBases: boolean;
  isLoadingTree: boolean;
  isLoadingArchive: boolean;
  treeError: string | null;
  setSelectedKnowledgeBaseId: (id: number | null) => void;
  reloadKnowledgeBases: () => Promise<void>;
  reloadTree: () => Promise<void>;
  reloadArchive: () => Promise<void>;
  createKnowledgeBase: (name: string) => Promise<KnowledgeBase>;
  archiveKnowledgeBase: (knowledgeBaseId: number) => Promise<KnowledgeBase>;
  restoreKnowledgeBase: (knowledgeBaseId: number) => Promise<KnowledgeBase>;
  createPage: (title: string, parentNoteId?: number | null) => Promise<Page>;
  movePage: (page: Page, parentNoteId: number | null, sortOrder: number) => Promise<Page>;
  archivePage: (page: Page) => Promise<Page>;
  restorePage: (page: Page) => Promise<Page>;
}

export function usePageTree(): PageTreeState {
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([]);
  const [selectedKnowledgeBaseId, setSelectedKnowledgeBaseIdState] = useState<number | null>(null);
  const [tree, setTree] = useState<PageTreeNode[]>([]);
  const [recentPages, setRecentPages] = useState<Page[]>([]);
  const [archivedKnowledgeBases, setArchivedKnowledgeBases] = useState<KnowledgeBase[]>([]);
  const [archivedPages, setArchivedPages] = useState<Page[]>([]);
  const [isLoadingKnowledgeBases, setIsLoadingKnowledgeBases] = useState(false);
  const [isLoadingTree, setIsLoadingTree] = useState(false);
  const [isLoadingArchive, setIsLoadingArchive] = useState(false);
  const [treeError, setTreeError] = useState<string | null>(null);

  const setSelectedKnowledgeBaseId = useCallback((id: number | null) => {
    setSelectedKnowledgeBaseIdState(id);
    if (typeof window !== "undefined") {
      if (id === null) {
        window.localStorage.removeItem("selectedKnowledgeBaseId");
      } else {
        window.localStorage.setItem("selectedKnowledgeBaseId", String(id));
      }
    }
  }, []);

  const reloadKnowledgeBases = useCallback(async () => {
    setIsLoadingKnowledgeBases(true);
    setTreeError(null);

    try {
      const response = await api<KnowledgeBase[]>("/api/knowledge-bases");
      setKnowledgeBases(response);
      setSelectedKnowledgeBaseIdState((current) => {
        if (current !== null && response.some((kb) => kb.id === current)) {
          return current;
        }

        const stored =
          typeof window !== "undefined"
            ? Number(window.localStorage.getItem("selectedKnowledgeBaseId"))
            : NaN;
        if (Number.isFinite(stored) && response.some((kb) => kb.id === stored)) {
          return stored;
        }

        return response[0]?.id ?? null;
      });
    } catch (error) {
      setTreeError(getErrorMessage(error));
    } finally {
      setIsLoadingKnowledgeBases(false);
    }
  }, []);

  const reloadTree = useCallback(async () => {
    if (selectedKnowledgeBaseId === null) {
      setTree([]);
      setRecentPages([]);
      return;
    }

    setIsLoadingTree(true);
    setTreeError(null);

    try {
      const [treeResponse, recentResponse] = await Promise.all([
        api<PageTreeNode[]>(`/api/pages/tree?knowledge_base_id=${selectedKnowledgeBaseId}`),
        api<Page[]>(`/api/pages/recent?knowledge_base_id=${selectedKnowledgeBaseId}`),
      ]);
      setTree(treeResponse);
      setRecentPages(recentResponse);
    } catch (error) {
      setTreeError(getErrorMessage(error));
    } finally {
      setIsLoadingTree(false);
    }
  }, [selectedKnowledgeBaseId]);

  const reloadArchive = useCallback(async () => {
    setIsLoadingArchive(true);
    setTreeError(null);

    try {
      const [knowledgeBaseResponse, pageResponse] = await Promise.all([
        api<KnowledgeBase[]>("/api/knowledge-bases/archived"),
        selectedKnowledgeBaseId === null
          ? Promise.resolve([] as Page[])
          : api<Page[]>(`/api/pages/archived?knowledge_base_id=${selectedKnowledgeBaseId}`),
      ]);
      setArchivedKnowledgeBases(knowledgeBaseResponse);
      setArchivedPages(pageResponse);
    } catch (error) {
      setTreeError(getErrorMessage(error));
    } finally {
      setIsLoadingArchive(false);
    }
  }, [selectedKnowledgeBaseId]);

  const createKnowledgeBase = useCallback(
    async (name: string) => {
      const created = await api<KnowledgeBase>("/api/knowledge-bases", {
        method: "POST",
        body: ({ name } satisfies CreateKnowledgeBaseRequest) as unknown as BodyInit,
      });
      await reloadKnowledgeBases();
      setSelectedKnowledgeBaseId(created.id);
      return created;
    },
    [reloadKnowledgeBases, setSelectedKnowledgeBaseId],
  );

  const archiveKnowledgeBase = useCallback(
    async (knowledgeBaseId: number) => {
      const archived = await api<KnowledgeBase>(`/api/knowledge-bases/${knowledgeBaseId}/archive`, {
        method: "POST",
      });
      await reloadKnowledgeBases();
      await reloadArchive();
      return archived;
    },
    [reloadArchive, reloadKnowledgeBases],
  );

  const restoreKnowledgeBase = useCallback(
    async (knowledgeBaseId: number) => {
      const restored = await api<KnowledgeBase>(`/api/knowledge-bases/${knowledgeBaseId}/restore`, {
        method: "POST",
      });
      await reloadKnowledgeBases();
      await reloadArchive();
      return restored;
    },
    [reloadArchive, reloadKnowledgeBases],
  );

  const createPage = useCallback(
    async (title: string, parentNoteId: number | null = null) => {
      if (selectedKnowledgeBaseId === null) {
        throw new Error("请先选择知识库。");
      }

      const created = await api<Page>("/api/pages", {
        method: "POST",
        body: ({
          knowledge_base_id: selectedKnowledgeBaseId,
          parent_note_id: parentNoteId,
          title,
        } satisfies CreatePageRequest) as unknown as BodyInit,
      });
      await reloadTree();
      return created;
    },
    [reloadTree, selectedKnowledgeBaseId],
  );

  const movePage = useCallback(
    async (page: Page, parentNoteId: number | null, sortOrder: number) => {
      const moved = await api<Page>(`/api/pages/${page.id}/move`, {
        method: "POST",
        body: ({
          parent_note_id: parentNoteId,
          sort_order: sortOrder,
          version: page.version,
        } satisfies MovePageRequest) as unknown as BodyInit,
      });
      await reloadTree();
      return moved;
    },
    [reloadTree],
  );

  const archivePage = useCallback(
    async (page: Page) => {
      const archived = await api<Page>(`/api/pages/${page.id}/archive`, {
        method: "POST",
        body: ({ version: page.version } satisfies ArchivePageRequest) as unknown as BodyInit,
      });
      await reloadTree();
      await reloadArchive();
      return archived;
    },
    [reloadArchive, reloadTree],
  );

  const restorePage = useCallback(
    async (page: Page) => {
      const restored = await api<Page>(`/api/pages/${page.id}/restore`, {
        method: "POST",
        body: ({ restore_descendants: true }) as unknown as BodyInit,
      });
      await reloadTree();
      await reloadArchive();
      return restored;
    },
    [reloadArchive, reloadTree],
  );

  useEffect(() => {
    void reloadKnowledgeBases();
  }, [reloadKnowledgeBases]);

  useEffect(() => {
    void reloadTree();
  }, [reloadTree]);

  useEffect(() => {
    void reloadArchive();
  }, [reloadArchive]);

  return {
    knowledgeBases,
    selectedKnowledgeBaseId,
    tree,
    recentPages,
    archivedKnowledgeBases,
    archivedPages,
    isLoadingKnowledgeBases,
    isLoadingTree,
    isLoadingArchive,
    treeError,
    setSelectedKnowledgeBaseId,
    reloadKnowledgeBases,
    reloadTree,
    reloadArchive,
    createKnowledgeBase,
    archiveKnowledgeBase,
    restoreKnowledgeBase,
    createPage,
    movePage,
    archivePage,
    restorePage,
  };
}
