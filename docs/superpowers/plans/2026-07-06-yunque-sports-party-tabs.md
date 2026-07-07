# 云雀运动打卡与聚会邀请 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add two top-level team tabs for sports check-ins and party invitations with CRUD, filtering, tests, build and deployment.

**Architecture:** Follow the existing goals feature pattern: SQLModel table + FastAPI router + schemas on the backend, typed API models + React page + filtering utility on the frontend. Navigation is extended through `AppView` and `TopBar`.

**Tech Stack:** FastAPI, SQLModel, SQLite, React 18, TypeScript, Vite, lucide-react, plain CSS.

## Global Constraints

- Continue using SQLite.
- Do not add a new UI framework.
- Use soft delete via `deleted_at`.
- Keep both tabs team-wide and available to logged-in users.
- Use TDD for backend API behavior and frontend filtering utilities.

---

### Task 1: Backend Models and APIs

**Files:**
- Modify: `backend/app/models.py`
- Modify: `backend/app/schemas.py`
- Create: `backend/app/routers/sports_checkins.py`
- Create: `backend/app/routers/party_invitations.py`
- Modify: `backend/app/main.py`
- Test: `backend/tests/test_sports_checkins.py`
- Test: `backend/tests/test_party_invitations.py`

**Interfaces:**
- Produces `GET/POST/PATCH/DELETE /api/sports-checkins`.
- Produces `GET/POST/PATCH/DELETE /api/party-invitations`.

- [ ] Write failing backend CRUD tests for both routers.
- [ ] Run focused tests and verify they fail with 404.
- [ ] Implement models, schemas, routers and router registration.
- [ ] Run focused tests and verify they pass.

### Task 2: Frontend Types, Filters and Pages

**Files:**
- Modify: `frontend/src/api/types.ts`
- Create: `frontend/src/utils/sportsCheckins.ts`
- Create: `frontend/src/utils/partyInvitations.ts`
- Create: `frontend/tests/sportsCheckins.test.ts`
- Create: `frontend/tests/partyInvitations.test.ts`
- Create: `frontend/src/pages/SportsCheckinsPage.tsx`
- Create: `frontend/src/pages/PartyInvitationsPage.tsx`

**Interfaces:**
- Produces `filterSportsCheckinsByType(records, type)`.
- Produces `filterPartyInvitationsByStatus(records, status)`.
- Produces two React pages consuming the new backend APIs.

- [ ] Write failing frontend filter tests.
- [ ] Run focused tests and verify missing modules fail.
- [ ] Implement types and filter utilities.
- [ ] Run focused tests and verify they pass.
- [ ] Implement the two pages with list, filter, form, edit and delete actions.

### Task 3: Navigation, Styling, Verification and Deployment

**Files:**
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/TopBar.tsx`
- Modify: `frontend/src/styles/app.css`
- Modify: `docs/PROJECT.md`
- Modify: `docs/HANDOFF.md`

**Interfaces:**
- Adds `sports` and `parties` app views.
- Adds top-bar tabs “运动打卡” and “聚会邀请”.

- [ ] Wire pages into `AppView` and `TopBar`.
- [ ] Add responsive styles matching the goals page.
- [ ] Run backend full suite.
- [ ] Run frontend full tests.
- [ ] Run frontend production build.
- [ ] Package without `backend/data` or `backend/.env`.
- [ ] Deploy to remote server with backup and preserve remote data.
- [ ] Verify remote `/api/health` and homepage.

## Self-Review

- Spec coverage: both requested tabs, CRUD, filtering, tests and deployment are covered.
- Placeholder scan: no placeholder tasks remain.
- Type consistency: route names and frontend view names are consistent.
