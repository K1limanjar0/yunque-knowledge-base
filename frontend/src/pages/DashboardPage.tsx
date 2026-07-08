import { Eye, Heart, LoaderCircle, RefreshCw, TrendingUp, Award, Zap, BookOpen, Calendar, Dumbbell, MessageSquare, Users, ExternalLink } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { api } from "../api/client";
import type { DashboardData, DashboardPageRank } from "../api/types";
import { formatApiDateTime } from "../utils/date";

interface DashboardPageProps {
  onOpenPage: (pageId: number, knowledgeBaseId: number) => void;
  onNavigate?: (view: any) => void;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "首页看板加载失败。";
}

function StatCard({ icon: Icon, label, value, color }: { icon: typeof Eye; label: string; value: string | number; color: string }) {
  return (
    <div className="stat-card">
      <div className="stat-card__icon" style={{ background: color }}>
        <Icon size={20} />
      </div>
      <div className="stat-card__content">
        <span className="stat-card__value">{value}</span>
        <span className="stat-card__label">{label}</span>
      </div>
    </div>
  );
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
  onOpenPage: (pageId: number, knowledgeBaseId: number) => void;
}) {
  const Icon = icon === "views" ? Eye : Heart;

  return (
    <section className="ranking-card">
      <div className="ranking-card__header">
        <div className="ranking-card__title">
          <Icon size={20} />
          <h3>{title}</h3>
        </div>
        <span className="ranking-card__badge">{items.length} 篇</span>
      </div>
      {items.length === 0 ? (
        <div className="ranking-card__empty">
          <p>暂无排行数据</p>
        </div>
      ) : (
        <div className="ranking-list">
          {items.map((item, index) => (
            <button
              key={`${title}-${item.page_id}`}
              className="ranking-item"
              type="button"
              onClick={() => onOpenPage(item.page_id, item.knowledge_base_id)}
            >
              <div className={`ranking-item__rank ${index < 3 ? "ranking-item__rank--top" : ""}`}>
                {index < 3 ? <Award size={16} /> : <span>{index + 1}</span>}
              </div>
              <div className="ranking-item__content">
                <strong>{item.title}</strong>
                <span className="ranking-item__meta">
                  {formatApiDateTime(item.updated_at)}
                </span>
              </div>
              <div className="ranking-item__stats">
                <span className="ranking-item__stat">
                  <Eye size={14} />
                  {item.view_count}
                </span>
                <span className="ranking-item__stat">
                  <Heart size={14} />
                  {item.like_count}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

interface QuickActionCardProps {
  icon: typeof BookOpen;
  title: string;
  description: string;
  onClick?: () => void;
  href?: string;
  color: string;
}

function QuickActionCard({ icon: Icon, title, description, onClick, href, color }: QuickActionCardProps) {
  const content = (
    <div className="quick-action-card" style={{ background: color }}>
      <div className="quick-action-card__icon">
        <Icon size={24} />
      </div>
      <div className="quick-action-card__content">
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
      {href && <ExternalLink size={16} className="quick-action-card__external" />}
    </div>
  );

  if (href) {
    return (
      <div
        className="quick-action-link"
        onClick={() => window.open(href, '_blank', 'noopener,noreferrer')}
      >
        {content}
      </div>
    );
  }

  return (
    <div className="quick-action-link" onClick={onClick}>
      {content}
    </div>
  );
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return "夜深了";
  if (hour < 9) return "早上好";
  if (hour < 12) return "上午好";
  if (hour < 14) return "中午好";
  if (hour < 18) return "下午好";
  if (hour < 22) return "晚上好";
  return "夜深了";
}

function getCurrentDate(): string {
  const now = new Date();
  const weekdays = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const weekday = weekdays[now.getDay()];
  return `${month}月${day}日 ${weekday}`;
}

export default function DashboardPage({ onOpenPage, onNavigate }: DashboardPageProps) {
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

  // 计算统计数据
  const totalViews = data?.top_by_views?.reduce((sum, item) => sum + item.view_count, 0) ?? 0;
  const totalLikes = data?.top_by_likes?.reduce((sum, item) => sum + item.like_count, 0) ?? 0;
  const totalPages = Math.max(data?.top_by_views?.length ?? 0, data?.top_by_likes?.length ?? 0);

  return (
    <div className="dashboard-page">
      {/* Hero 区域 */}
      <div className="dashboard-hero">
        <div className="dashboard-hero__content">
          <div className="dashboard-hero__badge">
            <Zap size={14} />
            <span>数据看板</span>
          </div>
          <h1 className="dashboard-hero__title">{getGreeting()}</h1>
          <p className="dashboard-hero__subtitle">
            {getCurrentDate()} · 追踪知识库中最受欢迎的内容
          </p>
        </div>
        <button
          className="dashboard-hero__refresh"
          type="button"
          onClick={() => void loadDashboard()}
          disabled={isLoading}
        >
          <RefreshCw size={16} className={isLoading ? "is-spinning" : ""} />
          <span>刷新数据</span>
        </button>
      </div>

      {message ? <div className="form-message form-message--error">{message}</div> : null}

      {isLoading && !data ? (
        <div className="dashboard-loading">
          <LoaderCircle size={24} className="is-spinning" />
          <span>正在加载首页看板...</span>
        </div>
      ) : (
        <>
          {/* 快速入口 */}
          <section className="quick-actions">
            <h2 className="section-heading">快速入口</h2>
            <div className="quick-actions-grid">
              <QuickActionCard
                icon={BookOpen}
                title="知识库"
                description="浏览和编辑文档"
                onClick={() => onNavigate?.("workspace")}
                color="linear-gradient(135deg, rgba(0, 54, 144, 0.08) 0%, rgba(0, 45, 115, 0.12) 100%)"
              />
              <QuickActionCard
                icon={Calendar}
                title="目标规划"
                description="管理目标与计划"
                onClick={() => onNavigate?.("goals")}
                color="linear-gradient(135deg, rgba(0, 54, 144, 0.08) 0%, rgba(0, 45, 115, 0.12) 100%)"
              />
              <QuickActionCard
                icon={Dumbbell}
                title="运动打卡"
                description="记录每日运动"
                onClick={() => onNavigate?.("sports")}
                color="linear-gradient(135deg, rgba(240, 147, 251, 0.08) 0%, rgba(245, 87, 108, 0.12) 100%)"
              />
              <QuickActionCard
                icon={MessageSquare}
                title="日常分享"
                description="分享生活与见解"
                onClick={() => onNavigate?.("shares")}
                color="linear-gradient(135deg, rgba(66, 153, 225, 0.08) 0%, rgba(56, 178, 172, 0.12) 100%)"
              />
              <QuickActionCard
                icon={Users}
                title="聚会邀请"
                description="组织团队活动"
                onClick={() => onNavigate?.("parties")}
                color="linear-gradient(135deg, rgba(237, 100, 166, 0.08) 0%, rgba(235, 54, 117, 0.12) 100%)"
              />
              <QuickActionCard
                icon={Award}
                title="股王大赛"
                description="投资竞技赛场"
                href="https://202guwang.com"
                color="linear-gradient(135deg, rgba(255, 206, 86, 0.08) 0%, rgba(255, 159, 28, 0.12) 100%)"
              />
            </div>
          </section>

          {/* 统计卡片 */}
          <div className="stats-grid">
            <StatCard
              icon={TrendingUp}
              label="总浏览量"
              value={totalViews.toLocaleString()}
              color="linear-gradient(135deg, #003690 0%, #002d73 100%)"
            />
            <StatCard
              icon={Heart}
              label="总点赞数"
              value={totalLikes.toLocaleString()}
              color="linear-gradient(135deg, #003690 0%, #3366b3 100%)"
            />
            <StatCard
              icon={Eye}
              label="热门页面"
              value={totalPages}
              color="linear-gradient(135deg, #3366b3 0%, #003690 100%)"
            />
          </div>

          {/* 排行榜 */}
          <div className="dashboard-grid">
            <RankingList title="浏览排行" icon="views" items={data?.top_by_views ?? []} onOpenPage={onOpenPage} />
            <RankingList title="点赞排行" icon="likes" items={data?.top_by_likes ?? []} onOpenPage={onOpenPage} />
          </div>
        </>
      )}
    </div>
  );
}
