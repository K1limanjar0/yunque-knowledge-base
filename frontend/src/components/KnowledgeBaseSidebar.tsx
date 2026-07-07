import { Database, Pencil, Plus, RefreshCcw, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

import { api } from "../api/client";
import type { CreateKnowledgeBaseRequest, KnowledgeBase, UpdateKnowledgeBaseRequest } from "../api/types";

interface KnowledgeBaseSidebarProps {
  selectedKnowledgeBaseId: number | null;
  onSelectKnowledgeBase: (knowledgeBaseId: number | null) => void;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "请求未能完成。";
}

const defaultCreateForm = {
  name: "",
  description: "",
};

export default function KnowledgeBaseSidebar({
  selectedKnowledgeBaseId,
  onSelectKnowledgeBase,
}: KnowledgeBaseSidebarProps) {
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(defaultCreateForm);

  const selectedKnowledgeBase = useMemo(
    () => knowledgeBases.find((knowledgeBase) => knowledgeBase.id === selectedKnowledgeBaseId) ?? null,
    [knowledgeBases, selectedKnowledgeBaseId],
  );

  const loadKnowledgeBases = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await api<KnowledgeBase[]>("/api/knowledge-bases");
      setKnowledgeBases(response);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadKnowledgeBases();
  }, [loadKnowledgeBases]);

  useEffect(() => {
    if (knowledgeBases.length === 0) {
      if (selectedKnowledgeBaseId !== null) {
        onSelectKnowledgeBase(null);
      }
      return;
    }

    if (
      selectedKnowledgeBaseId === null ||
      !knowledgeBases.some((knowledgeBase) => knowledgeBase.id === selectedKnowledgeBaseId)
    ) {
      onSelectKnowledgeBase(knowledgeBases[0].id);
    }
  }, [knowledgeBases, onSelectKnowledgeBase, selectedKnowledgeBaseId]);

  const handleCreateKnowledgeBase = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const payload: CreateKnowledgeBaseRequest = {
      name: createForm.name.trim(),
      description: createForm.description.trim() || undefined,
    };

    if (!payload.name) {
      setErrorMessage("知识库名称不能为空。");
      return;
    }

    setPendingAction("create");
    setErrorMessage(null);
    setNoticeMessage(null);

    try {
      const created = await api<KnowledgeBase>("/api/knowledge-bases", {
        method: "POST",
        body: payload as unknown as BodyInit,
      });
      setKnowledgeBases((current) => [...current, created]);
      setCreateForm(defaultCreateForm);
      setIsCreateOpen(false);
      setNoticeMessage(`已创建知识库“${created.name}”。`);
      onSelectKnowledgeBase(created.id);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  };

  const handleRenameKnowledgeBase = async () => {
    if (!selectedKnowledgeBase) {
      return;
    }

    const nextName = window.prompt("重命名知识库", selectedKnowledgeBase.name)?.trim();
    if (!nextName || nextName === selectedKnowledgeBase.name) {
      return;
    }

    setPendingAction(`rename-${selectedKnowledgeBase.id}`);
    setErrorMessage(null);
    setNoticeMessage(null);

    try {
      const updated = await api<KnowledgeBase>(`/api/knowledge-bases/${selectedKnowledgeBase.id}`, {
        method: "PATCH",
        body: ({ name: nextName } satisfies UpdateKnowledgeBaseRequest) as unknown as BodyInit,
      });
      setKnowledgeBases((current) =>
        current.map((knowledgeBase) =>
          knowledgeBase.id === selectedKnowledgeBase.id ? updated : knowledgeBase,
        ),
      );
      setNoticeMessage(`已重命名为“${updated.name}”。`);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  };

  const handleDeleteKnowledgeBase = async () => {
    if (!selectedKnowledgeBase) {
      return;
    }

    const shouldDelete = window.confirm(`确定删除知识库“${selectedKnowledgeBase.name}”吗？`);
    if (!shouldDelete) {
      return;
    }

    setPendingAction(`delete-${selectedKnowledgeBase.id}`);
    setErrorMessage(null);
    setNoticeMessage(null);

    try {
      await api(`/api/knowledge-bases/${selectedKnowledgeBase.id}`, {
        method: "DELETE",
      });
      const remainingKnowledgeBases = knowledgeBases.filter(
        (knowledgeBase) => knowledgeBase.id !== selectedKnowledgeBase.id,
      );
      setKnowledgeBases(remainingKnowledgeBases);
      onSelectKnowledgeBase(remainingKnowledgeBases[0]?.id ?? null);
      setNoticeMessage(`已删除知识库“${selectedKnowledgeBase.name}”。`);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  };

  return (
    <aside className="surface workspace-pane workspace-pane--sidebar">
      <div className="workspace-pane__header">
        <div className="surface__header">
          <Database size={18} />
          <h3>知识库</h3>
        </div>
        <div className="row-actions">
          <button
            className="tertiary-button"
            type="button"
            onClick={() => setIsCreateOpen((current) => !current)}
            disabled={pendingAction === "create"}
          >
            {isCreateOpen ? <X size={16} /> : <Plus size={16} />}
            <span>{isCreateOpen ? "收起" : "新建"}</span>
          </button>
          <button className="tertiary-button" type="button" onClick={() => void loadKnowledgeBases()} disabled={isLoading}>
            <RefreshCcw size={16} />
            <span>刷新</span>
          </button>
        </div>
      </div>

      {isCreateOpen ? (
        <form className="compact-form" onSubmit={handleCreateKnowledgeBase}>
          <input
            type="text"
            value={createForm.name}
            onChange={(event) => setCreateForm((current) => ({ ...current, name: event.target.value }))}
            placeholder="知识库名称"
            maxLength={120}
            required
          />
          <input
            type="text"
            value={createForm.description}
            onChange={(event) =>
              setCreateForm((current) => ({ ...current, description: event.target.value }))
            }
            placeholder="描述（可选）"
            maxLength={240}
          />
          <div className="row-actions">
            <button className="primary-button" type="submit" disabled={pendingAction === "create"}>
              <Plus size={16} />
              <span>{pendingAction === "create" ? "创建中..." : "创建"}</span>
            </button>
            <button
              className="tertiary-button"
              type="button"
              onClick={() => {
                setCreateForm(defaultCreateForm);
                setIsCreateOpen(false);
              }}
            >
              取消
            </button>
          </div>
        </form>
      ) : null}

      {errorMessage ? (
        <div className="form-message form-message--error" role="alert">
          {errorMessage}
        </div>
      ) : null}
      {noticeMessage ? <div className="form-message form-message--success">{noticeMessage}</div> : null}

      <div className="workspace-list">
        {isLoading ? (
          <p className="workspace-empty">正在加载知识库...</p>
        ) : knowledgeBases.length === 0 ? (
          <p className="workspace-empty">还没有知识库，点击“新建”开始。</p>
        ) : (
          knowledgeBases.map((knowledgeBase) => {
            const isActive = knowledgeBase.id === selectedKnowledgeBaseId;

            return (
              <button
                key={knowledgeBase.id}
                className={`workspace-list__item${isActive ? " is-active" : ""}`}
                type="button"
                onClick={() => onSelectKnowledgeBase(knowledgeBase.id)}
              >
                <strong>{knowledgeBase.name}</strong>
                <span>{knowledgeBase.description || "暂无描述"}</span>
              </button>
            );
          })
        )}
      </div>

      <div className="workspace-pane__footer">
        <div className="row-actions">
          <button
            className="secondary-button"
            type="button"
            onClick={() => void handleRenameKnowledgeBase()}
            disabled={!selectedKnowledgeBase || pendingAction !== null}
          >
            <Pencil size={16} />
            <span>重命名</span>
          </button>
          <button
            className="tertiary-button workspace-button--danger"
            type="button"
            onClick={() => void handleDeleteKnowledgeBase()}
            disabled={!selectedKnowledgeBase || pendingAction !== null}
          >
            <Trash2 size={16} />
            <span>删除</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
