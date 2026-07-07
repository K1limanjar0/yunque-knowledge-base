# 云雀知识库中文界面与新增笔记修复 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将网页端界面统一中文化，优化知识库工作台布局，并修复用户在未选中分组时无法新增笔记的问题。

**Architecture:** 改动集中在 React 前端组件和 CSS，不调整后端数据模型。新增笔记时由目录面板维护一个可用的目标分组，允许用户在“全部笔记”视图下选择分组后创建笔记。

**Tech Stack:** React 18, TypeScript, Vite, lucide-react, FastAPI backend APIs.

## Global Constraints

- 所有用户可见的主要界面文案必须为中文。
- 应用名统一为“云雀知识库”。
- 不新增前端依赖。
- 保留三栏知识库工作台，但让编辑区更宽、目录操作更清晰。
- 修复必须通过 `npm run build` 验证。

---

### Task 1: 中文化全局文案

**Files:**
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/pages/LoginPage.tsx`
- Modify: `frontend/src/pages/WorkspacePage.tsx`
- Modify: `frontend/src/pages/UserAdminPage.tsx`
- Modify: `frontend/src/components/TopBar.tsx`
- Modify: `frontend/src/components/KnowledgeBaseSidebar.tsx`
- Modify: `frontend/src/components/DirectoryPanel.tsx`
- Modify: `frontend/src/components/SaveStatus.tsx`
- Modify: `frontend/src/editor/RichTextEditor.tsx`

**Interfaces:**
- Consumes: existing React props and API client.
- Produces: Chinese-only user-facing labels, empty states, prompts, status messages, and navigation.

- [ ] Replace garbled app names with `云雀知识库`.
- [ ] Translate login, navigation, workspace, user admin, save status, editor toolbar, prompts, confirmations, and empty states.
- [ ] Preserve existing behavior while changing copy.
- [ ] Run TypeScript/Vite build after edits.

### Task 2: 修复新增笔记交互

**Files:**
- Modify: `frontend/src/components/DirectoryPanel.tsx`

**Interfaces:**
- Consumes: `groups`, `selectedGroupId`, `CreateNoteRequest`, `POST /api/notes`.
- Produces: `targetGroupId` selection for note creation.

- [ ] Add a create-note target group state.
- [ ] Keep the target group synced with the selected group when a concrete group is selected.
- [ ] Enable opening the create-note form when the knowledge base has at least one group, even if `selectedGroupId` is `null`.
- [ ] Show a group selector in the create-note form whenever needed.
- [ ] Block submission with a Chinese error if no group exists.
- [ ] After creating a note, select its group and note.

### Task 3: 优化工作台布局

**Files:**
- Modify: `frontend/src/styles/app.css`
- Modify: `frontend/src/pages/WorkspacePage.tsx`
- Modify: `frontend/src/components/DirectoryPanel.tsx`
- Modify: `frontend/src/components/KnowledgeBaseSidebar.tsx`

**Interfaces:**
- Consumes: existing CSS class names.
- Produces: clearer three-column layout with wider editor, restrained panels, improved mobile wrapping.

- [ ] Adjust grid columns to `240px 360px minmax(560px, 1fr)` on desktop.
- [ ] Reduce excessive page header weight and make editor pane the dominant area.
- [ ] Make directory groups and notes stack cleanly inside the middle pane.
- [ ] Improve responsive behavior below 1180px and 760px.
- [ ] Run frontend build and verify no TypeScript/CSS regressions.

## Verification

- Run `npm run build` in `frontend` with the portable Node path.
- Run backend tests only if API behavior changes; this plan keeps backend unchanged.
- Smoke check production `http://127.0.0.1:8000/api/health` after rebuilding.
