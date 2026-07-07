import { Eye, Heart, LoaderCircle, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { api } from "../api/client";
import type { DashboardData, DashboardPageRank } from "../api/types";
import { formatApiDateTime } from "../utils/date";

interface DashboardPageProps {
  onOpenPage: (pageId: number) => void;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "首页看板加载失败。";
}

function RankingList({
  title,
  icon,
  items,
  onOpenPage,
}: {
  title: string;
  icon: "views" | "likes";
  items: DashboardPageRank[];
  onOpenPage: (pageId: number) => void;
}) {
  const Icon = icon === "views" ? Eye : Heart;

  return (
    <section className="surface dashboard-panel">
      <div className="surface__header">
        <Icon size={18} />
        <h3>{title}</h3>
      </div>
      {items.length === 0 ? (
        <p className="workspace-empty">暂无排行数据。</p>
      ) : (
        <div className="dashboard-rank-list">
          {items.map((item, index) => (
            <button key={`${title}-${item.page_id}`} className="dashboard-rank-row" type="button" onClick={() => onOpenPage(item.page_id)}>
              <span className="dashboard-rank-row__index">{index + 1}</span>
              <span className="dashboard-rank-row__main">
                <strong>{item.title}</strong>
                <span>更新 {formatApiDateTime(item.updated_at)}</span>
              </span>
              <span className="dashboard-rank-row__stats">
                <span>{item.view_count} 浏览</span>
                <span>{item.like_count} 赞</span>
                <span>{item.comment_count} 评</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export default function DashboardPage({ onOpenPage }: DashboardPageProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setMessage(null);
    try {
      setData(await api<DashboardData>("/api/dashboard"));
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="page dashboard-page">
      <section className="page-header page-header--split">
        <div>
          <p className="eyebrow">首页看板</p>
          <h2>内容热度排行</h2>
        </div>
        <button className="toolbar-button" type="button" onClick={() => void loadDashboard()} disabled={isLoading}>
          <RefreshCw size={16} className={isLoading ? "is-spinning" : ""} />
          <span>刷新</span>
        </button>
      </section>

      {message ? <div className="form-message form-message--error">{message}</div> : null}

      {isLoading && !data ? (
        <div className="workspace-empty workspace-empty--center">
          <LoaderCircle size={20} className="is-spinning" />
          <span>正在加载首页看板...</span>
        </div>
      ) : (
        <div className="dashboard-grid">
          <RankingList title="浏览排行" icon="views" items={data?.top_by_views ?? []} onOpenPage={onOpenPage} />
          <RankingList title="点赞排行" icon="likes" items={data?.top_by_likes ?? []} onOpenPage={onOpenPage} />
        </div>
      )}
    </div>
  );
}
