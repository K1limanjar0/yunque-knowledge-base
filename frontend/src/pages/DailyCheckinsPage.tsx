import { CalendarCheck, LoaderCircle, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { api } from "../api/client";
import type { DailyCheckinStatus } from "../api/types";
import { formatApiDateTime } from "../utils/date";
import { getCheckinActionLabel, getStreakLabel } from "../utils/dailyCheckins";

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "签到请求未能完成。";
}

export default function DailyCheckinsPage() {
  const [status, setStatus] = useState<DailyCheckinStatus | null>(null);
  const [note, setNote] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setIsLoading(true);
    setMessage(null);
    try {
      setStatus(await api<DailyCheckinStatus>("/api/daily-checkins/status"));
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const createCheckin = async () => {
    setIsSaving(true);
    setMessage(null);
    try {
      await api("/api/daily-checkins", {
        method: "POST",
        body: { note } as unknown as BodyInit,
      });
      setNote("");
      await loadStatus();
      setMessage("今日签到已完成。");
    } catch (error) {
      setMessage(getErrorMessage(error));
      await loadStatus();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="page checkin-page">
      <section className="page-header page-header--split">
        <div>
          <p className="eyebrow">每日签到</p>
          <h2>{status ? getStreakLabel(status.current_streak) : "签到"}</h2>
        </div>
        <button className="toolbar-button" type="button" onClick={() => void loadStatus()} disabled={isLoading}>
          <RefreshCw size={16} className={isLoading ? "is-spinning" : ""} />
          <span>刷新</span>
        </button>
      </section>

      {message ? <div className="form-message">{message}</div> : null}

      {isLoading && !status ? (
        <div className="workspace-empty workspace-empty--center">
          <LoaderCircle size={20} className="is-spinning" />
          <span>正在加载签到状态...</span>
        </div>
      ) : (
        <section className="checkin-grid">
          <div className="surface checkin-card">
            <CalendarCheck size={28} />
            <div>
              <p className="eyebrow">今天</p>
              <h3>{status?.today ?? "-"}</h3>
            </div>
            <div className="checkin-stats">
              <span>{status?.current_streak ?? 0} 天连续</span>
              <span>{status?.total_count ?? 0} 次累计</span>
            </div>
            <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="今日备注" />
            <button
              className="primary-button"
              type="button"
              onClick={() => void createCheckin()}
              disabled={isSaving || status?.checked_today === true}
            >
              <CalendarCheck size={16} />
              <span>{getCheckinActionLabel(status?.checked_today === true)}</span>
            </button>
          </div>

          <div className="surface checkin-history">
            <div className="surface__header">
              <CalendarCheck size={18} />
              <h3>最近签到</h3>
            </div>
            {status && status.recent_checkins.length > 0 ? (
              <div className="checkin-history__list">
                {status.recent_checkins.map((item) => (
                  <article key={item.id} className="checkin-history__row">
                    <strong>{item.checkin_date}</strong>
                    <span>{item.note || "无备注"}</span>
                    <small>{formatApiDateTime(item.created_at)}</small>
                  </article>
                ))}
              </div>
            ) : (
              <p className="workspace-empty">暂无签到记录。</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
