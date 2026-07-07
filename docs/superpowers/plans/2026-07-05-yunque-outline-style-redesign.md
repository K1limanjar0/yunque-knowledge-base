# 云雀知识库 Outline/Wiki.js 风格重构 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将云雀知识库从“知识库 / 分组 / 笔记”管理界面重构为 Outline/Wiki.js 风格的团队文档工作台，支持页面树、子页面、面包屑、手动保存、搜索和归档。

**Architecture:** 后端保留 FastAPI + SQLModel + SQLite，在 `Note` 上增加页面树字段，并新增 `/api/pages` 路由作为新版前端主接口。前端保留 React + Vite + Tiptap，拆分工作台为页面树侧栏、页面编辑区、右侧目录和命令面板，复用现有编辑器和手动保存保护逻辑。

**Tech Stack:** Python 3.10, FastAPI, SQLModel, SQLite, pytest, React 18, TypeScript, Vite, Tiptap, lucide-react, plain CSS.

## Global Constraints

- 保留手动保存，不引入自动保存。
- 保留现有 `/api/notes`、`/api/groups` 接口以降低兼容风险。
- 新版前端主要使用 `/api/pages`。
- 现有 SQLite 数据库必须可迁移，不能丢失知识库、分组、笔记或上传图片。
- `group_id` 在当前数据库中是必填字段，新版页面创建必须继续写入兼容 `group_id`。
- 页面树默认不返回 `deleted_at` 或 `archived_at` 非空的页面。
- 第一版不做拖拽排序，移动页面使用“移动到...”选择器。
- 第一版不做实时协同、评论、历史版本、公开分享、复杂 ACL。
- 环境中 `git` 不在 PATH；提交步骤记录为跳过，不能使用 git 命令作为必需验证。

---

## File Structure

Backend files:

- Modify `backend/app/models.py`: add page-tree fields to `Note`.
- Modify `backend/app/schemas.py`: add page request/response schemas.
- Modify `backend/app/database.py`: add lightweight SQLite column migration for existing databases.
- Create `backend/app/services/pages.py`: page tree helpers, migration helpers, path helpers, move validation.
- Create `backend/app/routers/pages.py`: `/api/pages` endpoints.
- Modify `backend/app/main.py`: register pages router and run page-tree compatibility migration on startup.
- Create `backend/tests/test_pages.py`: page tree API tests.

Frontend files:

- Modify `frontend/src/api/types.ts`: add Page API types.
- Create `frontend/src/utils/pageTree.ts`: build tree, find path, descendant checks.
- Create `frontend/tests/pageTree.test.ts`: utility tests.
- Create `frontend/src/hooks/usePageTree.ts`: load knowledge bases, page tree, recent pages, selected page id.
- Create `frontend/src/hooks/useCurrentPageDraft.ts`: page loading and manual save state.
- Create `frontend/src/components/PageTreeSidebar.tsx`: knowledge base switcher, page tree, recent pages.
- Create `frontend/src/components/PageTree.tsx`: recursive page tree renderer.
- Create `frontend/src/components/PageTreeItem.tsx`: node row with expand, select, menu actions.
- Create `frontend/src/components/PageBreadcrumbs.tsx`: path display.
- Create `frontend/src/components/PageHeaderActions.tsx`: save, reload, move, archive controls.
- Create `frontend/src/components/PageOutlinePanel.tsx`: current page heading outline from Tiptap JSON.
- Create `frontend/src/components/CommandPalette.tsx`: Ctrl+K search dialog.
- Replace `frontend/src/pages/WorkspacePage.tsx`: compose new workbench.
- Modify `frontend/src/styles/app.css`: replace old workspace layout with document workbench layout.

## Task 1: Backend Page Model and Migration

**Files:**
- Modify: `backend/app/models.py`
- Modify: `backend/app/database.py`
- Test: `backend/tests/test_pages.py`

**Interfaces:**
- Produces `Note.parent_note_id: Optional[int]`
- Produces `Note.sort_order: int`
- Produces `Note.is_pinned: bool`
- Produces `Note.icon: Optional[str]`
- Produces `Note.cover_url: Optional[str]`
- Produces `Note.archived_at: Optional[datetime]`
- Produces `Note.source_group_id: Optional[int]`
- Produces `ensure_note_tree_columns() -> None`

- [ ] **Step 1: Write failing migration smoke test**

Append to `backend/tests/test_pages.py`:

```python
from fastapi.testclient import TestClient


def auth_headers(client: TestClient) -> dict[str, str]:
    response = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "admin123"},
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_health_still_works_after_page_tree_columns_are_initialized(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
```

- [ ] **Step 2: Run the test to verify current baseline**

Run:

```powershell
cd backend
python -m pytest tests/test_pages.py::test_health_still_works_after_page_tree_columns_are_initialized -v
```

Expected: PASS if the file imports, or FAIL because `backend/tests/test_pages.py` does not exist before Step 1 is added.

- [ ] **Step 3: Extend `Note` model**

In `backend/app/models.py`, update imports and add fields inside `class Note` after `group_id`:

```python
    parent_note_id: Optional[int] = Field(default=None, foreign_key="note.id", index=True)
    sort_order: int = Field(default=0, index=True)
    is_pinned: bool = Field(default=False)
    icon: Optional[str] = Field(default=None, max_length=32)
    cover_url: Optional[str] = Field(default=None, max_length=500)
    archived_at: Optional[datetime] = Field(default=None, index=True)
    source_group_id: Optional[int] = Field(default=None, foreign_key="group.id", index=True)
```

- [ ] **Step 4: Add SQLite column migration helper**

In `backend/app/database.py`, add:

```python
from sqlalchemy import inspect, text
```

Then add:

```python
def ensure_note_tree_columns() -> None:
    inspector = inspect(engine)
    if "note" not in inspector.get_table_names():
        return

    existing = {column["name"] for column in inspector.get_columns("note")}
    migrations = {
        "parent_note_id": "ALTER TABLE note ADD COLUMN parent_note_id INTEGER",
        "sort_order": "ALTER TABLE note ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0",
        "is_pinned": "ALTER TABLE note ADD COLUMN is_pinned BOOLEAN NOT NULL DEFAULT 0",
        "icon": "ALTER TABLE note ADD COLUMN icon VARCHAR(32)",
        "cover_url": "ALTER TABLE note ADD COLUMN cover_url VARCHAR(500)",
        "archived_at": "ALTER TABLE note ADD COLUMN archived_at DATETIME",
        "source_group_id": "ALTER TABLE note ADD COLUMN source_group_id INTEGER",
    }

    with engine.begin() as connection:
        for column_name, statement in migrations.items():
            if column_name not in existing:
                connection.execute(text(statement))
```

Modify `init_db()`:

```python
def init_db() -> None:
    SQLModel.metadata.create_all(engine)
    ensure_note_tree_columns()
```

- [ ] **Step 5: Run backend tests**

Run:

```powershell
cd backend
python -m pytest tests/test_pages.py -v
python -m pytest -v
```

Expected: all tests pass.

## Task 2: Backend Page Schemas and Services

**Files:**
- Modify: `backend/app/schemas.py`
- Create: `backend/app/services/pages.py`
- Test: `backend/tests/test_pages.py`

**Interfaces:**
- Produces `PageCreate`
- Produces `PageUpdate`
- Produces `PageTitleUpdate`
- Produces `PageMove`
- Produces `PageArchive`
- Produces `PageRead`
- Produces `PageTreeNode`
- Produces `build_page_tree(notes: list[Note]) -> list[PageTreeNode]`
- Produces `ensure_page_migration(session: Session, current_user: User) -> None`
- Produces `is_descendant(session: Session, note_id: int, possible_descendant_id: int) -> bool`

- [ ] **Step 1: Add failing tree service test**

Append to `backend/tests/test_pages.py`:

```python
def test_page_tree_endpoint_returns_group_pages_and_child_notes(client: TestClient) -> None:
    headers = auth_headers(client)
    kb = client.post("/api/knowledge-bases", headers=headers, json={"name": "产品"}).json()
    group = client.post(
        "/api/groups",
        headers=headers,
        json={"knowledge_base_id": kb["id"], "name": "需求"},
    ).json()
    note = client.post(
        "/api/notes",
        headers=headers,
        json={
            "knowledge_base_id": kb["id"],
            "group_id": group["id"],
            "title": "PRD",
            "content_json": {"type": "doc"},
        },
    ).json()

    response = client.get(f"/api/pages/tree?knowledge_base_id={kb['id']}", headers=headers)

    assert response.status_code == 200
    tree = response.json()
    assert tree[0]["title"] == "需求"
    assert tree[0]["source_group_id"] == group["id"]
    assert tree[0]["children"][0]["id"] == note["id"]
    assert tree[0]["children"][0]["title"] == "PRD"
```

- [ ] **Step 2: Run test and verify it fails**

Run:

```powershell
cd backend
python -m pytest tests/test_pages.py::test_page_tree_endpoint_returns_group_pages_and_child_notes -v
```

Expected: FAIL with 404 for `/api/pages/tree`.

- [ ] **Step 3: Add page schemas**

In `backend/app/schemas.py`, add after `NoteRead`:

```python
class PageCreate(BaseModel):
    knowledge_base_id: int
    parent_note_id: Optional[int] = None
    title: str = Field(min_length=1, max_length=200)


class PageUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content_json: dict[str, Any]
    version: int


class PageTitleUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    version: int


class PageMove(BaseModel):
    parent_note_id: Optional[int] = None
    sort_order: int = 0
    version: int


class PageArchive(BaseModel):
    version: int


class PageRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    knowledge_base_id: int
    group_id: int
    parent_note_id: Optional[int]
    sort_order: int
    is_pinned: bool
    icon: Optional[str]
    cover_url: Optional[str]
    source_group_id: Optional[int]
    title: str
    content_json: dict[str, Any]
    content_text: str
    version: int
    created_by: int
    updated_by: int
    created_at: datetime
    updated_at: datetime
    archived_at: Optional[datetime]


class PageTreeNode(PageRead):
    children: list["PageTreeNode"] = Field(default_factory=list)
```

- [ ] **Step 4: Create page service helpers**

Create `backend/app/services/pages.py` with helpers for default document, page migration, tree building, descendant detection, and compatible group selection:

```python
from datetime import datetime, timezone

from sqlmodel import Session, select

from app.models import Group, KnowledgeBase, Note, User
from app.schemas import PageTreeNode

EMPTY_DOCUMENT = {"type": "doc", "content": []}
COMPAT_GROUP_NAME = "默认"


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def get_or_create_compat_group(
    session: Session,
    knowledge_base_id: int,
    current_user: User,
) -> Group:
    statement = select(Group).where(
        Group.knowledge_base_id == knowledge_base_id,
        Group.deleted_at.is_(None),
        Group.name == COMPAT_GROUP_NAME,
    )
    group = session.exec(statement).first()
    if group is not None:
        return group

    group = Group(
        knowledge_base_id=knowledge_base_id,
        name=COMPAT_GROUP_NAME,
        sort_order=0,
        created_by=current_user.id,
        created_at=now_utc(),
        updated_at=now_utc(),
    )
    session.add(group)
    session.commit()
    session.refresh(group)
    return group


def ensure_page_migration(session: Session, current_user: User) -> None:
    groups = session.exec(select(Group).where(Group.deleted_at.is_(None))).all()
    changed = False
    for group in groups:
        existing = session.exec(
            select(Note).where(
                Note.source_group_id == group.id,
                Note.deleted_at.is_(None),
            )
        ).first()
        if existing is not None:
            continue

        directory = Note(
            knowledge_base_id=group.knowledge_base_id,
            group_id=group.id,
            parent_note_id=None,
            source_group_id=group.id,
            sort_order=group.sort_order,
            title=group.name,
            content_json=EMPTY_DOCUMENT,
            content_text="",
            created_by=current_user.id,
            updated_by=current_user.id,
            created_at=group.created_at,
            updated_at=group.updated_at,
        )
        session.add(directory)
        session.flush()

        notes = session.exec(
            select(Note).where(
                Note.group_id == group.id,
                Note.source_group_id.is_(None),
                Note.parent_note_id.is_(None),
                Note.deleted_at.is_(None),
            )
        ).all()
        for index, note in enumerate(notes):
            if note.id == directory.id:
                continue
            note.parent_note_id = directory.id
            note.sort_order = index * 10
            session.add(note)
        changed = True

    if changed:
        session.commit()


def build_page_tree(notes: list[Note]) -> list[PageTreeNode]:
    nodes = {
        note.id: PageTreeNode.model_validate(note).model_copy(update={"children": []})
        for note in notes
        if note.id is not None
    }
    roots: list[PageTreeNode] = []
    for note in sorted(notes, key=lambda item: (item.sort_order, item.updated_at, item.id or 0)):
        if note.id is None:
            continue
        node = nodes[note.id]
        if note.parent_note_id is not None and note.parent_note_id in nodes:
            nodes[note.parent_note_id].children.append(node)
        else:
            roots.append(node)
    return roots


def is_descendant(session: Session, note_id: int, possible_descendant_id: int) -> bool:
    current = session.get(Note, possible_descendant_id)
    while current is not None and current.parent_note_id is not None:
        if current.parent_note_id == note_id:
            return True
        current = session.get(Note, current.parent_note_id)
    return False
```

- [ ] **Step 5: Run schema import check**

Run:

```powershell
cd backend
python -m pytest tests/test_pages.py::test_page_tree_endpoint_returns_group_pages_and_child_notes -v
```

Expected: still FAIL with 404, but no schema import errors.

## Task 3: Backend Pages Router

**Files:**
- Create: `backend/app/routers/pages.py`
- Modify: `backend/app/main.py`
- Test: `backend/tests/test_pages.py`

**Interfaces:**
- Produces `GET /api/pages/tree`
- Produces `GET /api/pages/recent`
- Produces `GET /api/pages/search`
- Produces `POST /api/pages`
- Produces `GET /api/pages/{page_id}`
- Produces `PATCH /api/pages/{page_id}`
- Produces `PATCH /api/pages/{page_id}/title`
- Produces `POST /api/pages/{page_id}/move`
- Produces `POST /api/pages/{page_id}/archive`

- [ ] **Step 1: Add failing create/move/archive tests**

Append to `backend/tests/test_pages.py`:

```python
def test_create_root_page_and_child_page(client: TestClient) -> None:
    headers = auth_headers(client)
    kb = client.post("/api/knowledge-bases", headers=headers, json={"name": "研发"}).json()

    root = client.post(
        "/api/pages",
        headers=headers,
        json={"knowledge_base_id": kb["id"], "title": "后端"},
    )
    child = client.post(
        "/api/pages",
        headers=headers,
        json={"knowledge_base_id": kb["id"], "parent_note_id": root.json()["id"], "title": "FastAPI"},
    )

    assert root.status_code == 200
    assert root.json()["parent_note_id"] is None
    assert child.status_code == 200
    assert child.json()["parent_note_id"] == root.json()["id"]


def test_move_page_rejects_descendant_target(client: TestClient) -> None:
    headers = auth_headers(client)
    kb = client.post("/api/knowledge-bases", headers=headers, json={"name": "研发"}).json()
    root = client.post("/api/pages", headers=headers, json={"knowledge_base_id": kb["id"], "title": "A"}).json()
    child = client.post(
        "/api/pages",
        headers=headers,
        json={"knowledge_base_id": kb["id"], "parent_note_id": root["id"], "title": "B"},
    ).json()

    response = client.post(
        f"/api/pages/{root['id']}/move",
        headers=headers,
        json={"parent_note_id": child["id"], "sort_order": 0, "version": root["version"]},
    )

    assert response.status_code == 400


def test_archive_page_hides_page_and_children_from_tree(client: TestClient) -> None:
    headers = auth_headers(client)
    kb = client.post("/api/knowledge-bases", headers=headers, json={"name": "研发"}).json()
    root = client.post("/api/pages", headers=headers, json={"knowledge_base_id": kb["id"], "title": "A"}).json()
    client.post(
        "/api/pages",
        headers=headers,
        json={"knowledge_base_id": kb["id"], "parent_note_id": root["id"], "title": "B"},
    )

    archived = client.post(
        f"/api/pages/{root['id']}/archive",
        headers=headers,
        json={"version": root["version"]},
    )
    tree = client.get(f"/api/pages/tree?knowledge_base_id={kb['id']}", headers=headers)

    assert archived.status_code == 200
    assert tree.status_code == 200
    assert tree.json() == []
```

- [ ] **Step 2: Run tests and verify they fail**

Run:

```powershell
cd backend
python -m pytest tests/test_pages.py -v
```

Expected: FAIL with 404 for `/api/pages` routes.

- [ ] **Step 3: Implement pages router**

Create `backend/app/routers/pages.py` using existing notes patterns. Required route behavior:

```python
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlmodel import Session, select

from app.database import get_session
from app.models import KnowledgeBase, Note, User
from app.schemas import PageArchive, PageCreate, PageMove, PageRead, PageTitleUpdate, PageTreeNode, PageUpdate
from app.security import get_current_user
from app.services.content import extract_text
from app.services.pages import build_page_tree, ensure_page_migration, get_or_create_compat_group, is_descendant

router = APIRouter(prefix="/api/pages", tags=["pages"])
EMPTY_DOCUMENT = {"type": "doc", "content": []}


def get_knowledge_base_or_404(session: Session, knowledge_base_id: int) -> KnowledgeBase:
    knowledge_base = session.get(KnowledgeBase, knowledge_base_id)
    if knowledge_base is None or knowledge_base.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Knowledge base not found")
    return knowledge_base


def get_page_or_404(session: Session, page_id: int) -> Note:
    page = session.get(Note, page_id)
    if page is None or page.deleted_at is not None or page.archived_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Page not found")
    return page
```

Implement the routes from the interface list. Each mutating route must compare payload `version` when present and return `409` on mismatch. Archive must recursively set `archived_at` on child pages. Search must match `title` or `content_text` and order by `updated_at.desc()`.

- [ ] **Step 4: Register pages router**

In `backend/app/main.py`, import and include `pages`:

```python
from app.routers import auth, groups, knowledge_bases, notes, pages, uploads, users

app.include_router(pages.router)
```

- [ ] **Step 5: Run backend tests**

Run:

```powershell
cd backend
python -m pytest tests/test_pages.py -v
python -m pytest -v
```

Expected: all backend tests pass.

## Task 4: Frontend Types and Page Tree Utilities

**Files:**
- Modify: `frontend/src/api/types.ts`
- Create: `frontend/src/utils/pageTree.ts`
- Create: `frontend/tests/pageTree.test.ts`

**Interfaces:**
- Produces `Page`
- Produces `PageTreeNode`
- Produces `CreatePageRequest`
- Produces `UpdatePageRequest`
- Produces `MovePageRequest`
- Produces `ArchivePageRequest`
- Produces `buildPageTree(pages: Page[]) -> PageTreeNode[]`
- Produces `findPagePath(tree: PageTreeNode[], pageId: number) -> PageTreeNode[]`
- Produces `isDescendantPage(tree: PageTreeNode[], pageId: number, possibleDescendantId: number) -> boolean`

- [ ] **Step 1: Write failing frontend utility tests**

Create `frontend/tests/pageTree.test.ts`:

```ts
import assert from "node:assert/strict";
import test from "node:test";

import { buildPageTree, findPagePath, isDescendantPage } from "../src/utils/pageTree.ts";
import type { Page } from "../src/api/types.ts";

const basePage = {
  knowledge_base_id: 1,
  group_id: 1,
  sort_order: 0,
  is_pinned: false,
  icon: null,
  cover_url: null,
  source_group_id: null,
  content_json: { type: "doc" },
  content_text: "",
  version: 1,
  created_by: 1,
  updated_by: 1,
  created_at: "2026-07-05T00:00:00Z",
  updated_at: "2026-07-05T00:00:00Z",
  archived_at: null,
} satisfies Omit<Page, "id" | "parent_note_id" | "title">;

test("buildPageTree nests child pages under their parent", () => {
  const tree = buildPageTree([
    { ...basePage, id: 2, parent_note_id: 1, title: "Child" },
    { ...basePage, id: 1, parent_note_id: null, title: "Root" },
  ]);

  assert.equal(tree.length, 1);
  assert.equal(tree[0].title, "Root");
  assert.equal(tree[0].children[0].title, "Child");
});

test("findPagePath returns ancestors and selected page", () => {
  const tree = buildPageTree([
    { ...basePage, id: 1, parent_note_id: null, title: "Root" },
    { ...basePage, id: 2, parent_note_id: 1, title: "Child" },
  ]);

  assert.deepEqual(findPagePath(tree, 2).map((page) => page.title), ["Root", "Child"]);
});

test("isDescendantPage detects nested descendants", () => {
  const tree = buildPageTree([
    { ...basePage, id: 1, parent_note_id: null, title: "Root" },
    { ...basePage, id: 2, parent_note_id: 1, title: "Child" },
  ]);

  assert.equal(isDescendantPage(tree, 1, 2), true);
  assert.equal(isDescendantPage(tree, 2, 1), false);
});
```

- [ ] **Step 2: Run tests and verify failure**

Run:

```powershell
cd frontend
& '..\.tools\node-v24.18.0-win-x64\node.exe' --test tests\pageTree.test.ts
```

Expected: FAIL because `pageTree.ts` and `Page` types do not exist.

- [ ] **Step 3: Add frontend Page types**

In `frontend/src/api/types.ts`, add:

```ts
export interface Page extends Note {
  parent_note_id: number | null;
  sort_order: number;
  is_pinned: boolean;
  icon: string | null;
  cover_url: string | null;
  source_group_id: number | null;
  archived_at: string | null;
}

export interface PageTreeNode extends Page {
  children: PageTreeNode[];
}

export interface CreatePageRequest {
  knowledge_base_id: number;
  parent_note_id?: number | null;
  title: string;
}

export interface UpdatePageRequest {
  title: string;
  content_json: RichTextContent;
  version: number;
}

export interface MovePageRequest {
  parent_note_id?: number | null;
  sort_order: number;
  version: number;
}

export interface ArchivePageRequest {
  version: number;
}
```

- [ ] **Step 4: Implement utilities**

Create `frontend/src/utils/pageTree.ts`:

```ts
import type { Page, PageTreeNode } from "../api/types";

export function buildPageTree(pages: Page[]): PageTreeNode[] {
  const nodes = new Map<number, PageTreeNode>();
  for (const page of pages) {
    nodes.set(page.id, { ...page, children: [] });
  }

  const roots: PageTreeNode[] = [];
  const sorted = [...pages].sort((left, right) => left.sort_order - right.sort_order || left.id - right.id);
  for (const page of sorted) {
    const node = nodes.get(page.id);
    if (!node) continue;
    if (page.parent_note_id !== null && nodes.has(page.parent_note_id)) {
      nodes.get(page.parent_note_id)?.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export function findPagePath(tree: PageTreeNode[], pageId: number): PageTreeNode[] {
  for (const node of tree) {
    if (node.id === pageId) return [node];
    const childPath = findPagePath(node.children, pageId);
    if (childPath.length > 0) return [node, ...childPath];
  }
  return [];
}

export function isDescendantPage(
  tree: PageTreeNode[],
  pageId: number,
  possibleDescendantId: number,
): boolean {
  const path = findPagePath(tree, possibleDescendantId);
  return path.some((page) => page.id === pageId) && pageId !== possibleDescendantId;
}
```

- [ ] **Step 5: Run frontend tests**

Run:

```powershell
cd frontend
& '..\.tools\node-v24.18.0-win-x64\node.exe' --test tests\*.test.ts
```

Expected: all frontend tests pass.

## Task 5: Frontend Page Hooks and Workbench Components

**Files:**
- Create: `frontend/src/hooks/usePageTree.ts`
- Create: `frontend/src/hooks/useCurrentPageDraft.ts`
- Create: `frontend/src/components/PageTreeSidebar.tsx`
- Create: `frontend/src/components/PageTree.tsx`
- Create: `frontend/src/components/PageTreeItem.tsx`
- Create: `frontend/src/components/PageBreadcrumbs.tsx`
- Create: `frontend/src/components/PageHeaderActions.tsx`
- Create: `frontend/src/components/PageOutlinePanel.tsx`
- Create: `frontend/src/components/CommandPalette.tsx`
- Replace: `frontend/src/pages/WorkspacePage.tsx`

**Interfaces:**
- Consumes `Page`, `PageTreeNode`, page API endpoints.
- Produces a document workbench with page tree navigation, manual save, move, archive, search.

- [ ] **Step 1: Implement `usePageTree`**

Create `frontend/src/hooks/usePageTree.ts` with state for knowledge bases, selected knowledge base, tree, recent pages, loading, errors, reload, create page, move page, archive page. It must expose:

```ts
export interface PageTreeState {
  knowledgeBases: KnowledgeBase[];
  selectedKnowledgeBaseId: number | null;
  tree: PageTreeNode[];
  recentPages: Page[];
  isLoadingTree: boolean;
  treeError: string | null;
  setSelectedKnowledgeBaseId: (id: number | null) => void;
  reloadTree: () => Promise<void>;
  createPage: (title: string, parentNoteId?: number | null) => Promise<Page>;
  movePage: (page: Page, parentNoteId: number | null, sortOrder: number) => Promise<Page>;
  archivePage: (page: Page) => Promise<Page>;
}
```

- [ ] **Step 2: Implement `useCurrentPageDraft`**

Create `frontend/src/hooks/useCurrentPageDraft.ts` by moving the current manual-save logic out of `WorkspacePage.tsx`. It must expose:

```ts
export interface CurrentPageDraftState {
  page: Page | null;
  draftTitle: string;
  draftContent: RichTextContent;
  draftVersion: number | null;
  saveState: SaveState;
  saveMessage: string | null;
  lastSavedAt: string | null;
  hasUnsavedChanges: boolean;
  isLoadingPage: boolean;
  pageError: string | null;
  setDraftTitle: (title: string) => void;
  setDraftContent: (content: RichTextContent) => void;
  loadPage: (pageId: number | null) => Promise<void>;
  saveCurrentDraft: () => Promise<void>;
  reloadPage: () => Promise<void>;
}
```

The hook must preserve the existing in-flight-save protection from `didDraftStayUnchangedDuringSave`.

- [ ] **Step 3: Build visual components**

Create the page tree sidebar, tree item rows, breadcrumbs, page header actions, outline panel, and command palette. Use lucide-react icons. Keep controls compact and tool-like.

- [ ] **Step 4: Replace `WorkspacePage.tsx`**

Compose:

```tsx
<div className="knowledge-shell">
  <PageTreeSidebar ... />
  <main className="page-editor-pane">...</main>
  <PageOutlinePanel content={draftContent} />
  <CommandPalette ... />
</div>
```

Remove `DirectoryPanel` and `KnowledgeBaseSidebar` from the active workspace path.

- [ ] **Step 5: Build frontend**

Run:

```powershell
cd frontend
$nodeDir = Resolve-Path '..\.tools\node-v24.18.0-win-x64'; $env:PATH = "$nodeDir;$env:PATH"; & "$nodeDir\npm.cmd" run build
```

Expected: TypeScript and Vite build pass.

## Task 6: CSS Redesign and Final Verification

**Files:**
- Modify: `frontend/src/styles/app.css`
- Test: frontend build and all backend tests

**Interfaces:**
- Produces `.knowledge-shell`, `.page-tree-sidebar`, `.page-editor-pane`, `.page-outline-panel`, `.command-palette`, `.page-tree-item` styles.

- [ ] **Step 1: Replace workspace layout CSS**

Add CSS for:

```css
.knowledge-shell {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr) 240px;
  gap: 0;
  min-height: calc(100vh - 61px);
}

.page-tree-sidebar {
  min-width: 0;
  border-right: 1px solid var(--yq-border-light);
  background: var(--yq-bg-surface);
}

.page-editor-pane {
  min-width: 0;
  padding: 24px 40px;
  background: var(--yq-bg-surface);
}

.page-outline-panel {
  border-left: 1px solid var(--yq-border-light);
  background: var(--yq-bg-primary);
}
```

Then refine responsive behavior under 1180px and 760px.

- [ ] **Step 2: Run all frontend checks**

Run:

```powershell
cd frontend
& '..\.tools\node-v24.18.0-win-x64\node.exe' --test tests\*.test.ts
$nodeDir = Resolve-Path '..\.tools\node-v24.18.0-win-x64'; $env:PATH = "$nodeDir;$env:PATH"; & "$nodeDir\npm.cmd" run build
```

Expected: tests and build pass.

- [ ] **Step 3: Run all backend checks**

Run:

```powershell
cd backend
python -m pytest -v
```

Expected: all backend tests pass.

- [ ] **Step 4: Manual smoke checklist**

Start the app with:

```powershell
.\scripts\start-prod.ps1
```

Verify in browser:

- Login with `admin/admin123`.
- Existing knowledge bases appear.
- Existing groups appear as top-level pages.
- Existing notes appear under those pages.
- Create root page.
- Create child page.
- Edit title and body, then manually save.
- Press `Ctrl+S` to save.
- Use `Ctrl+K` to search and open a page.
- Move a page.
- Archive a page and confirm it disappears from tree.

## Plan Self-Review

- Spec coverage: tasks cover model fields, migration, page APIs, page tree UI, manual save, command palette, archive, move, search, CSS, and verification.
- Placeholder scan: plan avoids unfinished-work markers. The only example values are concrete endpoint examples and command snippets.
- Type consistency: backend schema names match frontend type names by intent; frontend uses `Page` and `PageTreeNode`, backend uses `PageRead` and `PageTreeNode`.
- Known constraint: `git` is not available in this environment, so commit steps are not included as required execution gates.
