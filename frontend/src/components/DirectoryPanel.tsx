import {
  ArrowRightLeft,
  FilePenLine,
  FolderOpen,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { api } from "../api/client";
import type {
  CreateGroupRequest,
  CreateNoteRequest,
  Group,
  MoveNoteRequest,
  Note,
  UpdateGroupRequest,
  UpdateNoteTitleRequest,
} from "../api/types";
import { formatApiDateTime } from "../utils/date";

interface DirectoryPanelProps {
  knowledgeBaseId: number | null;
  noteListReloadToken?: number;
  selectedGroupId: number | null;
  selectedNoteId: number | null;
  onSelectGroup: (groupId: number | null) => void;
  onSelectNote: (noteId: number | null) => void;
  onSelectedNoteUpdated?: (note: Note) => void;
  onSelectedNoteRefresh: () => void;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "请求未能完成。";
}

const defaultNoteDocument = {
  type: "doc",
  content: [],
};

export default function DirectoryPanel({
  knowledgeBaseId,
  noteListReloadToken = 0,
  selectedGroupId,
  selectedNoteId,
  onSelectGroup,
  onSelectNote,
  onSelectedNoteUpdated,
  onSelectedNoteRefresh,
}: DirectoryPanelProps) {
  const [groups, setGroups] = useState<Group[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [isLoadingGroups, setIsLoadingGroups] = useState(false);
  const [isLoadingNotes, setIsLoadingNotes] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [createGroupName, setCreateGroupName] = useState("");
  const [isCreateNoteOpen, setIsCreateNoteOpen] = useState(false);
  const [createNoteTitle, setCreateNoteTitle] = useState("");
  const [createNoteGroupId, setCreateNoteGroupId] = useState<number | null>(null);
  const [moveTargetGroupId, setMoveTargetGroupId] = useState<number | null>(null);
  const autoSelectedGroupKnowledgeBaseId = useRef<number | null>(null);

  const selectedGroup = useMemo(
    () => groups.find((group) => group.id === selectedGroupId) ?? null,
    [groups, selectedGroupId],
  );
  const selectedNote = useMemo(
    () => notes.find((note) => note.id === selectedNoteId) ?? null,
    [notes, selectedNoteId],
  );
  const groupNameById = useMemo(
    () =>
      new Map(groups.map((group) => [group.id, group.name])),
    [groups],
  );

  const loadGroups = useCallback(async () => {
    if (knowledgeBaseId === null) {
      setGroups([]);
      setIsLoadingGroups(false);
      return;
    }

    setIsLoadingGroups(true);
    setErrorMessage(null);

    try {
      const response = await api<Group[]>(`/api/groups?knowledge_base_id=${knowledgeBaseId}`);
      setGroups(response);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsLoadingGroups(false);
    }
  }, [knowledgeBaseId]);

  const loadNotes = useCallback(async () => {
    if (knowledgeBaseId === null) {
      setNotes([]);
      setIsLoadingNotes(false);
      return;
    }

    setIsLoadingNotes(true);
    setErrorMessage(null);

    const params = new URLSearchParams({
      knowledge_base_id: String(knowledgeBaseId),
    });
    if (selectedGroupId !== null) {
      params.set("group_id", String(selectedGroupId));
    }
    if (searchKeyword.trim()) {
      params.set("keyword", searchKeyword.trim());
    }

    try {
      const response = await api<Note[]>(`/api/notes?${params.toString()}`);
      setNotes(response);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsLoadingNotes(false);
    }
  }, [knowledgeBaseId, searchKeyword, selectedGroupId]);

  useEffect(() => {
    autoSelectedGroupKnowledgeBaseId.current = null;
    setSearchKeyword("");
    setNotes([]);
    setGroups([]);
    setIsCreateGroupOpen(false);
    setIsCreateNoteOpen(false);
    setCreateGroupName("");
    setCreateNoteTitle("");
    setCreateNoteGroupId(null);
    setMoveTargetGroupId(null);

    if (knowledgeBaseId === null) {
      onSelectGroup(null);
      onSelectNote(null);
      return;
    }

    void loadGroups();
  }, [knowledgeBaseId, loadGroups, onSelectGroup, onSelectNote]);

  useEffect(() => {
    if (knowledgeBaseId === null) {
      return;
    }

    if (selectedGroupId !== null && !groups.some((group) => group.id === selectedGroupId)) {
      onSelectGroup(groups[0]?.id ?? null);
      return;
    }

    if (
      selectedGroupId === null &&
      groups.length > 0 &&
      autoSelectedGroupKnowledgeBaseId.current !== knowledgeBaseId
    ) {
      autoSelectedGroupKnowledgeBaseId.current = knowledgeBaseId;
      onSelectGroup(groups[0].id);
    }
  }, [groups, knowledgeBaseId, onSelectGroup, selectedGroupId]);

  useEffect(() => {
    if (knowledgeBaseId === null) {
      setNotes([]);
      setMoveTargetGroupId(null);
      return;
    }

    void loadNotes();
  }, [knowledgeBaseId, loadNotes, noteListReloadToken, searchKeyword, selectedGroupId]);

  useEffect(() => {
    if (notes.length === 0) {
      if (selectedNoteId !== null) {
        onSelectNote(null);
      }
      return;
    }

    if (selectedNoteId === null || !notes.some((note) => note.id === selectedNoteId)) {
      onSelectNote(notes[0].id);
    }
  }, [notes, onSelectNote, selectedNoteId]);

  useEffect(() => {
    setMoveTargetGroupId(selectedNote?.group_id ?? null);
  }, [selectedNote]);

  useEffect(() => {
    if (selectedGroupId !== null && groups.some((group) => group.id === selectedGroupId)) {
      setCreateNoteGroupId(selectedGroupId);
      return;
    }

    if (createNoteGroupId !== null && groups.some((group) => group.id === createNoteGroupId)) {
      return;
    }

    setCreateNoteGroupId(groups[0]?.id ?? null);
  }, [createNoteGroupId, groups, selectedGroupId]);

  const handleCreateGroup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (knowledgeBaseId === null) {
      return;
    }

    const payload: CreateGroupRequest = {
      knowledge_base_id: knowledgeBaseId,
      name: createGroupName.trim(),
    };

    if (!payload.name) {
      setErrorMessage("分组名称不能为空。");
      return;
    }

    setPendingAction("create-group");
    setErrorMessage(null);
    setNoticeMessage(null);

    try {
      const created = await api<Group>("/api/groups", {
        method: "POST",
        body: payload as unknown as BodyInit,
      });
      setGroups((current) => [...current, created].sort((left, right) => left.sort_order - right.sort_order || left.id - right.id));
      setCreateGroupName("");
      setIsCreateGroupOpen(false);
      setNoticeMessage(`已创建分组“${created.name}”。`);
      onSelectGroup(created.id);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  };

  const handleRenameGroup = async () => {
    if (!selectedGroup) {
      return;
    }

    const nextName = window.prompt("重命名分组", selectedGroup.name)?.trim();
    if (!nextName || nextName === selectedGroup.name) {
      return;
    }

    setPendingAction(`rename-group-${selectedGroup.id}`);
    setErrorMessage(null);
    setNoticeMessage(null);

    try {
      const updated = await api<Group>(`/api/groups/${selectedGroup.id}`, {
        method: "PATCH",
        body: ({ name: nextName } satisfies UpdateGroupRequest) as unknown as BodyInit,
      });
      setGroups((current) => current.map((group) => (group.id === updated.id ? updated : group)));
      setNoticeMessage(`已重命名为“${updated.name}”。`);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  };

  const handleDeleteGroup = async () => {
    if (!selectedGroup) {
      return;
    }

    const shouldDelete = window.confirm(`确定删除分组“${selectedGroup.name}”并隐藏其中的笔记吗？`);
    if (!shouldDelete) {
      return;
    }

    setPendingAction(`delete-group-${selectedGroup.id}`);
    setErrorMessage(null);
    setNoticeMessage(null);

    try {
      await api(`/api/groups/${selectedGroup.id}`, { method: "DELETE" });
      const remainingGroups = groups.filter((group) => group.id !== selectedGroup.id);
      setGroups(remainingGroups);
      setNoticeMessage(`已删除分组“${selectedGroup.name}”。`);
      if (selectedGroupId === selectedGroup.id) {
        onSelectGroup(remainingGroups[0]?.id ?? null);
        onSelectNote(null);
      } else {
        await loadNotes();
      }
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  };

  const handleCreateNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (knowledgeBaseId === null) {
      return;
    }

    const targetGroup = groups.find((group) => group.id === createNoteGroupId) ?? selectedGroup;
    if (!targetGroup) {
      setErrorMessage("请先创建一个分组，再新建笔记。");
      return;
    }

    const payload: CreateNoteRequest = {
      knowledge_base_id: knowledgeBaseId,
      group_id: targetGroup.id,
      title: createNoteTitle.trim(),
      content_json: defaultNoteDocument,
    };

    if (!payload.title) {
      setErrorMessage("笔记标题不能为空。");
      return;
    }

    setPendingAction("create-note");
    setErrorMessage(null);
    setNoticeMessage(null);

    try {
      const created = await api<Note>("/api/notes", {
        method: "POST",
        body: payload as unknown as BodyInit,
      });
      setNotes((current) => [created, ...current.filter((note) => note.id !== created.id)]);
      setCreateNoteTitle("");
      setIsCreateNoteOpen(false);
      setCreateNoteGroupId(created.group_id);
      setNoticeMessage(`已创建笔记“${created.title}”。`);
      onSelectGroup(created.group_id);
      onSelectNote(created.id);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  };

  const handleRenameNote = async () => {
    if (!selectedNote) {
      return;
    }

    const nextTitle = window.prompt("重命名笔记", selectedNote.title)?.trim();
    if (!nextTitle || nextTitle === selectedNote.title) {
      return;
    }

    setPendingAction(`rename-note-${selectedNote.id}`);
    setErrorMessage(null);
    setNoticeMessage(null);

    try {
      const updated = await api<Note>(`/api/notes/${selectedNote.id}/title`, {
        method: "PATCH",
        body: ({
          title: nextTitle,
          version: selectedNote.version,
        } satisfies UpdateNoteTitleRequest) as unknown as BodyInit,
      });
      setNotes((current) => [updated, ...current.filter((note) => note.id !== updated.id)]);
      setNoticeMessage(`已重命名为“${updated.title}”。`);
      if (selectedNoteId === updated.id) {
        onSelectedNoteUpdated?.(updated);
      } else {
        onSelectNote(updated.id);
        onSelectedNoteRefresh();
      }
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  };

  const handleMoveNote = async () => {
    if (!selectedNote || moveTargetGroupId === null || moveTargetGroupId === selectedNote.group_id) {
      return;
    }

    setPendingAction(`move-note-${selectedNote.id}`);
    setErrorMessage(null);
    setNoticeMessage(null);

    try {
      const updated = await api<Note>(`/api/notes/${selectedNote.id}/move`, {
        method: "POST",
        body: ({
          group_id: moveTargetGroupId,
          version: selectedNote.version,
        } satisfies MoveNoteRequest) as unknown as BodyInit,
      });

      const remainsVisible = selectedGroupId === null || selectedGroupId === updated.group_id;
      setNotes((current) => {
        const remaining = current.filter((note) => note.id !== updated.id);
        return remainsVisible ? [updated, ...remaining] : remaining;
      });
      setNoticeMessage(`已移动到“${groupNameById.get(updated.group_id) ?? "其他分组"}”。`);

      if (remainsVisible) {
        onSelectNote(updated.id);
        onSelectedNoteRefresh();
      } else {
        onSelectNote(null);
      }
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  };

  const handleDeleteNote = async () => {
    if (!selectedNote) {
      return;
    }

    const shouldDelete = window.confirm(`确定删除笔记“${selectedNote.title}”吗？`);
    if (!shouldDelete) {
      return;
    }

    setPendingAction(`delete-note-${selectedNote.id}`);
    setErrorMessage(null);
    setNoticeMessage(null);

    try {
      await api(`/api/notes/${selectedNote.id}`, { method: "DELETE" });
      setNotes((current) => current.filter((note) => note.id !== selectedNote.id));
      setNoticeMessage(`已删除笔记“${selectedNote.title}”。`);
      onSelectNote(null);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  };

  return (
    <section className="surface workspace-pane workspace-pane--directory">
      <div className="workspace-pane__header">
        <div className="surface__header">
          <FolderOpen size={18} />
          <h3>目录</h3>
        </div>
      </div>

      {errorMessage ? (
        <div className="form-message form-message--error" role="alert">
          {errorMessage}
        </div>
      ) : null}
      {noticeMessage ? <div className="form-message form-message--success">{noticeMessage}</div> : null}

      {knowledgeBaseId === null ? (
        <p className="workspace-empty">请先创建或选择一个知识库。</p>
      ) : (
        <div className="directory-layout">
          <div className="directory-section">
            <div className="directory-section__header">
              <div className="surface__header">
                <FolderPlus size={16} />
                <h4>分组</h4>
              </div>
              <button
                className="tertiary-button"
                type="button"
                onClick={() => setIsCreateGroupOpen((current) => !current)}
                disabled={pendingAction === "create-group"}
              >
                {isCreateGroupOpen ? <X size={16} /> : <Plus size={16} />}
              </button>
            </div>

            {isCreateGroupOpen ? (
              <form className="compact-form" onSubmit={handleCreateGroup}>
                <input
                  type="text"
                  value={createGroupName}
                  onChange={(event) => setCreateGroupName(event.target.value)}
                  placeholder="分组名称"
                  maxLength={120}
                  required
                />
                <div className="row-actions">
                  <button className="primary-button" type="submit" disabled={pendingAction === "create-group"}>
                    <Plus size={16} />
                    <span>{pendingAction === "create-group" ? "创建中..." : "创建"}</span>
                  </button>
                  <button
                    className="tertiary-button"
                    type="button"
                    onClick={() => {
                      setIsCreateGroupOpen(false);
                      setCreateGroupName("");
                    }}
                  >
                    取消
                  </button>
                </div>
              </form>
            ) : null}

            <div className="workspace-list workspace-list--dense">
              <button
                className={`workspace-list__item workspace-list__item--compact${selectedGroupId === null ? " is-active" : ""}`}
                type="button"
                onClick={() => onSelectGroup(null)}
              >
                <strong>全部笔记</strong>
                <span>查看当前知识库中的所有笔记</span>
              </button>

              {isLoadingGroups ? (
                <p className="workspace-empty">正在加载分组...</p>
              ) : groups.length === 0 ? (
                <p className="workspace-empty">还没有分组，先创建一个分组。</p>
              ) : (
                groups.map((group) => (
                  <button
                    key={group.id}
                    className={`workspace-list__item workspace-list__item--compact${group.id === selectedGroupId ? " is-active" : ""}`}
                    type="button"
                    onClick={() => onSelectGroup(group.id)}
                  >
                    <strong>{group.name}</strong>
                    <span>更新于 {formatApiDateTime(group.updated_at)}</span>
                  </button>
                ))
              )}
            </div>

            <div className="workspace-pane__footer">
              <div className="row-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => void handleRenameGroup()}
                  disabled={!selectedGroup || pendingAction !== null}
                >
                  <Pencil size={16} />
                  <span>重命名</span>
                </button>
                <button
                  className="tertiary-button workspace-button--danger"
                  type="button"
                  onClick={() => void handleDeleteGroup()}
                  disabled={!selectedGroup || pendingAction !== null}
                >
                  <Trash2 size={16} />
                  <span>删除</span>
                </button>
              </div>
            </div>
          </div>

          <div className="directory-section">
            <div className="directory-section__header">
              <div className="surface__header">
                <FilePenLine size={16} />
                <h4>笔记</h4>
              </div>
              <button
                className="tertiary-button"
                type="button"
                onClick={() => setIsCreateNoteOpen((current) => !current)}
                disabled={groups.length === 0 || pendingAction === "create-note"}
              >
                {isCreateNoteOpen ? <X size={16} /> : <Plus size={16} />}
              </button>
            </div>

            <label className="search-field">
              <Search size={16} />
              <input
                type="search"
                value={searchKeyword}
                onChange={(event) => setSearchKeyword(event.target.value)}
                placeholder="搜索笔记标题或正文"
              />
            </label>

            {isCreateNoteOpen ? (
              <form className="compact-form" onSubmit={handleCreateNote}>
                <input
                  type="text"
                  value={createNoteTitle}
                  onChange={(event) => setCreateNoteTitle(event.target.value)}
                  placeholder="笔记标题"
                  maxLength={160}
                  required
                />
                {(selectedGroupId === null || selectedGroup === null || groups.length > 1) ? (
                  <select
                    value={createNoteGroupId ?? ""}
                    onChange={(event) => setCreateNoteGroupId(event.target.value ? Number(event.target.value) : null)}
                    required
                  >
                    <option value="">选择分组</option>
                    {groups.map((group) => (
                      <option key={group.id} value={group.id}>
                        {group.name}
                      </option>
                    ))}
                  </select>
                ) : null}
                <div className="row-actions">
                  <button className="primary-button" type="submit" disabled={pendingAction === "create-note"}>
                    <Plus size={16} />
                    <span>{pendingAction === "create-note" ? "创建中..." : "创建"}</span>
                  </button>
                  <button
                    className="tertiary-button"
                    type="button"
                    onClick={() => {
                      setIsCreateNoteOpen(false);
                      setCreateNoteTitle("");
                    }}
                  >
                    取消
                  </button>
                </div>
              </form>
            ) : null}

            <div className="workspace-list">
              {isLoadingNotes ? (
                <p className="workspace-empty">正在加载笔记...</p>
              ) : notes.length === 0 ? (
                <p className="workspace-empty">当前视图下暂无笔记。</p>
              ) : (
                notes.map((note) => (
                  <button
                    key={note.id}
                    className={`workspace-list__item${note.id === selectedNoteId ? " is-active" : ""}`}
                    type="button"
                    onClick={() => onSelectNote(note.id)}
                  >
                    <strong>{note.title}</strong>
                    <span>
                      {selectedGroupId === null ? `${groupNameById.get(note.group_id) ?? "未知分组"} · ` : ""}
                      {formatApiDateTime(note.updated_at)}
                    </span>
                  </button>
                ))
              )}
            </div>

            <div className="workspace-pane__footer workspace-pane__footer--stack">
              <div className="workspace-inline-group">
                <select
                  value={moveTargetGroupId ?? ""}
                  onChange={(event) => setMoveTargetGroupId(event.target.value ? Number(event.target.value) : null)}
                  disabled={!selectedNote || groups.length === 0 || pendingAction !== null}
                >
                  <option value="">移动到分组</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => void handleMoveNote()}
                  disabled={
                    !selectedNote ||
                    moveTargetGroupId === null ||
                    moveTargetGroupId === selectedNote.group_id ||
                    pendingAction !== null
                  }
                >
                  <ArrowRightLeft size={16} />
                  <span>移动</span>
                </button>
              </div>
              <div className="row-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => void handleRenameNote()}
                  disabled={!selectedNote || pendingAction !== null}
                >
                  <Pencil size={16} />
                  <span>重命名</span>
                </button>
                <button
                  className="tertiary-button workspace-button--danger"
                  type="button"
                  onClick={() => void handleDeleteNote()}
                  disabled={!selectedNote || pendingAction !== null}
                >
                  <Trash2 size={16} />
                  <span>删除</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
