import { Heart, LoaderCircle, MessageCircle, Send } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { api } from "../api/client";
import type { InteractionSummary, InteractionTargetType } from "../api/types";
import { formatApiDateTime } from "../utils/date";

interface InteractionPanelProps {
  targetType: InteractionTargetType;
  targetId: number;
  compact?: boolean;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "互动信息加载失败。";
}

export default function InteractionPanel({ targetType, targetId, compact = false }: InteractionPanelProps) {
  const [summary, setSummary] = useState<InteractionSummary | null>(null);
  const [commentBody, setCommentBody] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      setSummary(await api<InteractionSummary>(`/api/interactions/${targetType}/${targetId}`));
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [targetId, targetType]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const toggleLike = async () => {
    if (!summary) {
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);
    try {
      setSummary(
        await api<InteractionSummary>(`/api/interactions/${targetType}/${targetId}/like`, {
          method: "PUT",
          body: { liked: !summary.liked_by_me } as unknown as BodyInit,
        }),
      );
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const createComment = async () => {
    if (!commentBody.trim()) {
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);
    try {
      setSummary(
        await api<InteractionSummary>(`/api/interactions/${targetType}/${targetId}/comments`, {
          method: "POST",
          body: { body: commentBody.trim() } as unknown as BodyInit,
        }),
      );
      setCommentBody("");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading && !summary) {
    return (
      <section className={`interaction-panel${compact ? " interaction-panel--compact" : ""}`}>
        <LoaderCircle size={16} className="is-spinning" />
        <span>正在加载互动...</span>
      </section>
    );
  }

  return (
    <section className={`interaction-panel${compact ? " interaction-panel--compact" : ""}`}>
      <div className="interaction-panel__toolbar">
        <button
          className={`toolbar-button${summary?.liked_by_me ? " is-active" : ""}`}
          type="button"
          onClick={() => void toggleLike()}
          disabled={!summary || isSaving}
          title={summary?.liked_by_me ? "取消点赞" : "点赞"}
        >
          <Heart size={16} />
          <span>{summary?.like_count ?? 0}</span>
        </button>
        <div className="interaction-panel__count">
          <MessageCircle size={16} />
          <span>{summary?.comment_count ?? 0}</span>
        </div>
      </div>

      {errorMessage ? <div className="form-message form-message--error">{errorMessage}</div> : null}

      <div className="interaction-panel__comment-form">
        <input
          value={commentBody}
          onChange={(event) => setCommentBody(event.target.value)}
          maxLength={1000}
          placeholder="写评论"
        />
        <button className="secondary-button" type="button" onClick={() => void createComment()} disabled={isSaving || !commentBody.trim()}>
          <Send size={15} />
        </button>
      </div>

      {summary && summary.comments.length > 0 ? (
        <div className="interaction-comments">
          {summary.comments.map((comment) => (
            <article key={comment.id} className="interaction-comment">
              <div className="interaction-comment__avatar">
                {comment.author_avatar_url ? <img src={comment.author_avatar_url} alt={comment.author_name} /> : comment.author_name.slice(0, 1)}
              </div>
              <div>
                <div className="interaction-comment__meta">
                  <strong>{comment.author_name}</strong>
                  <span>{formatApiDateTime(comment.created_at)}</span>
                </div>
                <p>{comment.body}</p>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
