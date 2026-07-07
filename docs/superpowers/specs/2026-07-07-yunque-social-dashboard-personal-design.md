# Yunque Social Dashboard And Personal Modules Design

Date: 2026-07-07
Owner: 毛俊五

## Summary

Build the next Yunque Knowledge Base release around social engagement, daily participation, and personal productivity. The implementation will reuse the existing pre-created SQLModel tables for likes, comments, party participants, todos, daily check-ins, and daily shares, then complete the missing API routes and frontend pages.

The release also includes deployment to the existing public server after local tests and build pass.

## Confirmed Requirements

- Initialize and use the local Git repository for version management with `mjw <2653012224@qq.com>`.
- Add a top navigation tab for the home dashboard. Do not replace the existing knowledge base tab.
- Add likes and comments to knowledge base pages, sports check-ins, and daily shares.
- On the home dashboard, rank knowledge base pages by view count and like count.
- Add participant confirmation to party invitations and show confirmed participant count.
- Add a personal module containing user profile/avatar upload and personal todos.
- Add a daily check-in page where a logged-in user can check in once per day.
- Add registration to the login page. Anyone can register as an active member and log in immediately.
- Keep the user management tab visible only to admins.
- Support user avatar upload.
- Add a daily shares tab for short daily posts, with likes and comments.
- Deploy the completed version to the existing server and verify public access.

## Product Rules

- All logged-in users can like and comment on their own content and other users' content.
- A user can like the same target at most once. Toggling like off removes that like.
- A user can create multiple comments on the same target.
- Comment deletion is not part of this release. Backend keeps the existing `deleted_at` field for future soft-delete support.
- Registration creates `member` users with `is_active = true`.
- Admin-only user management remains enforced both in the frontend navigation and backend route dependencies.
- Daily check-in is one record per user per calendar date.
- Party confirmation is one participant record per invitation per user; cancelling confirmation removes that record.

## Architecture

The backend remains FastAPI + SQLModel + SQLite. New behavior is added as focused routers:

- `backend/app/routers/interactions.py`: reusable like/comment endpoints for pages, sports check-ins, and daily shares.
- `backend/app/routers/dashboard.py`: home dashboard rankings for pages by views and likes.
- `backend/app/routers/todos.py`: current user's personal todo CRUD.
- `backend/app/routers/daily_checkins.py`: daily check-in status and create endpoint.
- `backend/app/routers/daily_shares.py`: daily share CRUD plus included interaction summary.
- Existing `auth.py`: add open registration endpoint.
- Existing `party_invitations.py`: add confirm/cancel-confirm endpoints and enrich reads with participants.
- Existing `sports_checkins.py` and `pages.py`: enrich reads or expose interaction summaries through the shared interaction API.
- Existing `uploads.py` and `users.py`: support avatar upload/profile update flow without weakening admin-only user management.

The frontend remains React + Vite + TypeScript + plain CSS. New behavior is added through page components and one reusable interaction component:

- `DashboardPage.tsx`: home dashboard with top pages by views and likes.
- `DailyCheckinsPage.tsx`: current user's daily check-in status, streak, total count, and recent check-ins.
- `DailySharesPage.tsx`: list/create daily shares with like/comment controls.
- `PersonalPage.tsx`: avatar upload, display name update, and todo list.
- `InteractionPanel.tsx`: reusable like/comment control used by page detail, sports check-ins, and daily shares.
- Update `TopBar.tsx` and `App.tsx` for new tabs and routing.
- Update API types for users, interactions, dashboard rankings, participants, todos, daily check-ins, and daily shares.

## Backend Data Flow

### Registration

`POST /api/auth/register` accepts username, display name, and password. It rejects duplicate usernames, hashes the password, creates an active member, and returns the same `TokenResponse` shape as login so the frontend can sign the user in immediately.

### Interactions

`InteractionTargetType` remains the allowed target enum: `page`, `sports_checkin`, `daily_share`.

Endpoints:

- `GET /api/interactions/{target_type}/{target_id}` returns like count, comment count, whether current user liked it, and comments.
- `PUT /api/interactions/{target_type}/{target_id}/like` with `{ "liked": true | false }` toggles the current user's like.
- `POST /api/interactions/{target_type}/{target_id}/comments` creates a comment.

The router validates that the target exists and is not soft-deleted or archived before accepting likes/comments.

### Dashboard

`GET /api/dashboard` returns:

- `top_by_views`: non-deleted, non-archived pages ordered by `view_count desc`.
- `top_by_likes`: pages ordered by computed like count desc.

Each row includes page id, knowledge base id, title, view count, like count, comment count, and updated time.

### Party Invitations

Existing list/create/update/delete endpoints remain. Reads include:

- `participant_count`
- `is_confirmed_by_me`
- `participants` with user display name, avatar URL, and confirmation time

New endpoints:

- `POST /api/party-invitations/{invitation_id}/confirm`
- `DELETE /api/party-invitations/{invitation_id}/confirm`

### Todos

Todos are scoped to the current user. Users see only their own todos.

Endpoints:

- `GET /api/todos`
- `POST /api/todos`
- `PATCH /api/todos/{todo_id}`
- `DELETE /api/todos/{todo_id}` soft-deletes the item.

### Daily Check-ins

`GET /api/daily-checkins/status` returns today's status, current streak, total count, and recent records. `POST /api/daily-checkins` creates today's record or returns conflict if already checked in.

### Daily Shares

Daily shares are visible to all logged-in users. Authors can edit/delete their own shares; admins can delete any share if needed. Lists include author display information and interaction summary.

Endpoints:

- `GET /api/daily-shares`
- `POST /api/daily-shares`
- `PATCH /api/daily-shares/{share_id}`
- `DELETE /api/daily-shares/{share_id}`

### Avatar Upload And Profile Update

Use the existing uploads path for image files. The personal page uploads an image, receives a URL, and updates the current user's `avatar_url`. A profile endpoint should let the current user update `display_name` and `avatar_url`; admin user management remains separate.

## Frontend UX

Top navigation adds:

- 首页看板
- 签到
- 日常分享
- 个人

Existing tabs remain:

- 知识库
- 目标规划
- 运动打卡
- 聚会邀请
- 用户管理, only for admins

The dashboard uses compact operational panels rather than a marketing-style landing page. Rankings show clickable page titles, counts, and update time. Selecting a page can navigate the user back into the knowledge base view and open that page when practical; otherwise it shows enough identifying information to find the page.

Interaction UI uses icons from `lucide-react` for like and comment actions. Comment forms are compact, inline, and reuse existing button/input styling.

The personal page contains profile/avatar controls and todos in one work-focused view. Avatar upload should show the current avatar when present and a stable fallback when absent.

The registration form lives on the existing login page as a mode switch, not a separate route. Successful registration stores the token and enters the app immediately.

## Error Handling

- Duplicate registration username returns 409 and shows a readable login-page error.
- Invalid interaction targets return 404.
- Repeated daily check-in returns 409; the frontend refreshes status and shows that today's check-in already exists.
- Duplicate party confirmation is idempotent and returns the current invitation read model.
- Cancelling a non-existing confirmation is also idempotent and returns the current invitation read model.
- Upload/profile failures show inline errors without losing form state.

## Testing Strategy

Backend pytest coverage:

- Auth registration creates active members, rejects duplicates, and returns token response.
- Interactions: like toggle, one-like-per-user uniqueness, comments, target validation.
- Dashboard: ranks pages by views and likes.
- Sports check-ins can receive interaction summaries through the interaction API.
- Party invitations: confirm, cancel confirm, participant count, participants list.
- Todos: current-user scoping, create, update, complete, soft delete.
- Daily check-ins: once per day, status, streak, total count.
- Daily shares: create/list/update/delete plus interaction counts.
- User profile/avatar update for current user.

Frontend node test coverage:

- Pure helpers for dashboard sorting/formatting if extracted.
- Todo filtering/order helpers if extracted.
- Daily check-in streak/status helper if extracted.
- Existing tests continue to pass.

Manual browser verification:

- Login and open each tab.
- Register a new user and confirm immediate login.
- Upload avatar from personal page and see it in relevant UI.
- Create todo, complete todo, delete todo.
- Check in for the day and confirm repeat check-in is blocked.
- Create daily share, like/comment it.
- Like/comment a knowledge page and a sports check-in.
- Confirm and cancel a party invitation.
- Admin sees user management; member does not.

## Deployment Plan

After local verification:

1. Build the frontend with the local Node toolchain.
2. Run backend tests and frontend tests.
3. Create a deployment archive containing `backend/` and `frontend/dist/`, excluding caches and generated Python bytecode.
4. SSH to `39.105.11.126` as the configured server user.
5. Back up `/opt/yunque` before replacing code.
6. Extract the new archive to a staging directory.
7. Preserve remote `/opt/yunque/backend/data` and `/opt/yunque/backend/.env`.
8. Swap the staging directory into `/opt/yunque`.
9. Install/update Python dependencies from `backend/requirements.txt`.
10. Restart `yunque.service`.
11. Verify `systemctl is-active yunque.service`, `http://127.0.0.1/api/health`, public `http://39.105.11.126/api/health`, and the public app UI.

## Out Of Scope

- HTTPS setup.
- Full ACL or per-knowledge-base permissions.
- Comment editing/deletion UI.
- Real-time notifications.
- Rich media support in daily shares beyond text and mood.
- Replacing SQLite.
