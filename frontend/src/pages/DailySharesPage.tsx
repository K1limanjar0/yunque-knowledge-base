import { LoaderCircle, MessageSquareText, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { api } from "../api/client";
import type { CreateDailyShareRequest, DailyShare, UpdateDailyShareRequest, User } from "../api/types";
import InteractionPanel from "../components/InteractionPanel";
import { formatApiDateTime } from "../utils/date";

interface DailySharesPageProps {
  currentUser: User;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "日常分享请求未能完成。";
}

export default function DailySharesPage({ currentUser }: DailySharesPageProps) {
  const [shares, setShares] = useState<DailyShare[]>([]);
  const [content, setContent] = useState("");
  const [mood, setMood] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadShares = useCallback(async () => {
    setIsLoading(true);
    setMessage(null);
    try {
      setShares(await api<DailyShare[]>("/api/daily-shares"));
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadShares();
  }, [loadShares]);

  const resetForm = () => {
    setEditingId(null);
    setContent("");
    setMood("");
  };

  const saveShare = async () => {
    if (!content.trim()) {
      setMessage("请输入分享内容。先写内容再发布。");
      return;
    }

    setIsSaving(true);
    setMessage(null);
    try {
      if (editingId === null) {
        const created = await api<DailyShare>("/api/daily-shares", {
          method: "POST",
          body: ({ content: content.trim(), mood: mood.trim() } satisfies CreateDailyShareRequest) as unknown as BodyInit,
        });
        setShares((current) => [created, ...current]);
      } else {
        const updated = await api<DailyShare>(`/api/daily-shares/${editingId}`, {
          method: "PATCH",
          body: ({ content: content.trim(), mood: mood.trim() } satisfies UpdateDailyShareRequest) as unknown as BodyInit,
        });
        setShares((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      }
      resetForm();
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const editShare = (share: DailyShare) => {
    setEditingId(share.id);
    setContent(share.content);
    setMood(share.mood);
  };

  const deleteShare = async (share: DailyShare) => {
    setMessage(null);
    try {
      await api(`/api/daily-shares/${share.id}`, { method: "DELETE" });
      setShares((current) => current.filter((item) => item.id !== share.id));
      if (editingId === share.id) {
        resetForm();
      }
    } catch (error) {
      setMessage(getErrorMessage(error));
    }
  };

  return (
    <div className="page shares-page">
      <section className="page-header page-header--split">
        <div>
          <p className="eyebrow">日常分享</p>
          <h2>每日碎碎念</h2>
        </div>
        <button className="toolbar-button" type="button" onClick={() => void loadShares()} disabled={isLoading}>
          <RefreshCw size={16} className={isLoading ? "is-spinning" : ""} />
          <span>刷新</span>
        </button>
      </section>

      {message ? <div className="form-message form-message--error">{message}</div> : null}

      <section className="surface share-form">
        <textarea value={content} onChange={(event) => setContent(event.target.value)} maxLength={1000} placeholder="写下今天的碎碎念" />
        <div className="share-form__row">
          <input value={mood} onChange={(event) => setMood(event.target.value)} maxLength={40} placeholder="心情" />
          <button className="primary-button" type="button" onClick={() => void saveShare()} disabled={isSaving}>
            <Plus size={16} />
            <span>{editingId === null ? "发布" : "保存"}</span>
          </button>
          {editingId !== null ? (
            <button className="secondary-button" type="button" onClick={resetForm}>
              <X size={16} />
              <span>取消</span>
            </button>
          ) : null}
        </div>
      </section>

      {isLoading ? (
        <div className="workspace-empty workspace-empty--center">
          <LoaderCircle size={20} className="is-spinning" />
          <span>正在加载日常分享...</span>
        </div>
      ) : shares.length === 0 ? (
        <p className="workspace-empty">暂无日常分享。</p>
      ) : (
        <div className="share-list">
          {shares.map((share) => {
            const canEdit = share.created_by === currentUser.id;
            const canDelete = canEdit || currentUser.role === "admin";
            return (
              <article key={share.id} className="surface share-card">
                <div className="share-card__header">
                  <div className="share-card__author">
                    <div className="interaction-comment__avatar">
                      {share.author_avatar_url ? <img src={share.author_avatar_url} alt={share.author_name} /> : share.author_name.slice(0, 1)}
                    </div>
                    <div>
                      <strong>{share.author_name}</strong>
                      <span>{formatApiDateTime(share.created_at)}</span>
                    </div>
                  </div>
                  <div className="row-actions">
                    {share.mood ? <span className="status-pill">{share.mood}</span> : null}
                    {canEdit ? (
                      <button className="icon-button" type="button" onClick={() => editShare(share)} title="编辑分享">
                        <Pencil size={15} />
                      </button>
                    ) : null}
                    {canDelete ? (
                      <button className="icon-button" type="button" onClick={() => void deleteShare(share)} title="删除分享">
                        <Trash2 size={15} />
                      </button>
                    ) : null}
                  </div>
                </div>
                <p className="share-card__content">{share.content}</p>
                <div className="share-card__summary">
                  <MessageSquareText size={15} />
                  <span>{share.like_count} 赞 · {share.comment_count} 评论</span>
                </div>
                <InteractionPanel targetType="daily_share" targetId={share.id} compact />
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
