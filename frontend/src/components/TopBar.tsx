import {
  BookOpenText,
  CalendarCheck,
  CalendarDays,
  Dumbbell,
  Home,
  LogOut,
  MessageSquareText,
  PartyPopper,
  Shield,
  TableProperties,
  UserRound,
  ExternalLink,
} from "lucide-react";

import type { User } from "../api/types";

type AppView = "dashboard" | "workspace" | "goals" | "sports" | "parties" | "checkins" | "shares" | "personal" | "users";

interface TopBarProps {
  activeView: AppView;
  currentUser: User;
  isLoggingOut: boolean;
  onLogout: () => Promise<void>;
  onNavigate: (view: AppView) => void;
}

function roleLabel(role: User["role"]): string {
  return role === "admin" ? "管理员" : "成员";
}

export default function TopBar({
  activeView,
  currentUser,
  isLoggingOut,
  onLogout,
  onNavigate,
}: TopBarProps) {
  const isAdmin = currentUser.role === "admin";

  return (
    <header className="topbar">
      <div className="topbar__brand">
        <div className="topbar__mark" aria-hidden="true">
          <BookOpenText size={18} />
        </div>
        <div>
          <p className="eyebrow">工作台</p>
          <h1>云雀知识库</h1>
        </div>
      </div>

      <nav className="topbar__nav" aria-label="主导航">
        <button
          className={`toolbar-button${activeView === "dashboard" ? " is-active" : ""}`}
          type="button"
          onClick={() => onNavigate("dashboard")}
        >
          <Home size={16} />
          <span>首页看板</span>
        </button>
        <button
          className={`toolbar-button${activeView === "workspace" ? " is-active" : ""}`}
          type="button"
          onClick={() => onNavigate("workspace")}
        >
          <TableProperties size={16} />
          <span>知识库</span>
        </button>
        <button
          className={`toolbar-button${activeView === "goals" ? " is-active" : ""}`}
          type="button"
          onClick={() => onNavigate("goals")}
        >
          <CalendarDays size={16} />
          <span>目标规划</span>
        </button>
        <button
          className={`toolbar-button${activeView === "sports" ? " is-active" : ""}`}
          type="button"
          onClick={() => onNavigate("sports")}
        >
          <Dumbbell size={16} />
          <span>运动打卡</span>
        </button>
        <button
          className={`toolbar-button${activeView === "parties" ? " is-active" : ""}`}
          type="button"
          onClick={() => onNavigate("parties")}
        >
          <PartyPopper size={16} />
          <span>聚会邀请</span>
        </button>
        <button
          className={`toolbar-button${activeView === "checkins" ? " is-active" : ""}`}
          type="button"
          onClick={() => onNavigate("checkins")}
        >
          <CalendarCheck size={16} />
          <span>签到</span>
        </button>
        <button
          className={`toolbar-button${activeView === "shares" ? " is-active" : ""}`}
          type="button"
          onClick={() => onNavigate("shares")}
        >
          <MessageSquareText size={16} />
          <span>日常分享</span>
        </button>
        <button
          className={`toolbar-button${activeView === "personal" ? " is-active" : ""}`}
          type="button"
          onClick={() => onNavigate("personal")}
        >
          <UserRound size={16} />
          <span>个人</span>
        </button>
        {isAdmin ? (
          <button
            className={`toolbar-button${activeView === "users" ? " is-active" : ""}`}
            type="button"
            onClick={() => onNavigate("users")}
          >
            <Shield size={16} />
            <span>用户管理</span>
          </button>
        ) : null}
        <a
          href="https://k1limanjar0.github.io/202guwang/"
          target="_blank"
          rel="noopener noreferrer"
          className="toolbar-button topbar-external-link"
        >
          <ExternalLink size={16} />
          <span>股王大赛</span>
        </a>
      </nav>

      <div className="topbar__session">
        <div className="topbar__identity">
          <strong>{currentUser.display_name}</strong>
          <span>
            @{currentUser.username} · {roleLabel(currentUser.role)}
          </span>
        </div>
        <button className="toolbar-button" type="button" onClick={() => void onLogout()} disabled={isLoggingOut}>
          <LogOut size={16} />
          <span>{isLoggingOut ? "正在退出..." : "退出"}</span>
        </button>
      </div>
    </header>
  );
}
