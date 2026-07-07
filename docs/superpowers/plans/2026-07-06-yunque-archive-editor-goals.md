# 云雀归档、编辑器与目标规划 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add knowledge-base archiving, archived page recovery, richer editor controls, general attachment upload, and a team-wide goals tab.

**Architecture:** Extend the existing FastAPI + SQLModel API with soft-archive and goal CRUD endpoints, then consume those APIs from focused React pages/hooks. Keep uploads local and reuse the existing `Attachment` model. Preserve the current manual-save document workflow.

**Tech Stack:** FastAPI, SQLModel, SQLite, React 18, TypeScript, Vite, Tiptap 2, lucide-react, plain CSS.

## Global Constraints

- Continue using SQLite; do not introduce a new database service.
- Do not add a heavyweight UI framework.
- Preserve manual save semantics for documents.
- Do not physically delete user content.
- Do not write remote passwords, tokens, or `.env` contents into the repository.
- Use TDD: write failing tests before production code for backend behavior and focused frontend utilities.
- Existing image upload behavior must continue to work at `/api/uploads/images` and `/uploads/images/{filename}`.

---

## File Structure

- Modify `backend/app/models.py`: add `KnowledgeBase.archived_at`, add `Goal` model and enums.
- Modify `backend/app/database.py`: add lightweight migration for `knowledgebase.archived_at`.
- Modify `backend/app/config.py`: add `file_upload_dir` helper.
- Modify `backend/app/schemas.py`: add archived knowledge-base, page restore, file upload and goal schemas.
- Modify `backend/app/routers/knowledge_bases.py`: hide archived knowledge bases by default, add archive/restore/list archived endpoints.
- Modify `backend/app/routers/pages.py`: add archived pages list and restore endpoint.
- Modify `backend/app/routers/uploads.py`: add general file upload endpoint.
- Create `backend/app/routers/goals.py`: goal CRUD.
- Modify `backend/app/main.py`: register goals router and mount `/uploads/files`.
- Modify backend tests in `backend/tests/test_knowledge.py`, `backend/tests/test_pages.py`, `backend/tests/test_uploads.py`; create `backend/tests/test_goals.py`.
- Modify `frontend/src/api/types.ts`: add goal and archived API types.
- Modify `frontend/src/components/TopBar.tsx` and `frontend/src/App.tsx`: add goals tab.
- Create `frontend/src/pages/GoalsPage.tsx`: target planning UI.
- Create `frontend/src/utils/goals.ts` and `frontend/tests/goals.test.ts`: focused status filtering utility.
- Modify `frontend/src/hooks/usePageTree.ts`, `frontend/src/components/PageTreeSidebar.tsx`, `frontend/src/components/PageHeaderActions.tsx`, `frontend/src/pages/WorkspacePage.tsx`: archive and restore UI.
- Modify `frontend/src/editor/editorExtensions.ts` and `frontend/src/editor/RichTextEditor.tsx`: heading controls, details block and file attachment upload.
- Modify `frontend/src/styles/app.css`: styles for archive panels, editor controls, attachments and goals page.
- Modify docs `docs/PROJECT.md` and `docs/HANDOFF.md` only if time remains after implementation and verification.

### Task 1: Backend Knowledge Base Archive

**Files:**
- Modify: `backend/app/models.py`
- Modify: `backend/app/database.py`
- Modify: `backend/app/schemas.py`
- Modify: `backend/app/routers/knowledge_bases.py`
- Test: `backend/tests/test_knowledge.py`

**Interfaces:**
- Produces `KnowledgeBase.archived_at: Optional[datetime]`.
- Produces `GET /api/knowledge-bases/archived`.
- Produces `POST /api/knowledge-bases/{knowledge_base_id}/archive`.
- Produces `POST /api/knowledge-bases/{knowledge_base_id}/restore`.

- [ ] **Step 1: Write failing backend tests**

Add tests that create a knowledge base, archive it, assert it is hidden from `GET /api/knowledge-bases`, assert it appears in `GET /api/knowledge-bases/archived`, then restore it and assert it appears again.

- [ ] **Step 2: Run tests and verify red**

Run: `python -m pytest backend/tests/test_knowledge.py -v`
Expected: FAIL because archive endpoints and `archived_at` migration do not exist yet.

- [ ] **Step 3: Implement minimal backend support**

Add `archived_at` to `KnowledgeBase`, migration in `database.py`, schema field in `KnowledgeBaseRead`, default-list filter, archived-list endpoint, archive endpoint and restore endpoint.

- [ ] **Step 4: Run tests and verify green**

Run: `python -m pytest backend/tests/test_knowledge.py -v`
Expected: PASS.

### Task 2: Backend Page Archive Recovery

**Files:**
- Modify: `backend/app/schemas.py`
- Modify: `backend/app/routers/pages.py`
- Test: `backend/tests/test_pages.py`

**Interfaces:**
- Produces `GET /api/pages/archived?knowledge_base_id={id}`.
- Produces `POST /api/pages/{page_id}/restore`.

- [ ] **Step 1: Write failing backend tests**

Add tests that archive a parent page with a child, assert tree is empty, list archived pages, restore parent, then assert parent and child are visible again.

- [ ] **Step 2: Run tests and verify red**

Run: `python -m pytest backend/tests/test_pages.py -v`
Expected: FAIL because archived list and restore endpoint do not exist.

- [ ] **Step 3: Implement minimal backend support**

Add helper to fetch archived pages without `get_page_or_404`, add archived list endpoint, add restore endpoint that clears `archived_at` on target and archived descendants.

- [ ] **Step 4: Run tests and verify green**

Run: `python -m pytest backend/tests/test_pages.py -v`
Expected: PASS.

### Task 3: Backend File Upload

**Files:**
- Modify: `backend/app/config.py`
- Modify: `backend/app/schemas.py`
- Modify: `backend/app/routers/uploads.py`
- Modify: `backend/app/main.py`
- Test: `backend/tests/test_uploads.py`

**Interfaces:**
- Produces `POST /api/uploads/files`.
- Produces static file serving at `/uploads/files/{filename}`.
- Reuses `UploadRead`.

- [ ] **Step 1: Write failing backend tests**

Add tests for uploading `text/plain` as a file, receiving a `/uploads/files/` URL, serving the bytes, requiring auth, and rejecting oversized files.

- [ ] **Step 2: Run tests and verify red**

Run: `python -m pytest backend/tests/test_uploads.py -v`
Expected: FAIL because `/api/uploads/files` does not exist.

- [ ] **Step 3: Implement minimal backend support**

Add `file_upload_dir`, create directory in settings, add allowed file suffix mapping, write files to `uploads/files`, store `Attachment`, return `UploadRead`, and mount `/uploads/files`.

- [ ] **Step 4: Run tests and verify green**

Run: `python -m pytest backend/tests/test_uploads.py -v`
Expected: PASS.

### Task 4: Backend Goals CRUD

**Files:**
- Modify: `backend/app/models.py`
- Modify: `backend/app/schemas.py`
- Create: `backend/app/routers/goals.py`
- Modify: `backend/app/main.py`
- Test: `backend/tests/test_goals.py`

**Interfaces:**
- Produces `Goal` SQLModel.
- Produces `GET /api/goals`.
- Produces `POST /api/goals`.
- Produces `PATCH /api/goals/{goal_id}`.
- Produces `DELETE /api/goals/{goal_id}`.

- [ ] **Step 1: Write failing backend tests**

Create tests for list empty, create goal, update status/details, delete goal, and ensure deleted goals disappear from list.

- [ ] **Step 2: Run tests and verify red**

Run: `python -m pytest backend/tests/test_goals.py -v`
Expected: FAIL because goal model/router does not exist.

- [ ] **Step 3: Implement minimal backend support**

Add enum types, model, schemas, router, registration and soft delete.

- [ ] **Step 4: Run tests and verify green**

Run: `python -m pytest backend/tests/test_goals.py -v`
Expected: PASS.

### Task 5: Frontend Goals Tab

**Files:**
- Modify: `frontend/src/api/types.ts`
- Create: `frontend/src/utils/goals.ts`
- Create: `frontend/tests/goals.test.ts`
- Create: `frontend/src/pages/GoalsPage.tsx`
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/TopBar.tsx`
- Modify: `frontend/src/styles/app.css`

**Interfaces:**
- Produces `filterGoalsByStatus(goals, status)` utility.
- Produces `GoalsPage` component.
- Extends `AppView` with `"goals"`.

- [ ] **Step 1: Write failing frontend utility test**

Test that `filterGoalsByStatus` returns all goals for `"all"` and only matching goals for a concrete status.

- [ ] **Step 2: Run test and verify red**

Run: `cd frontend; & '..\.tools\node-v24.18.0-win-x64\node.exe' --test tests\goals.test.ts`
Expected: FAIL because utility does not exist.

- [ ] **Step 3: Implement utility and types**

Add goal interfaces and utility.

- [ ] **Step 4: Run focused test and verify green**

Run: `cd frontend; & '..\.tools\node-v24.18.0-win-x64\node.exe' --test tests\goals.test.ts`
Expected: PASS.

- [ ] **Step 5: Implement GoalsPage and navigation**

Build CRUD UI with status filter, form state, list actions and API calls.

- [ ] **Step 6: Run frontend tests**

Run: `cd frontend; & '..\.tools\node-v24.18.0-win-x64\node.exe' --test tests\*.test.ts`
Expected: PASS.

### Task 6: Frontend Archive UI

**Files:**
- Modify: `frontend/src/api/types.ts`
- Modify: `frontend/src/hooks/usePageTree.ts`
- Modify: `frontend/src/components/PageTreeSidebar.tsx`
- Modify: `frontend/src/components/PageHeaderActions.tsx`
- Modify: `frontend/src/pages/WorkspacePage.tsx`
- Modify: `frontend/src/styles/app.css`

**Interfaces:**
- Consumes Task 1 and Task 2 archive APIs.
- Produces UI actions for knowledge-base archive/restore and page restore.

- [ ] **Step 1: Add API methods to hook**

Add methods for archived knowledge bases, archive/restore knowledge base, archived pages and restore page.

- [ ] **Step 2: Wire sidebar panels**

Add archive buttons and a compact archive panel to restore knowledge bases or pages.

- [ ] **Step 3: Run TypeScript build**

Run: `cd frontend; $nodeDir = Resolve-Path '..\.tools\node-v24.18.0-win-x64'; $env:PATH = "$nodeDir;$env:PATH"; & "$nodeDir\npm.cmd" run build`
Expected: PASS, aside from existing Vite chunk-size warning.

### Task 7: Frontend Editor Enhancements

**Files:**
- Modify: `frontend/src/editor/editorExtensions.ts`
- Modify: `frontend/src/editor/RichTextEditor.tsx`
- Modify: `frontend/src/styles/app.css`

**Interfaces:**
- Produces Tiptap node `detailsBlock`.
- Consumes Task 3 `/api/uploads/files`.
- Preserves `/api/uploads/images` image insertion.

- [ ] **Step 1: Add details block extension**

Implement a custom Tiptap node using `details` and `summary`.

- [ ] **Step 2: Add toolbar controls**

Add paragraph/H1/H2/H3 buttons, details block insertion and file attachment upload.

- [ ] **Step 3: Run editor-related tests**

Run: `cd frontend; & '..\.tools\node-v24.18.0-win-x64\node.exe' --test tests\editorSync.test.ts`
Expected: PASS.

- [ ] **Step 4: Run full frontend build**

Run: `cd frontend; $nodeDir = Resolve-Path '..\.tools\node-v24.18.0-win-x64'; $env:PATH = "$nodeDir;$env:PATH"; & "$nodeDir\npm.cmd" run build`
Expected: PASS, aside from existing Vite chunk-size warning.

### Task 8: Full Verification and Deployment

**Files:**
- Modify: `docs/PROJECT.md`
- Modify: `docs/HANDOFF.md`
- Deployment artifact: `.deploy/yunque-deploy.tar.gz`

**Interfaces:**
- Consumes all prior tasks.
- Produces deployed application on `http://39.105.11.126/`.

- [ ] **Step 1: Run backend full suite**

Run: `python -m pytest backend/tests -v`
Expected: PASS.

- [ ] **Step 2: Run frontend full tests**

Run: `cd frontend; & '..\.tools\node-v24.18.0-win-x64\node.exe' --test tests\*.test.ts`
Expected: PASS.

- [ ] **Step 3: Run frontend production build**

Run: `cd frontend; $nodeDir = Resolve-Path '..\.tools\node-v24.18.0-win-x64'; $env:PATH = "$nodeDir;$env:PATH"; & "$nodeDir\npm.cmd" run build`
Expected: PASS, aside from existing Vite chunk-size warning.

- [ ] **Step 4: Package deploy artifact**

Create `.deploy/yunque-deploy.tar.gz` containing `backend` and `frontend/dist`, excluding caches.

- [ ] **Step 5: Back up and deploy remotely**

Back up `/opt/yunque`, upload artifact, preserve remote `backend/data` and `.env`, replace app code, install dependencies and restart `yunque.service`.

- [ ] **Step 6: Verify remote**

Verify service active and `http://39.105.11.126/api/health` returns `{"status":"ok"}`.

## Self-Review

- Spec coverage: all spec sections map to Tasks 1 through 8.
- Placeholder scan: no TBD/TODO placeholders.
- Type consistency: `archived_at`, `/api/uploads/files`, `Goal`, `GoalStatus`, and `GoalItemType` names are consistent across backend and frontend tasks.
