# Yunque Social Dashboard And Personal Modules Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a home dashboard, social interactions, party confirmations, personal todos/avatar, daily check-ins, open registration, daily shares, and deploy the verified build to the existing server.

**Architecture:** Reuse the existing SQLModel tables already present in `backend/app/models.py`, add focused FastAPI routers for missing behavior, and wire them into the existing React/Vite single-page app through new top-level tabs and shared interaction UI. Keep admin-only user management enforced in backend dependencies and frontend navigation.

**Tech Stack:** FastAPI 0.115.6, SQLModel 0.0.22, SQLite, pytest 8.3.4, React 18, TypeScript 5.7, Vite 6, lucide-react, plain CSS, systemd deployment on Ubuntu.

## Global Constraints

- Use local Git repository for version management with `mjw <2653012224@qq.com>`.
- Add the home dashboard as a top navigation tab; do not replace the existing knowledge base tab.
- Registration is open: anyone can register as an active `member` and log in immediately.
- User management tab is visible only to admins and backend user management APIs stay admin-only.
- All logged-in users can like and comment on their own content and other users' content.
- A user can like the same target at most once; toggling like off removes the like.
- A user can create multiple comments on the same target; comment delete UI is out of scope.
- Daily check-in is one record per user per calendar date.
- Party confirmation is one participant record per invitation per user.
- Preserve remote `/opt/yunque/backend/data` and `/opt/yunque/backend/.env` during deployment.
- Keep `bcrypt==4.0.1`; do not upgrade to `bcrypt 5.x`.

---

## File Structure

Backend creates focused routers:

- `backend/app/routers/interactions.py`: target validation, summaries, like toggle, comment creation.
- `backend/app/routers/dashboard.py`: ranked page lists by views and likes.
- `backend/app/routers/todos.py`: current-user todo CRUD.
- `backend/app/routers/daily_checkins.py`: status and daily create endpoint.
- `backend/app/routers/daily_shares.py`: daily share CRUD with author and interaction counts.

Backend modifies existing files:

- `backend/app/main.py`: register new routers.
- `backend/app/routers/auth.py`: add `POST /api/auth/register`.
- `backend/app/routers/users.py`: add current-user profile update endpoint.
- `backend/app/routers/party_invitations.py`: add participant read shaping, confirm, cancel confirm.
- `backend/app/routers/sports_checkins.py`: include interaction summary fields in list responses.
- `backend/app/routers/pages.py`: increment `view_count` on page reads and expose interaction summary fields where needed.
- `backend/app/schemas.py`: ensure read/request models match API responses.
- `backend/app/database.py`: add lightweight migration helpers for pre-existing SQLite databases if any new columns are needed.

Backend tests:

- `backend/tests/test_auth.py`
- `backend/tests/test_users.py`
- `backend/tests/test_interactions.py`
- `backend/tests/test_dashboard.py`
- `backend/tests/test_party_invitations.py`
- `backend/tests/test_todos.py`
- `backend/tests/test_daily_checkins.py`
- `backend/tests/test_daily_shares.py`
- `backend/tests/test_sports_checkins.py`
- `backend/tests/test_pages.py`

Frontend creates:

- `frontend/src/components/InteractionPanel.tsx`
- `frontend/src/pages/DashboardPage.tsx`
- `frontend/src/pages/DailyCheckinsPage.tsx`
- `frontend/src/pages/DailySharesPage.tsx`
- `frontend/src/pages/PersonalPage.tsx`
- `frontend/src/utils/dailyCheckins.ts`
- `frontend/src/utils/todos.ts`
- Optional helper tests in `frontend/tests/dailyCheckins.test.ts` and `frontend/tests/todos.test.ts`.

Frontend modifies:

- `frontend/src/App.tsx`: route new views, support registration, route dashboard page selection into workspace.
- `frontend/src/components/TopBar.tsx`: add tabs and avatar-aware identity.
- `frontend/src/pages/LoginPage.tsx`: add login/register mode switch.
- `frontend/src/pages/WorkspacePage.tsx`: optionally accept `initialPageId`, show interaction panel below selected page.
- `frontend/src/pages/SportsCheckinsPage.tsx`: add reusable interaction panel for each record.
- `frontend/src/pages/PartyInvitationsPage.tsx`: add confirm/cancel and participant count UI.
- `frontend/src/api/types.ts`: add all new request/response types and avatar field.
- `frontend/src/styles/app.css`: add styles for new tabs/pages/interactions.

---

### Task 1: Backend Auth Registration And Profile Update

**Files:**
- Modify: `backend/app/routers/auth.py`
- Modify: `backend/app/routers/users.py`
- Modify: `backend/app/schemas.py`
- Test: `backend/tests/test_auth.py`
- Test: `backend/tests/test_users.py`

**Interfaces:**
- Consumes: `RegisterRequest`, `TokenResponse`, `UserProfileUpdate`, `UserRead`, `hash_password()`, `create_access_token()`.
- Produces: `POST /api/auth/register`, `PATCH /api/users/me`.

- [ ] **Step 1: Write failing registration tests**

Add tests asserting `POST /api/auth/register` creates an active member, returns `access_token`, rejects duplicate username with 409, and `/api/auth/me` works with the returned token.

Run: `cd backend; python -m pytest tests/test_auth.py::test_register_creates_active_member_and_returns_token tests/test_auth.py::test_register_rejects_duplicate_username -v`

Expected: FAIL because `/api/auth/register` does not exist.

- [ ] **Step 2: Implement registration**

Add an unauthenticated `register()` endpoint to `auth.py` that trims username/display name, checks duplicates, creates `User(role=UserRole.member, is_active=True)`, hashes the password, commits, refreshes, and returns `TokenResponse(access_token=create_access_token(user), user=UserRead.model_validate(user))`.

- [ ] **Step 3: Verify registration tests pass**

Run: `cd backend; python -m pytest tests/test_auth.py -v`

Expected: PASS.

- [ ] **Step 4: Write failing profile update tests**

Add tests asserting logged-in users can update their own `display_name` and `avatar_url` through `PATCH /api/users/me`, and members still cannot call admin-only `GET /api/users`.

Run: `cd backend; python -m pytest tests/test_users.py::test_current_user_can_update_profile tests/test_users.py::test_member_cannot_list_users -v`

Expected: profile test FAIL because endpoint does not exist; member admin restriction remains PASS.

- [ ] **Step 5: Implement profile update**

Add `PATCH /api/users/me` in `users.py`, depending on `get_current_user`, applying `UserProfileUpdate` fields, updating `updated_at`, and returning `UserRead`.

- [ ] **Step 6: Verify task tests and commit**

Run: `cd backend; python -m pytest tests/test_auth.py tests/test_users.py -v`

Expected: PASS.

Commit: `git add backend/app/routers/auth.py backend/app/routers/users.py backend/app/schemas.py backend/tests/test_auth.py backend/tests/test_users.py && git commit -m "feat: add open registration and profile update"`

---

### Task 2: Backend Interactions Router

**Files:**
- Create: `backend/app/routers/interactions.py`
- Modify: `backend/app/main.py`
- Modify: `backend/app/schemas.py`
- Test: `backend/tests/test_interactions.py`

**Interfaces:**
- Consumes: `ContentLike`, `ContentComment`, `InteractionTargetType`, `Note`, `SportsCheckin`, `DailyShare`, `User`.
- Produces: `GET /api/interactions/{target_type}/{target_id}`, `PUT /api/interactions/{target_type}/{target_id}/like`, `POST /api/interactions/{target_type}/{target_id}/comments`.

- [ ] **Step 1: Write failing interaction tests**

Create tests covering page target like on/off, duplicate like idempotency, comment creation, comment author fields, and 404 for missing/deleted targets.

Run: `cd backend; python -m pytest tests/test_interactions.py -v`

Expected: FAIL because router is missing.

- [ ] **Step 2: Implement target validation helpers**

In `interactions.py`, implement `validate_target(session, target_type, target_id)` that accepts only existing non-deleted targets and rejects archived pages.

- [ ] **Step 3: Implement summary shaping**

Implement `build_interaction_summary(session, target_type, target_id, current_user)` returning `InteractionSummary` with counts, `liked_by_me`, and non-deleted comments joined to `User` for author name/avatar.

- [ ] **Step 4: Implement like toggle and comment creation**

Use the existing unique constraint on `(target_type, target_id, user_id)`. For `liked=true`, create only if missing. For `liked=false`, delete existing like if present. Comment creation trims body and commits `ContentComment`.

- [ ] **Step 5: Register router and verify**

Import `interactions` in `main.py` and include the router.

Run: `cd backend; python -m pytest tests/test_interactions.py -v`

Expected: PASS.

Commit: `git add backend/app/routers/interactions.py backend/app/main.py backend/app/schemas.py backend/tests/test_interactions.py && git commit -m "feat: add reusable content interactions"`

---

### Task 3: Backend Dashboard Rankings

**Files:**
- Create: `backend/app/routers/dashboard.py`
- Modify: `backend/app/main.py`
- Modify: `backend/app/routers/pages.py`
- Modify: `backend/app/schemas.py`
- Test: `backend/tests/test_dashboard.py`
- Test: `backend/tests/test_pages.py`

**Interfaces:**
- Consumes: `Note.view_count`, `ContentLike`, `ContentComment`, `InteractionTargetType.page`.
- Produces: `GET /api/dashboard`, page read increments `view_count`.

- [ ] **Step 1: Write failing dashboard tests**

Add tests creating pages with different `view_count` and likes, asserting `top_by_views` and `top_by_likes` ordering and counts.

Run: `cd backend; python -m pytest tests/test_dashboard.py -v`

Expected: FAIL because dashboard router is missing.

- [ ] **Step 2: Write failing page view-count test**

Assert two authenticated `GET /api/pages/{page_id}` calls increment `view_count` by two.

Run: `cd backend; python -m pytest tests/test_pages.py::test_get_page_increments_view_count -v`

Expected: FAIL because existing route returns without incrementing.

- [ ] **Step 3: Implement dashboard router**

Create `GET /api/dashboard` that returns `DashboardRead(top_by_views=[...], top_by_likes=[...])`, filtering `Note.deleted_at is None` and `Note.archived_at is None`, limiting each list to 10.

- [ ] **Step 4: Increment page views**

In `get_page()`, increment `page.view_count`, commit, refresh, then return the page.

- [ ] **Step 5: Register router and verify**

Run: `cd backend; python -m pytest tests/test_dashboard.py tests/test_pages.py -v`

Expected: PASS.

Commit: `git add backend/app/routers/dashboard.py backend/app/routers/pages.py backend/app/main.py backend/app/schemas.py backend/tests/test_dashboard.py backend/tests/test_pages.py && git commit -m "feat: add dashboard page rankings"`

---

### Task 4: Backend Party Confirmations

**Files:**
- Modify: `backend/app/routers/party_invitations.py`
- Modify: `backend/app/schemas.py`
- Test: `backend/tests/test_party_invitations.py`

**Interfaces:**
- Consumes: `PartyParticipant`, `PartyParticipantRead`, `PartyInvitationRead`.
- Produces: participant-enriched invitation reads, `POST /api/party-invitations/{id}/confirm`, `DELETE /api/party-invitations/{id}/confirm`.

- [ ] **Step 1: Write failing confirmation tests**

Add tests for confirm, duplicate confirm idempotency, cancel confirm idempotency, `participant_count`, `is_confirmed_by_me`, and participant avatar/display name fields.

Run: `cd backend; python -m pytest tests/test_party_invitations.py -v`

Expected: FAIL because confirm endpoints and enriched reads are missing.

- [ ] **Step 2: Implement invitation read shaping**

Add helper `to_invitation_read(invitation, session, current_user)` that loads participants joined to users and returns `PartyInvitationRead` with count and current-user flag.

- [ ] **Step 3: Update list/create/update responses**

Return shaped `PartyInvitationRead` objects from list/create/update instead of bare `PartyInvitation` where the response model includes participant fields.

- [ ] **Step 4: Implement confirm endpoints**

Create participant if missing; delete participant if present on cancel. Return the shaped invitation after each operation.

- [ ] **Step 5: Verify and commit**

Run: `cd backend; python -m pytest tests/test_party_invitations.py -v`

Expected: PASS.

Commit: `git add backend/app/routers/party_invitations.py backend/app/schemas.py backend/tests/test_party_invitations.py && git commit -m "feat: add party attendance confirmations"`

---

### Task 5: Backend Todos, Daily Check-ins, Daily Shares

**Files:**
- Create: `backend/app/routers/todos.py`
- Create: `backend/app/routers/daily_checkins.py`
- Create: `backend/app/routers/daily_shares.py`
- Modify: `backend/app/main.py`
- Modify: `backend/app/schemas.py`
- Test: `backend/tests/test_todos.py`
- Test: `backend/tests/test_daily_checkins.py`
- Test: `backend/tests/test_daily_shares.py`

**Interfaces:**
- Produces: `/api/todos`, `/api/daily-checkins/status`, `/api/daily-checkins`, `/api/daily-shares` endpoints.

- [ ] **Step 1: Write failing todo tests**

Test current-user scoping, create, update title/due/completion, and soft delete.

Run: `cd backend; python -m pytest tests/test_todos.py -v`

Expected: FAIL because router is missing.

- [ ] **Step 2: Implement todos router**

Use `TodoItem.created_by == current_user.id`, soft delete with `deleted_at`, update `updated_at`, and order incomplete first then due date/id.

- [ ] **Step 3: Write failing daily check-in tests**

Test initial status, successful check-in, duplicate 409, recent records, current streak, total count.

Run: `cd backend; python -m pytest tests/test_daily_checkins.py -v`

Expected: FAIL because router is missing.

- [ ] **Step 4: Implement daily check-ins router**

Use local server date via `date.today()`, enforce the model unique constraint at app level, compute streak by walking backward from today.

- [ ] **Step 5: Write failing daily share tests**

Test create/list/update/delete, author fields, user permissions, and interaction counts after a like/comment.

Run: `cd backend; python -m pytest tests/test_daily_shares.py -v`

Expected: FAIL because router is missing.

- [ ] **Step 6: Implement daily shares router**

Use author ownership for update/delete; allow admins to delete any share; list newest first; include interaction counts and `liked_by_me`.

- [ ] **Step 7: Register routers, verify, commit**

Run: `cd backend; python -m pytest tests/test_todos.py tests/test_daily_checkins.py tests/test_daily_shares.py -v`

Expected: PASS.

Commit: `git add backend/app/routers/todos.py backend/app/routers/daily_checkins.py backend/app/routers/daily_shares.py backend/app/main.py backend/app/schemas.py backend/tests/test_todos.py backend/tests/test_daily_checkins.py backend/tests/test_daily_shares.py && git commit -m "feat: add personal daily modules"`

---

### Task 6: Frontend API Types, Helpers, And Navigation

**Files:**
- Modify: `frontend/src/api/types.ts`
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/TopBar.tsx`
- Create: `frontend/src/utils/dailyCheckins.ts`
- Create: `frontend/src/utils/todos.ts`
- Test: `frontend/tests/dailyCheckins.test.ts`
- Test: `frontend/tests/todos.test.ts`

**Interfaces:**
- Consumes backend response shapes from Tasks 1-5.
- Produces frontend `AppView` values: `dashboard`, `workspace`, `goals`, `sports`, `parties`, `checkins`, `shares`, `personal`, `users`.

- [ ] **Step 1: Write frontend helper tests**

Add pure tests for daily check-in status labels and todo ordering helpers.

Run: `cd frontend; & '..\.tools\node-v24.18.0-win-x64\node.exe' --test tests\dailyCheckins.test.ts tests\todos.test.ts`

Expected: FAIL because helpers do not exist.

- [ ] **Step 2: Add types and helpers**

Add `avatar_url` to `User`; add request/read interfaces for registration, interactions, dashboard, participants, todos, daily check-ins, daily shares. Implement helper functions used by tests.

- [ ] **Step 3: Update navigation skeleton**

Add `AppView` cases and topbar buttons. Ensure `users` still renders only when `currentUser.role === "admin"`.

- [ ] **Step 4: Verify and commit**

Run: `cd frontend; & '..\.tools\node-v24.18.0-win-x64\node.exe' --test tests\*.test.ts`

Expected: PASS.

Commit: `git add frontend/src/api/types.ts frontend/src/App.tsx frontend/src/components/TopBar.tsx frontend/src/utils/dailyCheckins.ts frontend/src/utils/todos.ts frontend/tests/dailyCheckins.test.ts frontend/tests/todos.test.ts && git commit -m "feat: add frontend routes and social types"`

---

### Task 7: Frontend Registration And Personal Page

**Files:**
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/pages/LoginPage.tsx`
- Create: `frontend/src/pages/PersonalPage.tsx`
- Modify: `frontend/src/styles/app.css`

**Interfaces:**
- Consumes: `POST /api/auth/register`, `PATCH /api/users/me`, `POST /api/uploads/images`, `/api/todos`.
- Produces: login/register mode switch, immediate login after register, personal avatar/profile/todo UI.

- [ ] **Step 1: Add registration flow**

Update `LoginPage` props to accept `onRegister`, add a mode switch between login and registration, and call `onRegister({ username, display_name, password })`.

- [ ] **Step 2: Wire App registration**

In `App.tsx`, implement `handleRegister` using `/api/auth/register`, store token, set current user, and enter ready state.

- [ ] **Step 3: Build PersonalPage**

Implement avatar preview/upload, display name save, todo list create/complete/delete, loading/error states, and update current user after profile save.

- [ ] **Step 4: Add responsive styles**

Add CSS for profile panel, avatar controls, todo rows, and mobile stacking.

- [ ] **Step 5: Verify TypeScript and commit**

Run: `cd frontend; $nodeDir = Resolve-Path '..\.tools\node-v24.18.0-win-x64'; $env:PATH = "$nodeDir;$env:PATH"; & "$nodeDir\npm.cmd" run build`

Expected: PASS or only existing Vite chunk-size warning.

Commit: `git add frontend/src/App.tsx frontend/src/pages/LoginPage.tsx frontend/src/pages/PersonalPage.tsx frontend/src/styles/app.css && git commit -m "feat: add registration and personal workspace"`

---

### Task 8: Frontend Dashboard, Daily Check-ins, Daily Shares, Interactions

**Files:**
- Create: `frontend/src/components/InteractionPanel.tsx`
- Create: `frontend/src/pages/DashboardPage.tsx`
- Create: `frontend/src/pages/DailyCheckinsPage.tsx`
- Create: `frontend/src/pages/DailySharesPage.tsx`
- Modify: `frontend/src/pages/WorkspacePage.tsx`
- Modify: `frontend/src/pages/SportsCheckinsPage.tsx`
- Modify: `frontend/src/pages/PartyInvitationsPage.tsx`
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/styles/app.css`

**Interfaces:**
- Consumes: `/api/dashboard`, `/api/daily-checkins/status`, `/api/daily-checkins`, `/api/daily-shares`, `/api/interactions`, party confirm endpoints.
- Produces: user-facing pages and controls for all requested modules.

- [ ] **Step 1: Build InteractionPanel**

Load summary by target, toggle like, create comments, and show comment list. Use icon buttons and stable compact layout.

- [ ] **Step 2: Build DashboardPage**

Display top pages by views and likes. Provide a callback so clicking a ranked page switches to the knowledge base and opens the page.

- [ ] **Step 3: Build DailyCheckinsPage**

Display checked-today status, streak, total count, recent records, note input, and one-click check-in.

- [ ] **Step 4: Build DailySharesPage**

Create short share posts, list newest shares, allow author edit/delete, and include `InteractionPanel` for each share.

- [ ] **Step 5: Wire interactions into existing pages**

Add page-level `InteractionPanel` below `RichTextEditor` in `WorkspacePage`, add per-record panels in `SportsCheckinsPage`, and add confirm/cancel/count UI in `PartyInvitationsPage`.

- [ ] **Step 6: Verify frontend tests and build**

Run: `cd frontend; & '..\.tools\node-v24.18.0-win-x64\node.exe' --test tests\*.test.ts`

Expected: PASS.

Run: `cd frontend; $nodeDir = Resolve-Path '..\.tools\node-v24.18.0-win-x64'; $env:PATH = "$nodeDir;$env:PATH"; & "$nodeDir\npm.cmd" run build`

Expected: PASS or only existing Vite chunk-size warning.

Commit: `git add frontend/src/components/InteractionPanel.tsx frontend/src/pages/DashboardPage.tsx frontend/src/pages/DailyCheckinsPage.tsx frontend/src/pages/DailySharesPage.tsx frontend/src/pages/WorkspacePage.tsx frontend/src/pages/SportsCheckinsPage.tsx frontend/src/pages/PartyInvitationsPage.tsx frontend/src/App.tsx frontend/src/styles/app.css && git commit -m "feat: add social dashboard pages"`

---

### Task 9: Full Verification And Deployment

**Files:**
- Modify only if deployment documentation needs a small correction: `docs/HANDOFF.md`, `README.md`.

**Interfaces:**
- Produces deployed public app at `http://39.105.11.126/` with healthy `/api/health`.

- [ ] **Step 1: Run full backend tests**

Run: `cd backend; python -m pytest -v`

Expected: all tests PASS.

- [ ] **Step 2: Run full frontend tests**

Run: `cd frontend; & '..\.tools\node-v24.18.0-win-x64\node.exe' --test tests\*.test.ts`

Expected: all tests PASS.

- [ ] **Step 3: Build frontend**

Run: `cd frontend; $nodeDir = Resolve-Path '..\.tools\node-v24.18.0-win-x64'; $env:PATH = "$nodeDir;$env:PATH"; & "$nodeDir\npm.cmd" run build`

Expected: build PASS or only existing Vite chunk-size warning.

- [ ] **Step 4: Package deployment archive**

Create `.deploy/yunque-deploy.tar.gz` containing `backend/` and `frontend/dist/`, excluding `__pycache__`, `.pytest_cache`, `backend/data`, and local secrets.

- [ ] **Step 5: Remote backup and deploy**

SSH to `root@39.105.11.126`, run a full backup of `/opt/yunque`, extract archive into staging, copy preserved `/opt/yunque/backend/data` and `/opt/yunque/backend/.env`, swap directories, install dependencies, and restart `yunque.service`.

- [ ] **Step 6: Verify remote service**

Run remote checks: `systemctl is-active yunque.service`, `curl -s http://127.0.0.1/api/health`, and local/public check `curl -s http://39.105.11.126/api/health`.

Expected: active service and `{"status":"ok"}` health response.

- [ ] **Step 7: Commit any documentation updates**

If deployment docs changed, commit with `git add docs/HANDOFF.md README.md && git commit -m "docs: update deployment handoff"`.

---

## Self-Review Checklist

- Spec coverage: all confirmed requirements map to Tasks 1-9.
- Placeholder scan: no task contains undefined implementation targets; endpoints and files are explicit.
- Type consistency: backend schema names match existing `schemas.py` names and frontend type names mirror API responses.
- Deployment coverage: local tests, frontend build, package, backup, deploy, restart, and public health check are included.
