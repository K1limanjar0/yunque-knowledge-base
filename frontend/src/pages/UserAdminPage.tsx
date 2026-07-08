import { KeyRound, Pencil, Plus, RefreshCcw, Save, ShieldAlert, Trash2, UserRoundCheck } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

import { api } from "../api/client";
import type { CreateUserRequest, ResetPasswordRequest, UpdateUserRequest, User, UserRole } from "../api/types";
import { formatApiDateTime } from "../utils/date";

interface UserAdminPageProps {
  currentUser: User;
  onCurrentUserChange: (user: User) => void;
}

interface CreateUserForm {
  username: string;
  display_name: string;
  password: string;
  role: UserRole;
}

interface EditDraft {
  display_name: string;
  role: UserRole;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "请求未能完成。";
}

const defaultCreateForm: CreateUserForm = {
  username: "",
  display_name: "",
  password: "",
  role: "member",
};

export default function UserAdminPage({ currentUser, onCurrentUserChange }: UserAdminPageProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [pageNotice, setPageNotice] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState<CreateUserForm>(defaultCreateForm);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [resetUserId, setResetUserId] = useState<number | null>(null);
  const [resetPassword, setResetPassword] = useState("");

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setPageError(null);

    try {
      const response = await api<User[]>("/api/users");
      setUsers(response);
    } catch (error) {
      setPageError(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const resetTargetUser = useMemo(
    () => users.find((user) => user.id === resetUserId) ?? null,
    [resetUserId, users],
  );

  const beginEdit = (user: User) => {
    setEditingUserId(user.id);
    setEditDraft({
      display_name: user.display_name,
      role: user.role,
    });
    setPageError(null);
    setPageNotice(null);
  };

  const cancelEdit = () => {
    setEditingUserId(null);
    setEditDraft(null);
  };

  const handleCreateUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPendingAction("create");
    setPageError(null);
    setPageNotice(null);

    try {
      const payload: CreateUserRequest = {
        username: createForm.username.trim(),
        display_name: createForm.display_name.trim(),
        password: createForm.password,
        role: createForm.role,
      };
      await api<User>("/api/users", {
        method: "POST",
        body: payload as unknown as BodyInit,
      });
      setCreateForm(defaultCreateForm);
      setPageNotice(`已创建用户“${payload.username}”。`);
      await loadUsers();
    } catch (error) {
      setPageError(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  };

  const handleSaveUser = async (userId: number) => {
    if (!editDraft) {
      return;
    }

    setPendingAction(`save-${userId}`);
    setPageError(null);
    setPageNotice(null);

    try {
      const payload: UpdateUserRequest = {
        display_name: editDraft.display_name.trim(),
        role: editDraft.role,
      };
      const updatedUser = await api<User>(`/api/users/${userId}`, {
        method: "PATCH",
        body: payload as unknown as BodyInit,
      });
      setUsers((current) => current.map((user) => (user.id === userId ? updatedUser : user)));
      if (updatedUser.id === currentUser.id) {
        onCurrentUserChange(updatedUser);
      }
      setPageNotice(`已保存“${updatedUser.username}”的修改。`);
      cancelEdit();
    } catch (error) {
      setPageError(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  };

  const handleToggleActive = async (user: User) => {
    setPendingAction(`toggle-${user.id}`);
    setPageError(null);
    setPageNotice(null);

    try {
      const updatedUser = await api<User>(`/api/users/${user.id}`, {
        method: "PATCH",
        body: ({ is_active: !user.is_active } satisfies UpdateUserRequest) as unknown as BodyInit,
      });
      setUsers((current) => current.map((entry) => (entry.id === user.id ? updatedUser : entry)));
      setPageNotice(`“${updatedUser.username}”已${updatedUser.is_active ? "启用" : "停用"}。`);
    } catch (error) {
      setPageError(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  };

  const handleDeleteUser = async (user: User) => {
    if (!window.confirm(`确定删除用户”${user.username}”吗？此操作不可恢复。`)) {
      return;
    }

    setPendingAction(`delete-${user.id}`);
    setPageError(null);
    setPageNotice(null);

    try {
      await api(`/api/users/${user.id}`, { method: "DELETE" });
      setUsers((current) => current.filter((entry) => entry.id !== user.id));
      setPageNotice(`"${user.username}"已删除。`);
    } catch (error) {
      setPageError(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  };

  const handleResetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (resetUserId === null) {
      return;
    }

    setPendingAction(`reset-${resetUserId}`);
    setPageError(null);
    setPageNotice(null);

    try {
      const payload: ResetPasswordRequest = { password: resetPassword };
      const updatedUser = await api<User>(`/api/users/${resetUserId}/reset-password`, {
        method: "POST",
        body: payload as unknown as BodyInit,
      });
      setUsers((current) => current.map((user) => (user.id === resetUserId ? updatedUser : user)));
      setResetPassword("");
      setResetUserId(null);
      setPageNotice(`已重置“${updatedUser.username}”的密码。`);
    } catch (error) {
      setPageError(getErrorMessage(error));
    } finally {
      setPendingAction(null);
    }
  };

  return (
    <div className="page">
      <section className="page-header page-header--split">
        <div>
          <p className="eyebrow">系统管理</p>
          <h2>用户管理</h2>
          <p>创建账号、调整角色、停用访问权限并重置密码。</p>
        </div>
        <button className="secondary-button" type="button" onClick={() => void loadUsers()} disabled={isLoading}>
          <RefreshCcw size={16} />
          <span>{isLoading ? "刷新中..." : "刷新"}</span>
        </button>
      </section>

      <section className="surface">
        <div className="surface__header">
          <Plus size={18} />
          <h3>创建用户</h3>
        </div>
        <form className="admin-form-grid" onSubmit={handleCreateUser}>
          <label>
            <span>用户名</span>
            <input
              type="text"
              value={createForm.username}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, username: event.target.value }))
              }
              required
            />
          </label>
          <label>
            <span>显示名称</span>
            <input
              type="text"
              value={createForm.display_name}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, display_name: event.target.value }))
              }
              required
            />
          </label>
          <label>
            <span>密码</span>
            <input
              type="password"
              value={createForm.password}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, password: event.target.value }))
              }
              minLength={6}
              required
            />
          </label>
          <label>
            <span>角色</span>
            <select
              value={createForm.role}
              onChange={(event) =>
                setCreateForm((current) => ({
                  ...current,
                  role: event.target.value as UserRole,
                }))
              }
            >
              <option value="member">成员</option>
              <option value="admin">管理员</option>
            </select>
          </label>
          <button className="primary-button" type="submit" disabled={pendingAction === "create"}>
            <UserRoundCheck size={16} />
            <span>{pendingAction === "create" ? "创建中..." : "创建用户"}</span>
          </button>
        </form>
      </section>

      <section className="surface">
        <div className="surface__header">
          <ShieldAlert size={18} />
          <h3>用户列表</h3>
        </div>

        {pageError ? (
          <div className="form-message form-message--error" role="alert">
            {pageError}
          </div>
        ) : null}
        {pageNotice ? <div className="form-message form-message--success">{pageNotice}</div> : null}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">用户名</th>
                <th scope="col">显示名称</th>
                <th scope="col">角色</th>
                <th scope="col">状态</th>
                <th scope="col">更新时间</th>
                <th scope="col">操作</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="table-state">
                    正在加载用户...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="table-state">
                    暂无用户。
                  </td>
                </tr>
              ) : (
                users.map((user) => {
                  const isEditing = editingUserId === user.id && editDraft !== null;
                  const isSelf = user.id === currentUser.id;

                  return (
                    <tr key={user.id}>
                      <td>
                        <div className="table-primary">
                          <strong>{user.username}</strong>
                          {isSelf ? <span>当前登录</span> : null}
                        </div>
                      </td>
                      <td>
                        {isEditing ? (
                          <input
                            type="text"
                            value={editDraft.display_name}
                            onChange={(event) =>
                              setEditDraft((current) =>
                                current
                                  ? {
                                      ...current,
                                      display_name: event.target.value,
                                    }
                                  : current,
                              )
                            }
                          />
                        ) : (
                          user.display_name
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <select
                            value={editDraft.role}
                            onChange={(event) =>
                              setEditDraft((current) =>
                                current
                                  ? {
                                      ...current,
                                      role: event.target.value as UserRole,
                                    }
                                  : current,
                              )
                            }
                            disabled={isSelf}
                          >
                            <option value="member">成员</option>
                            <option value="admin">管理员</option>
                          </select>
                        ) : (
                          user.role === "admin" ? "管理员" : "成员"
                        )}
                      </td>
                      <td>{user.is_active ? "启用" : "停用"}</td>
                      <td>{formatApiDateTime(user.updated_at)}</td>
                      <td>
                        <div className="row-actions">
                          {isEditing ? (
                            <>
                              <button
                                className="secondary-button"
                                type="button"
                                onClick={() => void handleSaveUser(user.id)}
                                disabled={pendingAction === `save-${user.id}`}
                              >
                                <Save size={16} />
                                <span>保存</span>
                              </button>
                              <button className="tertiary-button" type="button" onClick={cancelEdit}>
                                取消
                              </button>
                            </>
                          ) : (
                            <>
                              <button className="secondary-button" type="button" onClick={() => beginEdit(user)}>
                                <Pencil size={16} />
                                <span>编辑</span>
                              </button>
                              <button
                                className="secondary-button"
                                type="button"
                                onClick={() => setResetUserId(user.id)}
                              >
                                <KeyRound size={16} />
                                <span>重置密码</span>
                              </button>
                              <button
                                className="tertiary-button"
                                type="button"
                                onClick={() => void handleToggleActive(user)}
                                disabled={isSelf || pendingAction === `toggle-${user.id}`}
                              >
                                {user.is_active ? "停用" : "启用"}
                              </button>
                              <button
                                className="tertiary-button"
                                type="button"
                                onClick={() => void handleDeleteUser(user)}
                                disabled={isSelf || pendingAction === `delete-${user.id}`}
                              >
                                <Trash2 size={16} />
                                <span>删除</span>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {resetTargetUser ? (
          <form className="password-reset" onSubmit={handleResetPassword}>
            <div>
              <strong>重置“{resetTargetUser.username}”的密码</strong>
              <p>输入新密码后会立即生效。</p>
            </div>
            <input
              type="password"
              value={resetPassword}
              onChange={(event) => setResetPassword(event.target.value)}
              minLength={6}
              placeholder="新密码"
              required
            />
            <div className="row-actions">
              <button
                className="primary-button"
                type="submit"
                disabled={pendingAction === `reset-${resetTargetUser.id}`}
              >
                <KeyRound size={16} />
                <span>{pendingAction === `reset-${resetTargetUser.id}` ? "保存中..." : "保存密码"}</span>
              </button>
              <button
                className="tertiary-button"
                type="button"
                onClick={() => {
                  setResetPassword("");
                  setResetUserId(null);
                }}
              >
                取消
              </button>
            </div>
          </form>
        ) : null}
      </section>
    </div>
  );
}
