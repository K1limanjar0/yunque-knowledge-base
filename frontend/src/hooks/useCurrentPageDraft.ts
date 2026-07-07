import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ApiError, api } from "../api/client";
import type { Page, RichTextContent, UpdatePageRequest } from "../api/types";
import type { SaveState } from "../components/SaveStatus";
import { didDraftStayUnchangedDuringSave, hasDraftChanges, type SavedSnapshot } from "../utils/noteDraft";

const EMPTY_DOCUMENT: RichTextContent = {
  type: "doc",
  content: [],
};

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "请求未能完成。";
}

function normalizeContent(content: RichTextContent): RichTextContent {
  if (
    content &&
    typeof content === "object" &&
    "type" in content &&
    typeof content.type === "string"
  ) {
    return content;
  }

  return EMPTY_DOCUMENT;
}

function serializeContent(content: RichTextContent): string {
  return JSON.stringify(normalizeContent(content));
}

export interface CurrentPageDraftState {
  page: Page | null;
  draftTitle: string;
  draftContent: RichTextContent;
  draftVersion: number | null;
  saveState: SaveState;
  saveMessage: string | null;
  lastSavedAt: string | null;
  hasUnsavedChanges: boolean;
  isLoadingPage: boolean;
  pageError: string | null;
  setDraftTitle: (title: string) => void;
  setDraftContent: (content: RichTextContent) => void;
  loadPage: (pageId: number | null) => Promise<void>;
  saveCurrentDraft: () => Promise<void>;
  reloadPage: () => Promise<void>;
}

export function useCurrentPageDraft(
  pageId: number | null,
  onPageSaved?: (page: Page) => void,
): CurrentPageDraftState {
  const [page, setPage] = useState<Page | null>(null);
  const [draftTitle, setDraftTitleState] = useState("");
  const [draftContent, setDraftContentState] = useState<RichTextContent>(EMPTY_DOCUMENT);
  const [draftVersion, setDraftVersion] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [isLoadingPage, setIsLoadingPage] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<SavedSnapshot>({
    noteId: null,
    title: "",
    content: serializeContent(EMPTY_DOCUMENT),
  });

  const selectedPageIdRef = useRef<number | null>(null);
  const saveAttemptRef = useRef(0);
  const draftTitleRef = useRef(draftTitle);
  const serializedDraftContent = useMemo(() => serializeContent(draftContent), [draftContent]);
  const serializedDraftContentRef = useRef(serializedDraftContent);

  const hasUnsavedChanges = useMemo(() => {
    return hasDraftChanges({
      selectedNoteId: pageId,
      snapshot: savedSnapshot,
      draftTitle,
      serializedDraftContent,
    });
  }, [draftTitle, pageId, savedSnapshot, serializedDraftContent]);

  const resetDraft = useCallback(() => {
    saveAttemptRef.current += 1;
    draftTitleRef.current = "";
    serializedDraftContentRef.current = serializeContent(EMPTY_DOCUMENT);
    setPage(null);
    setDraftTitleState("");
    setDraftContentState(EMPTY_DOCUMENT);
    setDraftVersion(null);
    setSaveState("idle");
    setSaveMessage(null);
    setLastSavedAt(null);
    setSavedSnapshot({
      noteId: null,
      title: "",
      content: serializeContent(EMPTY_DOCUMENT),
    });
  }, []);

  const hydratePage = useCallback((loadedPage: Page) => {
    const normalizedContent = normalizeContent(loadedPage.content_json);
    const serializedContent = serializeContent(normalizedContent);
    draftTitleRef.current = loadedPage.title;
    serializedDraftContentRef.current = serializedContent;
    setPage(loadedPage);
    setDraftTitleState(loadedPage.title);
    setDraftContentState(normalizedContent);
    setDraftVersion(loadedPage.version);
    setLastSavedAt(loadedPage.updated_at);
    setSaveState("idle");
    setSaveMessage(null);
    setSavedSnapshot({
      noteId: loadedPage.id,
      title: loadedPage.title,
      content: serializedContent,
    });
  }, []);

  const loadPage = useCallback(
    async (targetPageId: number | null) => {
      selectedPageIdRef.current = targetPageId;

      if (targetPageId === null) {
        resetDraft();
        setIsLoadingPage(false);
        setPageError(null);
        return;
      }

      setIsLoadingPage(true);
      setPageError(null);

      try {
        const response = await api<Page>(`/api/pages/${targetPageId}`);
        if (selectedPageIdRef.current !== targetPageId) {
          return;
        }
        hydratePage(response);
      } catch (error) {
        if (selectedPageIdRef.current !== targetPageId) {
          return;
        }
        resetDraft();
        setPageError(getErrorMessage(error));
      } finally {
        if (selectedPageIdRef.current === targetPageId) {
          setIsLoadingPage(false);
        }
      }
    },
    [hydratePage, resetDraft],
  );

  const setDraftTitle = useCallback((title: string) => {
    draftTitleRef.current = title;
    setDraftTitleState(title);
  }, []);

  const setDraftContent = useCallback((content: RichTextContent) => {
    serializedDraftContentRef.current = serializeContent(content);
    setDraftContentState(content);
  }, []);

  const saveCurrentDraft = useCallback(async () => {
    if (pageId === null || draftVersion === null || saveState === "saving" || saveState === "conflict") {
      return;
    }

    if (!hasUnsavedChanges) {
      return;
    }

    const title = draftTitle.trim();
    if (!title) {
      setSaveState("error");
      setSaveMessage("标题不能为空。");
      return;
    }

    const saveAttemptId = ++saveAttemptRef.current;
    const savedDraftTitle = draftTitle;
    const contentKey = serializedDraftContent;
    setSaveState("saving");
    setSaveMessage(null);

    try {
      const updated = await api<Page>(`/api/pages/${pageId}`, {
        method: "PATCH",
        body: ({
          title,
          content_json: draftContent,
          version: draftVersion,
        } satisfies UpdatePageRequest) as unknown as BodyInit,
      });

      if (
        saveAttemptRef.current !== saveAttemptId ||
        selectedPageIdRef.current !== pageId ||
        updated.id !== pageId
      ) {
        return;
      }

      const draftWasUnchanged = didDraftStayUnchangedDuringSave({
        savedDraftTitle,
        savedSerializedContent: contentKey,
        currentDraftTitle: draftTitleRef.current,
        currentSerializedContent: serializedDraftContentRef.current,
      });

      setSavedSnapshot({
        noteId: updated.id,
        title: updated.title,
        content: contentKey,
      });
      setDraftVersion(updated.version);
      setLastSavedAt(updated.updated_at);
      setPage(updated);
      onPageSaved?.(updated);

      if (draftWasUnchanged) {
        draftTitleRef.current = updated.title;
        setDraftTitleState(updated.title);
        setSaveState("saved");
      } else {
        setSaveState("dirty");
      }
      setSaveMessage(null);
    } catch (error) {
      if (saveAttemptRef.current !== saveAttemptId || selectedPageIdRef.current !== pageId) {
        return;
      }

      if (error instanceof ApiError && error.status === 409) {
        setSaveState("conflict");
        setSaveMessage("版本冲突，请重新加载当前页面后再保存。");
        return;
      }

      setSaveState("error");
      setSaveMessage(getErrorMessage(error));
    }
  }, [
    draftContent,
    draftTitle,
    draftVersion,
    hasUnsavedChanges,
    onPageSaved,
    pageId,
    saveState,
    serializedDraftContent,
  ]);

  const reloadPage = useCallback(async () => {
    await loadPage(pageId);
  }, [loadPage, pageId]);

  useEffect(() => {
    selectedPageIdRef.current = pageId;
    void loadPage(pageId);
  }, [loadPage, pageId]);

  useEffect(() => {
    if (pageId === null || draftVersion === null || saveState === "saving" || saveState === "conflict") {
      return;
    }

    if (hasUnsavedChanges) {
      setSaveState("dirty");
      setSaveMessage(null);
    } else if (saveState === "dirty" || saveState === "error") {
      setSaveState("idle");
      setSaveMessage(null);
    }
  }, [draftVersion, hasUnsavedChanges, pageId, saveState]);

  return {
    page,
    draftTitle,
    draftContent,
    draftVersion,
    saveState,
    saveMessage,
    lastSavedAt,
    hasUnsavedChanges,
    isLoadingPage,
    pageError,
    setDraftTitle,
    setDraftContent,
    loadPage,
    saveCurrentDraft,
    reloadPage,
  };
}
