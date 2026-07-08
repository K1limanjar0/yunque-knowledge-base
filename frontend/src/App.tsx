import { useCallback, useEffect, useState } from "react";

import { api, getAuthToken, setAuthToken } from "./api/client";
import TopBar from "./components/TopBar";
import DashboardPage from "./pages/DashboardPage";
import DailyCheckinsPage from "./pages/DailyCheckinsPage";
import DailySharesPage from "./pages/DailySharesPage";
import GoalsPage from "./pages/GoalsPage";
import LoginPage from "./pages/LoginPage";
import PartyInvitationsPage from "./pages/PartyInvitationsPage";
import PersonalPage from "./pages/PersonalPage";
import SportsCheckinsPage from "./pages/SportsCheckinsPage";
import UserAdminPage from "./pages/UserAdminPage";
import WorkspacePage from "./pages/WorkspacePage";
import type { LoginRequest, LoginResponse, RegisterRequest, User } from "./api/types";

type SessionState = "booting" | "logged_out" | "ready";
type AppView = "dashboard" | "workspace" | "goals" | "sports" | "parties" | "checkins" | "shares" | "personal" | "users";

export default function App() {
  const [sessionState, setSessionState] = useState<SessionState>("booting");
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeView, setActiveView] = useState<AppView>("dashboard");
  const [requestedPageId, setRequestedPageId] = useState<number | null>(null);
  const [requestedKnowledgeBaseId, setRequestedKnowledgeBaseId] = useState<number | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const hydrateCurrentUser = useCallback(async () => {
    if (!getAuthToken()) {
      setSessionState("logged_out");
      return;
    }

    try {
      const user = await api<User>("/api/auth/me");
      setCurrentUser(user);
      setSessionState("ready");
    } catch {
      setAuthToken(null);
      setCurrentUser(null);
      setSessionState("logged_out");
      setSessionNotice("登录状态已过期，请重新登录。");
    }
  }, []);

  useEffect(() => {
    void hydrateCurrentUser();
  }, [hydrateCurrentUser]);

  const enterApp = (response: LoginResponse) => {
    setAuthToken(response.access_token);
    setCurrentUser(response.user);
    setActiveView("dashboard");
    setSessionNotice(null);
    setSessionState("ready");
  };

  const handleLogin = async (credentials: LoginRequest) => {
    const response = await api<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: credentials as unknown as BodyInit,
    });
    enterApp(response);
  };

  const handleRegister = async (payload: RegisterRequest) => {
    const response = await api<LoginResponse>("/api/auth/register", {
      method: "POST",
      body: payload as unknown as BodyInit,
    });
    enterApp(response);
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);

    try {
      if (getAuthToken()) {
        await api("/api/auth/logout", { method: "POST" });
      }
    } catch {
      // Local logout should still complete if the backend logout endpoint is unavailable.
    } finally {
      setAuthToken(null);
      setCurrentUser(null);
      setActiveView("workspace");
      setSessionState("logged_out");
      setSessionNotice(null);
      setIsLoggingOut(false);
    }
  };

  const handleCurrentUserChange = (user: User) => {
    setCurrentUser(user);
    if (user.role !== "admin" && activeView === "users") {
      setActiveView("workspace");
    }
  };

  const handleNavigate = (view: AppView) => {
    if (view === "users" && currentUser?.role !== "admin") {
      setActiveView("workspace");
      return;
    }
    setActiveView(view);
  };

  const openDashboardPage = (pageId: number, knowledgeBaseId: number) => {
    setRequestedKnowledgeBaseId(knowledgeBaseId);
    setRequestedPageId(pageId);
    setActiveView("workspace");
  };

  if (sessionState === "booting") {
    return (
      <div className="auth-shell">
        <section className="auth-panel auth-panel--loading">
          <div className="auth-panel__copy">
            <p className="eyebrow">云雀知识库</p>
            <h1>正在恢复会话</h1>
            <p>正在加载你的工作台和权限信息。</p>
          </div>
        </section>
      </div>
    );
  }

  if (sessionState === "logged_out") {
    return <LoginPage notice={sessionNotice} onSubmit={handleLogin} onRegister={handleRegister} />;
  }

  if (!currentUser) {
    return null;
  }

  return (
    <div className="workspace-shell">
      <TopBar
        activeView={activeView}
        currentUser={currentUser}
        isLoggingOut={isLoggingOut}
        onLogout={handleLogout}
        onNavigate={handleNavigate}
      />
      <main className={`workspace-main${activeView === "workspace" ? " workspace-main--document" : ""}`}>
        {activeView === "dashboard" ? (
          <DashboardPage onOpenPage={openDashboardPage} onNavigate={handleNavigate} />
        ) : activeView === "goals" ? (
          <GoalsPage currentUser={currentUser} />
        ) : activeView === "sports" ? (
          <SportsCheckinsPage currentUser={currentUser} />
        ) : activeView === "parties" ? (
          <PartyInvitationsPage currentUser={currentUser} />
        ) : activeView === "checkins" ? (
          <DailyCheckinsPage />
        ) : activeView === "shares" ? (
          <DailySharesPage currentUser={currentUser} />
        ) : activeView === "personal" ? (
          <PersonalPage currentUser={currentUser} onCurrentUserChange={handleCurrentUserChange} />
        ) : activeView === "users" && currentUser.role === "admin" ? (
          <UserAdminPage currentUser={currentUser} onCurrentUserChange={handleCurrentUserChange} />
        ) : (
          <WorkspacePage
            currentUser={currentUser}
            requestedPageId={requestedPageId}
            requestedKnowledgeBaseId={requestedKnowledgeBaseId}
            onRequestedPageConsumed={() => {
              setRequestedPageId(null);
              setRequestedKnowledgeBaseId(null);
            }}
          />
        )}
      </main>
    </div>
  );
}
