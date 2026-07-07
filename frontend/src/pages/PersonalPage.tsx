import { Check, ImageUp, LoaderCircle, Plus, Save, Trash2, UserRound } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from "react";

import { api } from "../api/client";
import type {
  CreateTodoRequest,
  Todo,
  UpdateProfileRequest,
  UpdateTodoRequest,
  UploadResult,
  User,
} from "../api/types";
import { formatApiDateTime } from "../utils/date";
import { sortTodosForDisplay } from "../utils/todos";

interface PersonalPageProps {
  currentUser: User;
  onCurrentUserChange: (user: User) => void;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "请求未能完成。";
}

export default function PersonalPage({ currentUser, onCurrentUserChange }: PersonalPageProps) {
  const [displayName, setDisplayName] = useState(currentUser.display_name);
  const [avatarUrl, setAvatarUrl] = useState(currentUser.avatar_url ?? "");
  const [todos, setTodos] = useState<Todo[]>([]);
  const [newTodoTitle, setNewTodoTitle] = useState("");
  const [newTodoDueDate, setNewTodoDueDate] = useState("");
  const [isLoadingTodos, setIsLoadingTodos] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isSavingTodo, setIsSavingTodo] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(currentUser.display_name);
    setAvatarUrl(currentUser.avatar_url ?? "");
  }, [currentUser]);

  const sortedTodos = useMemo(() => sortTodosForDisplay(todos), [todos]);

  const loadTodos = useCallback(async () => {
    setIsLoadingTodos(true);
    setMessage(null);
    try {
      setTodos(await api<Todo[]>("/api/todos"));
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setIsLoadingTodos(false);
    }
  }, []);

  useEffect(() => {
    void loadTodos();
  }, [loadTodos]);

  const saveProfile = async () => {
    setIsSavingProfile(true);
    setMessage(null);
    try {
      const payload: UpdateProfileRequest = {
        display_name: displayName.trim(),
        avatar_url: avatarUrl.trim() || null,
      };
      const updated = await api<User>("/api/users/me", {
        method: "PATCH",
        body: payload as unknown as BodyInit,
      });
      onCurrentUserChange(updated);
      setMessage("个人资料已保存。");
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setIsSavingProfile(false);
    }
  };

  const uploadAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setIsUploadingAvatar(true);
    setMessage(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const uploaded = await api<UploadResult>("/api/uploads/images", {
        method: "POST",
        body: formData,
      });
      setAvatarUrl(uploaded.url);
      const updated = await api<User>("/api/users/me", {
        method: "PATCH",
        body: ({ avatar_url: uploaded.url } satisfies UpdateProfileRequest) as unknown as BodyInit,
      });
      onCurrentUserChange(updated);
      setMessage("头像已更新。");
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      event.target.value = "";
      setIsUploadingAvatar(false);
    }
  };

  const createTodo = async () => {
    if (!newTodoTitle.trim()) {
      setMessage("请输入待办事项。先写事项再添加。");
      return;
    }

    setIsSavingTodo(true);
    setMessage(null);
    try {
      const payload: CreateTodoRequest = {
        title: newTodoTitle.trim(),
        due_date: newTodoDueDate || null,
      };
      const created = await api<Todo>("/api/todos", {
        method: "POST",
        body: payload as unknown as BodyInit,
      });
      setTodos((current) => [created, ...current]);
      setNewTodoTitle("");
      setNewTodoDueDate("");
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setIsSavingTodo(false);
    }
  };

  const updateTodo = async (todo: Todo, payload: UpdateTodoRequest) => {
    setMessage(null);
    try {
      const updated = await api<Todo>(`/api/todos/${todo.id}`, {
        method: "PATCH",
        body: payload as unknown as BodyInit,
      });
      setTodos((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (error) {
      setMessage(getErrorMessage(error));
    }
  };

  const deleteTodo = async (todo: Todo) => {
    setMessage(null);
    try {
      await api(`/api/todos/${todo.id}`, { method: "DELETE" });
      setTodos((current) => current.filter((item) => item.id !== todo.id));
    } catch (error) {
      setMessage(getErrorMessage(error));
    }
  };

  return (
    <div className="page personal-page">
      <section className="page-header page-header--split">
        <div>
          <p className="eyebrow">个人模块</p>
          <h2>个人资料与待办</h2>
        </div>
      </section>

      {message ? <div className="form-message">{message}</div> : null}

      <section className="personal-grid">
        <div className="surface profile-panel">
          <div className="surface__header">
            <UserRound size={18} />
            <h3>个人资料</h3>
          </div>
          <div className="profile-panel__body">
            <div className="profile-avatar">
              {avatarUrl ? <img src={avatarUrl} alt={displayName || currentUser.username} /> : <UserRound size={36} />}
            </div>
            <label className="avatar-upload secondary-button">
              <ImageUp size={16} />
              <span>{isUploadingAvatar ? "上传中..." : "上传头像"}</span>
              <input accept="image/*" type="file" onChange={uploadAvatar} disabled={isUploadingAvatar} />
            </label>
          </div>
          <label>
            <span className="eyebrow">显示名称</span>
            <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={80} />
          </label>
          <button className="primary-button" type="button" onClick={() => void saveProfile()} disabled={isSavingProfile}>
            <Save size={16} />
            <span>{isSavingProfile ? "保存中..." : "保存资料"}</span>
          </button>
        </div>

        <div className="surface todo-panel">
          <div className="surface__header">
            <Check size={18} />
            <h3>待办事项</h3>
          </div>
          <div className="todo-create">
            <input
              value={newTodoTitle}
              onChange={(event) => setNewTodoTitle(event.target.value)}
              maxLength={200}
              placeholder="新增待办"
            />
            <input type="date" value={newTodoDueDate} onChange={(event) => setNewTodoDueDate(event.target.value)} />
            <button className="primary-button" type="button" onClick={() => void createTodo()} disabled={isSavingTodo}>
              <Plus size={16} />
              <span>添加</span>
            </button>
          </div>

          {isLoadingTodos ? (
            <div className="workspace-empty workspace-empty--center">
              <LoaderCircle size={18} className="is-spinning" />
              <span>正在加载待办...</span>
            </div>
          ) : sortedTodos.length === 0 ? (
            <p className="workspace-empty">暂无待办事项。</p>
          ) : (
            <div className="todo-list">
              {sortedTodos.map((todo) => (
                <article key={todo.id} className={`todo-row${todo.is_completed ? " is-completed" : ""}`}>
                  <label className="todo-row__check">
                    <input
                      type="checkbox"
                      checked={todo.is_completed}
                      onChange={(event) => void updateTodo(todo, { is_completed: event.target.checked })}
                    />
                    <span>{todo.title}</span>
                  </label>
                  <div className="todo-row__meta">
                    <span>{todo.due_date ? `截止 ${todo.due_date}` : "无截止日期"}</span>
                    <span>更新 {formatApiDateTime(todo.updated_at)}</span>
                  </div>
                  <button className="icon-button" type="button" onClick={() => void deleteTodo(todo)} title="删除待办">
                    <Trash2 size={15} />
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
