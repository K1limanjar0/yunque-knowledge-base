# 云雀知识库 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local-network, multi-user knowledge base web app with admin/member accounts, knowledge bases, groups, rich-text notes, image uploads, autosave, and SQLite persistence.

**Architecture:** The app is a React + Vite + TypeScript frontend backed by a FastAPI API server. FastAPI owns authentication, authorization, SQLite persistence, image storage, and production static hosting. The frontend consumes JSON APIs and uses Tiptap for structured rich-text editing.

**Tech Stack:** Python 3.10.9, FastAPI, SQLModel, SQLite, pytest, React, Vite, TypeScript, Tiptap, plain CSS modules or scoped CSS files.

## Global Constraints

- The backend deploys on the user's Windows computer and must listen on `0.0.0.0` for LAN access.
- SQLite is the first-version database and stores data in `backend/data/app.db`.
- Uploaded images are stored under `backend/data/uploads/images/`.
- First run creates default admin credentials: username `admin`, password `admin123`.
- Roles are exactly `admin` and `member`.
- Members can view and edit shared knowledge content but cannot manage users.
- Notes use structured rich-text JSON in `content_json`, extracted plain text in `content_text`, and integer `version` for conflict detection.
- Later saves with stale `version` return HTTP `409 Conflict`.
- First version does not implement registration, email recovery, document history, comments, public sharing, real-time collaborative cursors, Docker, or cloud object storage.
- Current environment has Python 3.10.9 but does not have `node`, `npm`, or `git` on PATH. Backend tests can run after Python dependencies are installed. Frontend install and runtime verification require Node.js 20 LTS or newer.

---

## File Structure

Create these backend files:

- `backend/requirements.txt`: Python dependencies.
- `backend/app/__init__.py`: Package marker.
- `backend/app/config.py`: Paths, secrets, upload settings.
- `backend/app/database.py`: SQLModel engine, session dependency, startup initialization.
- `backend/app/models.py`: SQLModel database models.
- `backend/app/schemas.py`: Pydantic request and response schemas.
- `backend/app/security.py`: Password hashing, JWT creation, authentication dependencies, role checks.
- `backend/app/services/bootstrap.py`: First-run admin creation.
- `backend/app/services/content.py`: Rich-text plain-text extraction helper.
- `backend/app/routers/auth.py`: Login, logout, current user routes.
- `backend/app/routers/users.py`: Admin-only user management routes.
- `backend/app/routers/knowledge_bases.py`: Knowledge base CRUD routes.
- `backend/app/routers/groups.py`: Group CRUD routes.
- `backend/app/routers/notes.py`: Note CRUD, move, search, version conflict routes.
- `backend/app/routers/uploads.py`: Image upload route.
- `backend/app/main.py`: FastAPI app wiring, CORS, static uploads, optional production frontend hosting.
- `backend/run.py`: Production entrypoint.
- `backend/tests/conftest.py`: Test app and isolated SQLite database.
- `backend/tests/test_auth.py`: Authentication tests.
- `backend/tests/test_users.py`: User management tests.
- `backend/tests/test_knowledge.py`: Knowledge base, group, note tests.
- `backend/tests/test_uploads.py`: Image upload tests.

Create these frontend files:

- `frontend/package.json`: Vite app scripts and dependencies.
- `frontend/index.html`: App shell.
- `frontend/tsconfig.json`: TypeScript config.
- `frontend/vite.config.ts`: Vite config and API proxy.
- `frontend/src/main.tsx`: React entrypoint.
- `frontend/src/App.tsx`: Route-level application state.
- `frontend/src/api/client.ts`: Fetch wrapper with auth token and error handling.
- `frontend/src/api/types.ts`: Shared API types.
- `frontend/src/pages/LoginPage.tsx`: Login form.
- `frontend/src/pages/WorkspacePage.tsx`: Main workbench layout.
- `frontend/src/pages/UserAdminPage.tsx`: Admin user management.
- `frontend/src/components/TopBar.tsx`: Header and account controls.
- `frontend/src/components/KnowledgeBaseSidebar.tsx`: Knowledge base list and actions.
- `frontend/src/components/DirectoryPanel.tsx`: Group and note tree.
- `frontend/src/components/SaveStatus.tsx`: Autosave status indicator.
- `frontend/src/editor/RichTextEditor.tsx`: Tiptap editor wrapper.
- `frontend/src/editor/editorExtensions.ts`: Tiptap extension list.
- `frontend/src/styles/app.css`: App layout and controls.

Create these support files:

- `scripts/start-dev.ps1`: Starts backend and frontend in development mode.
- `scripts/start-prod.ps1`: Builds or runs the production backend.
- `README.md`: Setup, Node prerequisite, Python prerequisite, first admin account, LAN access.

---

### Task 1: Backend Foundation and Health Check

**Files:**
- Create: `backend/requirements.txt`
- Create: `backend/app/__init__.py`
- Create: `backend/app/config.py`
- Create: `backend/app/database.py`
- Create: `backend/app/models.py`
- Create: `backend/app/main.py`
- Create: `backend/tests/conftest.py`
- Create: `backend/tests/test_auth.py`

**Interfaces:**
- Produces: `create_app() -> FastAPI` in `backend/app/main.py`.
- Produces: `get_session() -> Generator[Session, None, None]` in `backend/app/database.py`.
- Produces: `init_db() -> None` in `backend/app/database.py`.
- Produces: `Settings` and `get_settings() -> Settings` in `backend/app/config.py`.

- [ ] **Step 1: Write backend dependencies**

Create `backend/requirements.txt`:

```text
fastapi==0.115.6
uvicorn[standard]==0.32.1
sqlmodel==0.0.22
pydantic-settings==2.6.1
python-jose[cryptography]==3.3.0
passlib[bcrypt]==1.7.4
python-multipart==0.0.19
pytest==8.3.4
httpx==0.28.1
```

- [ ] **Step 2: Write failing health test**

Create `backend/tests/test_auth.py` with:

```python
from fastapi.testclient import TestClient


def test_health_returns_ok(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
```

Create `backend/tests/conftest.py` with:

```python
import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("YUNQUE_DATA_DIR", str(tmp_path / "data"))
    monkeypatch.setenv("YUNQUE_SECRET_KEY", "test-secret")
    from app.main import create_app

    app = create_app()
    return TestClient(app)
```

- [ ] **Step 3: Run test to verify it fails**

Run:

```powershell
cd backend
python -m pytest tests/test_auth.py::test_health_returns_ok -v
```

Expected: FAIL because `app.main` or `/api/health` is not implemented.

- [ ] **Step 4: Implement minimal backend app**

Create `backend/app/config.py`:

```python
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    data_dir: Path = Path("data")
    secret_key: str = "change-me-in-production"
    access_token_expire_minutes: int = 60 * 24
    upload_max_bytes: int = 10 * 1024 * 1024

    model_config = SettingsConfigDict(env_prefix="YUNQUE_")

    @property
    def database_url(self) -> str:
        return f"sqlite:///{self.data_dir / 'app.db'}"

    @property
    def upload_dir(self) -> Path:
        return self.data_dir / "uploads" / "images"


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    return settings
```

Create `backend/app/database.py`:

```python
from collections.abc import Generator

from sqlmodel import Session, SQLModel, create_engine

from app.config import get_settings


def get_engine():
    settings = get_settings()
    return create_engine(
        settings.database_url,
        connect_args={"check_same_thread": False},
    )


engine = get_engine()


def init_db() -> None:
    SQLModel.metadata.create_all(engine)


def get_session() -> Generator[Session, None, None]:
    with Session(engine) as session:
        yield session
```

Create `backend/app/models.py`:

```python
from datetime import datetime, timezone
from enum import Enum
from typing import Optional

from sqlmodel import Field, SQLModel


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class UserRole(str, Enum):
    admin = "admin"
    member = "member"


class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    username: str = Field(index=True, unique=True)
    display_name: str
    password_hash: str
    role: UserRole = Field(default=UserRole.member)
    is_active: bool = Field(default=True)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
```

Create `backend/app/main.py`:

```python
from fastapi import FastAPI

from app.database import init_db


def create_app() -> FastAPI:
    app = FastAPI(title="云雀知识库")

    @app.on_event("startup")
    def on_startup() -> None:
        init_db()

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app


app = create_app()
```

Create empty `backend/app/__init__.py`.

- [ ] **Step 5: Run test to verify it passes**

Run:

```powershell
cd backend
python -m pytest tests/test_auth.py::test_health_returns_ok -v
```

Expected: PASS.

- [ ] **Step 6: Checkpoint**

Because `git` is not available on PATH in the current environment, record checkpoint in the working notes: backend foundation and health route pass.

---

### Task 2: Authentication and Default Admin

**Files:**
- Modify: `backend/app/models.py`
- Create: `backend/app/schemas.py`
- Create: `backend/app/security.py`
- Create: `backend/app/services/bootstrap.py`
- Create: `backend/app/routers/auth.py`
- Modify: `backend/app/main.py`
- Modify: `backend/tests/test_auth.py`

**Interfaces:**
- Consumes: `User`, `UserRole`, `get_session()`.
- Produces: `get_current_user(session, token) -> User`.
- Produces: `require_admin(current_user) -> User`.
- Produces: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`.

- [ ] **Step 1: Extend auth tests**

Add to `backend/tests/test_auth.py`:

```python
def test_first_start_creates_default_admin(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "admin123"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["user"]["username"] == "admin"
    assert data["user"]["role"] == "admin"
    assert data["access_token"]


def test_me_returns_current_user(client: TestClient) -> None:
    login = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "admin123"},
    )
    token = login.json()["access_token"]

    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 200
    assert response.json()["username"] == "admin"


def test_wrong_password_is_rejected(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "wrong"},
    )
    assert response.status_code == 401
```

- [ ] **Step 2: Run auth tests to verify failure**

Run:

```powershell
cd backend
python -m pytest tests/test_auth.py -v
```

Expected: FAIL because auth routes are missing.

- [ ] **Step 3: Implement schemas, security, bootstrap, routes**

Create `backend/app/schemas.py`:

```python
from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field

from app.models import UserRole


class LoginRequest(BaseModel):
    username: str
    password: str


class UserRead(BaseModel):
    id: int
    username: str
    display_name: str
    role: UserRole
    is_active: bool
    created_at: datetime
    updated_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead
```

Create `backend/app/security.py`:

```python
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlmodel import Session, select

from app.config import get_settings
from app.database import get_session
from app.models import User, UserRole

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return pwd_context.verify(password, password_hash)


def create_access_token(user: User) -> str:
    settings = get_settings()
    expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=settings.access_token_expire_minutes
    )
    payload = {"sub": str(user.id), "exp": expires_at}
    return jwt.encode(payload, settings.secret_key, algorithm="HS256")


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    session: Session = Depends(get_session),
) -> User:
    if credentials is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    settings = get_settings()
    try:
        payload = jwt.decode(credentials.credentials, settings.secret_key, algorithms=["HS256"])
        user_id = int(payload["sub"])
    except (JWTError, KeyError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    user = session.get(User, user_id)
    if user is None or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Inactive user")
    return user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != UserRole.admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin required")
    return current_user
```

Create `backend/app/services/bootstrap.py`:

```python
from sqlmodel import Session, select

from app.models import User, UserRole
from app.security import hash_password


def ensure_default_admin(session: Session) -> None:
    existing_admin = session.exec(select(User).where(User.role == UserRole.admin)).first()
    if existing_admin is not None:
        return
    admin = User(
        username="admin",
        display_name="管理员",
        password_hash=hash_password("admin123"),
        role=UserRole.admin,
    )
    session.add(admin)
    session.commit()
```

Create `backend/app/routers/auth.py`:

```python
from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select

from app.database import get_session
from app.models import User
from app.schemas import LoginRequest, TokenResponse, UserRead
from app.security import create_access_token, get_current_user, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, session: Session = Depends(get_session)) -> TokenResponse:
    user = session.exec(select(User).where(User.username == payload.username)).first()
    if user is None or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    return TokenResponse(access_token=create_access_token(user), user=UserRead.model_validate(user))


@router.post("/logout")
def logout() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/me", response_model=UserRead)
def me(current_user: User = Depends(get_current_user)) -> User:
    return current_user
```

Modify `backend/app/main.py` to include bootstrap and router:

```python
from fastapi import FastAPI
from sqlmodel import Session

from app.database import engine, init_db
from app.routers import auth
from app.services.bootstrap import ensure_default_admin


def create_app() -> FastAPI:
    app = FastAPI(title="云雀知识库")

    @app.on_event("startup")
    def on_startup() -> None:
        init_db()
        with Session(engine) as session:
            ensure_default_admin(session)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(auth.router)
    return app


app = create_app()
```

Create `backend/app/routers/__init__.py`.

- [ ] **Step 4: Run auth tests to verify pass**

Run:

```powershell
cd backend
python -m pytest tests/test_auth.py -v
```

Expected: PASS.

- [ ] **Step 5: Checkpoint**

Record checkpoint: default admin login, token generation, and `/api/auth/me` pass.

---

### Task 3: Admin User Management

**Files:**
- Modify: `backend/app/schemas.py`
- Create: `backend/app/routers/users.py`
- Modify: `backend/app/main.py`
- Create: `backend/tests/test_users.py`

**Interfaces:**
- Consumes: `require_admin`, `hash_password`, `User`.
- Produces: `GET /api/users`, `POST /api/users`, `PATCH /api/users/{id}`, `POST /api/users/{id}/reset-password`.

- [ ] **Step 1: Write failing user management tests**

Create `backend/tests/test_users.py`:

```python
from fastapi.testclient import TestClient


def admin_headers(client: TestClient) -> dict[str, str]:
    response = client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_admin_can_create_member(client: TestClient) -> None:
    response = client.post(
        "/api/users",
        headers=admin_headers(client),
        json={"username": "alice", "display_name": "Alice", "password": "secret123", "role": "member"},
    )
    assert response.status_code == 200
    assert response.json()["username"] == "alice"
    assert response.json()["role"] == "member"


def test_created_member_can_login(client: TestClient) -> None:
    headers = admin_headers(client)
    client.post(
        "/api/users",
        headers=headers,
        json={"username": "alice", "display_name": "Alice", "password": "secret123", "role": "member"},
    )
    response = client.post("/api/auth/login", json={"username": "alice", "password": "secret123"})
    assert response.status_code == 200


def test_disabled_user_cannot_login(client: TestClient) -> None:
    headers = admin_headers(client)
    created = client.post(
        "/api/users",
        headers=headers,
        json={"username": "bob", "display_name": "Bob", "password": "secret123", "role": "member"},
    )
    user_id = created.json()["id"]
    client.patch(f"/api/users/{user_id}", headers=headers, json={"is_active": False})
    response = client.post("/api/auth/login", json={"username": "bob", "password": "secret123"})
    assert response.status_code == 401


def test_member_cannot_list_users(client: TestClient) -> None:
    headers = admin_headers(client)
    client.post(
        "/api/users",
        headers=headers,
        json={"username": "alice", "display_name": "Alice", "password": "secret123", "role": "member"},
    )
    login = client.post("/api/auth/login", json={"username": "alice", "password": "secret123"})
    member_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    response = client.get("/api/users", headers=member_headers)
    assert response.status_code == 403
```

- [ ] **Step 2: Run tests to verify failure**

Run:

```powershell
cd backend
python -m pytest tests/test_users.py -v
```

Expected: FAIL because `/api/users` routes are missing.

- [ ] **Step 3: Implement user schemas and routes**

Add to `backend/app/schemas.py`:

```python
class UserCreate(BaseModel):
    username: str = Field(min_length=2, max_length=40)
    display_name: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=6, max_length=128)
    role: UserRole = UserRole.member


class UserUpdate(BaseModel):
    display_name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    role: Optional[UserRole] = None
    is_active: Optional[bool] = None


class PasswordReset(BaseModel):
    password: str = Field(min_length=6, max_length=128)
```

Create `backend/app/routers/users.py`:

```python
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select

from app.database import get_session
from app.models import User
from app.schemas import PasswordReset, UserCreate, UserRead, UserUpdate
from app.security import hash_password, require_admin

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("", response_model=list[UserRead])
def list_users(
    _: User = Depends(require_admin),
    session: Session = Depends(get_session),
) -> list[User]:
    return list(session.exec(select(User).order_by(User.id)).all())


@router.post("", response_model=UserRead)
def create_user(
    payload: UserCreate,
    _: User = Depends(require_admin),
    session: Session = Depends(get_session),
) -> User:
    existing = session.exec(select(User).where(User.username == payload.username)).first()
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username already exists")
    user = User(
        username=payload.username,
        display_name=payload.display_name,
        password_hash=hash_password(payload.password),
        role=payload.role,
    )
    session.add(user)
    session.commit()
    session.refresh(user)
    return user


@router.patch("/{user_id}", response_model=UserRead)
def update_user(
    user_id: int,
    payload: UserUpdate,
    _: User = Depends(require_admin),
    session: Session = Depends(get_session),
) -> User:
    user = session.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(user, key, value)
    user.updated_at = datetime.now(timezone.utc)
    session.add(user)
    session.commit()
    session.refresh(user)
    return user


@router.post("/{user_id}/reset-password", response_model=UserRead)
def reset_password(
    user_id: int,
    payload: PasswordReset,
    _: User = Depends(require_admin),
    session: Session = Depends(get_session),
) -> User:
    user = session.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    user.password_hash = hash_password(payload.password)
    user.updated_at = datetime.now(timezone.utc)
    session.add(user)
    session.commit()
    session.refresh(user)
    return user
```

Modify `backend/app/main.py` imports and router registration:

```python
from app.routers import auth, users

app.include_router(auth.router)
app.include_router(users.router)
```

- [ ] **Step 4: Run user tests**

Run:

```powershell
cd backend
python -m pytest tests/test_users.py -v
```

Expected: PASS.

- [ ] **Step 5: Checkpoint**

Record checkpoint: admin user management passes and member access is blocked.

---

### Task 4: Knowledge Bases, Groups, and Notes API

**Files:**
- Modify: `backend/app/models.py`
- Modify: `backend/app/schemas.py`
- Create: `backend/app/services/content.py`
- Create: `backend/app/routers/knowledge_bases.py`
- Create: `backend/app/routers/groups.py`
- Create: `backend/app/routers/notes.py`
- Modify: `backend/app/main.py`
- Create: `backend/tests/test_knowledge.py`

**Interfaces:**
- Consumes: `get_current_user`.
- Produces: CRUD APIs for knowledge bases, groups, notes.
- Produces: `extract_text(content_json: dict) -> str`.

- [ ] **Step 1: Write failing knowledge tests**

Create `backend/tests/test_knowledge.py`:

```python
from fastapi.testclient import TestClient


def headers(client: TestClient) -> dict[str, str]:
    response = client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_create_kb_group_and_note(client: TestClient) -> None:
    auth = headers(client)
    kb = client.post("/api/knowledge-bases", headers=auth, json={"name": "研发", "description": "研发知识"}).json()
    group = client.post("/api/groups", headers=auth, json={"knowledge_base_id": kb["id"], "name": "后端"}).json()
    note = client.post(
        "/api/notes",
        headers=auth,
        json={
            "knowledge_base_id": kb["id"],
            "group_id": group["id"],
            "title": "FastAPI 入门",
            "content_json": {"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "hello"}]}]},
        },
    )
    assert note.status_code == 200
    assert note.json()["title"] == "FastAPI 入门"
    assert note.json()["content_text"] == "hello"
    assert note.json()["version"] == 1


def test_note_update_version_conflict(client: TestClient) -> None:
    auth = headers(client)
    kb = client.post("/api/knowledge-bases", headers=auth, json={"name": "产品"}).json()
    group = client.post("/api/groups", headers=auth, json={"knowledge_base_id": kb["id"], "name": "需求"}).json()
    note = client.post(
        "/api/notes",
        headers=auth,
        json={"knowledge_base_id": kb["id"], "group_id": group["id"], "title": "PRD", "content_json": {"type": "doc"}},
    ).json()
    first = client.patch(
        f"/api/notes/{note['id']}",
        headers=auth,
        json={"title": "PRD v2", "content_json": {"type": "doc"}, "version": 1},
    )
    stale = client.patch(
        f"/api/notes/{note['id']}",
        headers=auth,
        json={"title": "PRD v3", "content_json": {"type": "doc"}, "version": 1},
    )
    assert first.status_code == 200
    assert first.json()["version"] == 2
    assert stale.status_code == 409


def test_note_search_by_title(client: TestClient) -> None:
    auth = headers(client)
    kb = client.post("/api/knowledge-bases", headers=auth, json={"name": "运营"}).json()
    group = client.post("/api/groups", headers=auth, json={"knowledge_base_id": kb["id"], "name": "活动"}).json()
    client.post(
        "/api/notes",
        headers=auth,
        json={"knowledge_base_id": kb["id"], "group_id": group["id"], "title": "七月活动", "content_json": {"type": "doc"}},
    )
    response = client.get(f"/api/notes?knowledge_base_id={kb['id']}&keyword=七月", headers=auth)
    assert response.status_code == 200
    assert response.json()[0]["title"] == "七月活动"
```

- [ ] **Step 2: Run tests to verify failure**

Run:

```powershell
cd backend
python -m pytest tests/test_knowledge.py -v
```

Expected: FAIL because content models and routes are missing.

- [ ] **Step 3: Implement models and schemas**

Add to `backend/app/models.py`:

```python
from sqlalchemy import Column
from sqlmodel import JSON


class KnowledgeBase(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    description: str = Field(default="")
    created_by: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class Group(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    knowledge_base_id: int = Field(foreign_key="knowledgebase.id", index=True)
    name: str
    sort_order: int = Field(default=0)
    created_by: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class Note(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    knowledge_base_id: int = Field(foreign_key="knowledgebase.id", index=True)
    group_id: int = Field(foreign_key="group.id", index=True)
    title: str = Field(index=True)
    content_json: dict = Field(default_factory=dict, sa_column=Column(JSON))
    content_text: str = Field(default="")
    version: int = Field(default=1)
    created_by: int = Field(foreign_key="user.id")
    updated_by: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
    deleted_at: Optional[datetime] = Field(default=None, index=True)
```

Add to `backend/app/schemas.py`:

```python
class KnowledgeBaseCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = ""


class KnowledgeBaseUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    description: Optional[str] = None


class KnowledgeBaseRead(BaseModel):
    id: int
    name: str
    description: str
    created_by: int
    created_at: datetime
    updated_at: datetime


class GroupCreate(BaseModel):
    knowledge_base_id: int
    name: str = Field(min_length=1, max_length=120)


class GroupUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    sort_order: Optional[int] = None


class GroupRead(BaseModel):
    id: int
    knowledge_base_id: int
    name: str
    sort_order: int
    created_by: int
    created_at: datetime
    updated_at: datetime


class NoteCreate(BaseModel):
    knowledge_base_id: int
    group_id: int
    title: str = Field(min_length=1, max_length=200)
    content_json: dict[str, Any] = Field(default_factory=dict)


class NoteUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content_json: dict[str, Any]
    version: int


class NoteMove(BaseModel):
    group_id: int


class NoteRead(BaseModel):
    id: int
    knowledge_base_id: int
    group_id: int
    title: str
    content_json: dict[str, Any]
    content_text: str
    version: int
    created_by: int
    updated_by: int
    created_at: datetime
    updated_at: datetime
```

- [ ] **Step 4: Implement content extraction helper**

Create `backend/app/services/content.py`:

```python
from typing import Any


def extract_text(content_json: dict[str, Any]) -> str:
    chunks: list[str] = []

    def walk(node: Any) -> None:
        if isinstance(node, dict):
            text = node.get("text")
            if isinstance(text, str):
                chunks.append(text)
            content = node.get("content")
            if isinstance(content, list):
                for child in content:
                    walk(child)
        elif isinstance(node, list):
            for child in node:
                walk(child)

    walk(content_json)
    return " ".join(part.strip() for part in chunks if part.strip())
```

- [ ] **Step 5: Implement routers**

Create routers for knowledge bases, groups, and notes using the schemas above. Each mutating endpoint depends on `get_current_user`; each delete sets `deleted_at` for notes and hard-deletes empty groups/knowledge-base rows only after soft-deleting notes under them. For stale note update, compare `payload.version` to `note.version`; if unequal, raise:

```python
HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Note version conflict")
```

- [ ] **Step 6: Register routers**

Modify `backend/app/main.py`:

```python
from app.routers import auth, groups, knowledge_bases, notes, users

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(knowledge_bases.router)
app.include_router(groups.router)
app.include_router(notes.router)
```

- [ ] **Step 7: Run knowledge tests**

Run:

```powershell
cd backend
python -m pytest tests/test_knowledge.py -v
```

Expected: PASS.

- [ ] **Step 8: Checkpoint**

Record checkpoint: shared content API supports create, search, move, soft delete, and conflict detection.

---

### Task 5: Image Uploads

**Files:**
- Modify: `backend/app/schemas.py`
- Modify: `backend/app/models.py`
- Create: `backend/app/routers/uploads.py`
- Modify: `backend/app/main.py`
- Create: `backend/tests/test_uploads.py`

**Interfaces:**
- Consumes: `get_current_user`, `Settings.upload_dir`, `Settings.upload_max_bytes`.
- Produces: `POST /api/uploads/images`.
- Produces: static image serving from `/uploads/images/{filename}`.

- [ ] **Step 1: Write failing upload tests**

Create `backend/tests/test_uploads.py`:

```python
from fastapi.testclient import TestClient


def headers(client: TestClient) -> dict[str, str]:
    response = client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_upload_png_returns_url(client: TestClient) -> None:
    response = client.post(
        "/api/uploads/images",
        headers=headers(client),
        files={"file": ("image.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["url"].startswith("/uploads/images/")
    assert data["filename"].endswith(".png")


def test_reject_non_image_upload(client: TestClient) -> None:
    response = client.post(
        "/api/uploads/images",
        headers=headers(client),
        files={"file": ("note.txt", b"hello", "text/plain")},
    )
    assert response.status_code == 400
```

- [ ] **Step 2: Run upload tests to verify failure**

Run:

```powershell
cd backend
python -m pytest tests/test_uploads.py -v
```

Expected: FAIL because upload route is missing.

- [ ] **Step 3: Implement attachment model and upload response schema**

Add `Attachment` to `backend/app/models.py`:

```python
class Attachment(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    note_id: Optional[int] = Field(default=None, foreign_key="note.id")
    filename: str
    stored_path: str
    mime_type: str
    size: int
    uploaded_by: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=utc_now)
```

Add to `backend/app/schemas.py`:

```python
class UploadRead(BaseModel):
    id: int
    filename: str
    url: str
    mime_type: str
    size: int
```

- [ ] **Step 4: Implement upload router**

Create `backend/app/routers/uploads.py`:

```python
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlmodel import Session

from app.config import get_settings
from app.database import get_session
from app.models import Attachment, User
from app.schemas import UploadRead
from app.security import get_current_user

router = APIRouter(prefix="/api/uploads", tags=["uploads"])

ALLOWED_TYPES = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/gif": ".gif",
    "image/webp": ".webp",
}


@router.post("/images", response_model=UploadRead)
async def upload_image(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Attachment:
    settings = get_settings()
    suffix = ALLOWED_TYPES.get(file.content_type or "")
    if suffix is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported image type")
    content = await file.read()
    if len(content) > settings.upload_max_bytes:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Image too large")
    filename = f"{uuid4().hex}{suffix}"
    destination = settings.upload_dir / filename
    destination.write_bytes(content)
    attachment = Attachment(
        filename=filename,
        stored_path=str(destination),
        mime_type=file.content_type or "application/octet-stream",
        size=len(content),
        uploaded_by=current_user.id,
    )
    session.add(attachment)
    session.commit()
    session.refresh(attachment)
    return UploadRead(
        id=attachment.id,
        filename=attachment.filename,
        url=f"/uploads/images/{attachment.filename}",
        mime_type=attachment.mime_type,
        size=attachment.size,
    )
```

- [ ] **Step 5: Register router and static files**

Modify `backend/app/main.py`:

```python
from fastapi.staticfiles import StaticFiles
from app.config import get_settings
from app.routers import auth, groups, knowledge_bases, notes, uploads, users

settings = get_settings()
app.mount("/uploads/images", StaticFiles(directory=settings.upload_dir), name="uploads")
app.include_router(uploads.router)
```

- [ ] **Step 6: Run upload tests**

Run:

```powershell
cd backend
python -m pytest tests/test_uploads.py -v
```

Expected: PASS.

- [ ] **Step 7: Checkpoint**

Record checkpoint: authenticated image uploads save files and return browser-usable URLs.

---

### Task 6: Frontend Scaffold and API Client

**Files:**
- Create: `frontend/package.json`
- Create: `frontend/index.html`
- Create: `frontend/tsconfig.json`
- Create: `frontend/vite.config.ts`
- Create: `frontend/src/main.tsx`
- Create: `frontend/src/App.tsx`
- Create: `frontend/src/api/client.ts`
- Create: `frontend/src/api/types.ts`
- Create: `frontend/src/styles/app.css`

**Interfaces:**
- Consumes: backend endpoints from Tasks 2 through 5.
- Produces: `api<T>(path: string, options?: RequestInit) -> Promise<T>`.
- Produces: `setAuthToken(token: string | null) -> void`.

- [ ] **Step 1: Create frontend package**

Create `frontend/package.json`:

```json
{
  "name": "yunque-knowledge-base",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite --host 0.0.0.0",
    "build": "tsc && vite build",
    "preview": "vite preview --host 0.0.0.0"
  },
  "dependencies": {
    "@tiptap/extension-code-block-lowlight": "^2.11.0",
    "@tiptap/extension-image": "^2.11.0",
    "@tiptap/extension-link": "^2.11.0",
    "@tiptap/extension-placeholder": "^2.11.0",
    "@tiptap/extension-table": "^2.11.0",
    "@tiptap/extension-table-cell": "^2.11.0",
    "@tiptap/extension-table-header": "^2.11.0",
    "@tiptap/extension-table-row": "^2.11.0",
    "@tiptap/extension-task-item": "^2.11.0",
    "@tiptap/extension-task-list": "^2.11.0",
    "@tiptap/react": "^2.11.0",
    "@tiptap/starter-kit": "^2.11.0",
    "lucide-react": "^0.468.0",
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@types/react": "^18.3.12",
    "@types/react-dom": "^18.3.1",
    "@vitejs/plugin-react": "^4.3.4",
    "typescript": "^5.7.2",
    "vite": "^6.0.3"
  }
}
```

- [ ] **Step 2: Create Vite and TypeScript config**

Create `frontend/index.html`, `frontend/tsconfig.json`, and `frontend/vite.config.ts` with a React root and `/api` proxy to `http://localhost:8000`.

- [ ] **Step 3: Create typed API client**

Create `frontend/src/api/client.ts`:

```ts
let authToken: string | null = localStorage.getItem("authToken");

export function setAuthToken(token: string | null) {
  authToken = token;
  if (token) localStorage.setItem("authToken", token);
  else localStorage.removeItem("authToken");
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
  if (authToken) headers.set("Authorization", `Bearer ${authToken}`);
  const response = await fetch(path, { ...options, headers });
  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `HTTP ${response.status}`);
  }
  return response.json() as Promise<T>;
}
```

- [ ] **Step 4: Create shared frontend types**

Create `frontend/src/api/types.ts` defining `User`, `KnowledgeBase`, `Group`, `Note`, `UploadResult`, and request payload types matching backend schemas.

- [ ] **Step 5: Create app shell**

Create `frontend/src/main.tsx`, `frontend/src/App.tsx`, and `frontend/src/styles/app.css` with a blank authenticated shell and login placeholder.

- [ ] **Step 6: Install and build frontend**

Run after Node.js 20 LTS or newer is installed:

```powershell
cd frontend
npm install
npm run build
```

Expected: build exits with code 0.

- [ ] **Step 7: Checkpoint**

Record checkpoint: frontend scaffold builds after Node.js is installed.

---

### Task 7: Login, Workspace Layout, and User Admin UI

**Files:**
- Create: `frontend/src/pages/LoginPage.tsx`
- Create: `frontend/src/pages/WorkspacePage.tsx`
- Create: `frontend/src/pages/UserAdminPage.tsx`
- Create: `frontend/src/components/TopBar.tsx`
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/styles/app.css`

**Interfaces:**
- Consumes: `api`, `setAuthToken`, `/api/auth/login`, `/api/auth/me`, `/api/users`.
- Produces: authenticated app navigation and admin-only user management panel.

- [ ] **Step 1: Implement login page**

Create a login form that posts to `/api/auth/login`, saves `access_token`, stores current user in React state, and displays backend errors in a compact inline message.

- [ ] **Step 2: Implement top bar**

Create `TopBar` with app name `云雀知识库`, current display name, admin-only user management button, and logout button.

- [ ] **Step 3: Implement user admin page**

Create a table with username, display name, role, active state, and actions for create user, disable/enable user, reset password. Use native dialogs or inline forms for first version.

- [ ] **Step 4: Implement route-level state**

Modify `App.tsx` so unauthenticated users see `LoginPage`, authenticated users see `WorkspacePage`, and admins can switch to `UserAdminPage`.

- [ ] **Step 5: Build frontend**

Run after Node.js is installed:

```powershell
cd frontend
npm run build
```

Expected: build exits with code 0.

- [ ] **Step 6: Manual browser verification**

Start backend and frontend dev servers. Verify admin login, logout, user creation, disabling a user, and member login.

- [ ] **Step 7: Checkpoint**

Record checkpoint: authentication and user management are usable from the browser.

---

### Task 8: Knowledge Workspace UI

**Files:**
- Create: `frontend/src/components/KnowledgeBaseSidebar.tsx`
- Create: `frontend/src/components/DirectoryPanel.tsx`
- Modify: `frontend/src/pages/WorkspacePage.tsx`
- Modify: `frontend/src/styles/app.css`

**Interfaces:**
- Consumes: `/api/knowledge-bases`, `/api/groups`, `/api/notes`.
- Produces: selected knowledge base, selected group, selected note state for editor.

- [ ] **Step 1: Implement knowledge base sidebar**

Load knowledge bases, select the first one, and support create, rename, and delete with confirmation.

- [ ] **Step 2: Implement directory panel**

Load groups for the selected knowledge base, load notes for selected group, support title keyword search, and expose create group, create note, rename, delete, and move note actions.

- [ ] **Step 3: Wire workspace state**

Keep selected `knowledgeBaseId`, `groupId`, and `noteId` in `WorkspacePage`. When a knowledge base changes, refresh groups and notes.

- [ ] **Step 4: Build frontend**

Run:

```powershell
cd frontend
npm run build
```

Expected: build exits with code 0.

- [ ] **Step 5: Manual browser verification**

Verify that a member can create a knowledge base, create a group, create notes, search notes by title, and move a note to another group.

- [ ] **Step 6: Checkpoint**

Record checkpoint: three-column knowledge workspace is functional.

---

### Task 9: Rich Text Editor, Autosave, and Image Paste

**Files:**
- Create: `frontend/src/editor/editorExtensions.ts`
- Create: `frontend/src/editor/RichTextEditor.tsx`
- Create: `frontend/src/components/SaveStatus.tsx`
- Modify: `frontend/src/pages/WorkspacePage.tsx`
- Modify: `frontend/src/styles/app.css`

**Interfaces:**
- Consumes: `/api/notes/{id}`, `/api/uploads/images`.
- Produces: Tiptap JSON editing, extracted plain text, debounced autosave, conflict status.

- [ ] **Step 1: Configure Tiptap extensions**

Create `editorExtensions.ts` with StarterKit, Link, Image, TaskList, TaskItem, Table, TableRow, TableHeader, TableCell, Placeholder, and CodeBlock support.

- [ ] **Step 2: Implement editor toolbar**

Use lucide icons for bold, italic, list, quote, code, table, link, image upload, and horizontal rule controls. Keep icon buttons fixed-size with tooltips.

- [ ] **Step 3: Implement image upload command**

Create a hidden file input. On image selection, upload `FormData` to `/api/uploads/images`, then insert an image node using the returned URL.

- [ ] **Step 4: Implement paste image support**

Handle editor paste events. If clipboard contains image files, upload each file to `/api/uploads/images` and insert returned image nodes.

- [ ] **Step 5: Implement debounced autosave**

When title or editor JSON changes, wait 1 second, then PATCH `/api/notes/{id}` with `title`, `content_json`, and current `version`. On success, update local `version` and save status. On HTTP 409, set conflict status and stop autosaving until the note is reloaded.

- [ ] **Step 6: Build frontend**

Run:

```powershell
cd frontend
npm run build
```

Expected: build exits with code 0.

- [ ] **Step 7: Manual browser verification**

Verify headings, bold, italic, lists, task lists, quotes, code blocks, tables, links, horizontal rules, image upload, image paste, refresh persistence, autosave success, and conflict warning.

- [ ] **Step 8: Checkpoint**

Record checkpoint: rich-text editing is usable and protected from silent overwrite.

---

### Task 10: Production Static Hosting, Scripts, and README

**Files:**
- Modify: `backend/app/main.py`
- Create: `backend/run.py`
- Create: `scripts/start-dev.ps1`
- Create: `scripts/start-prod.ps1`
- Create: `README.md`

**Interfaces:**
- Consumes: frontend build output at `frontend/dist`.
- Produces: single production command via `scripts/start-prod.ps1`.

- [ ] **Step 1: Serve production frontend from FastAPI**

Modify `backend/app/main.py` to mount `frontend/dist` when it exists and return `index.html` for non-API routes.

- [ ] **Step 2: Create backend production entrypoint**

Create `backend/run.py`:

```python
import uvicorn


if __name__ == "__main__":
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000)
```

- [ ] **Step 3: Create development script**

Create `scripts/start-dev.ps1` that starts backend with `uvicorn app.main:app --reload --host 0.0.0.0 --port 8000` and frontend with `npm run dev -- --host 0.0.0.0`.

- [ ] **Step 4: Create production script**

Create `scripts/start-prod.ps1` that installs Python dependencies if needed, builds the frontend when Node.js is available, then runs `python backend/run.py`.

- [ ] **Step 5: Write README**

Document Python 3.10+, Node.js 20 LTS+, install commands, first admin account, LAN URL, upload directory, SQLite database path, and backup guidance for `backend/data/`.

- [ ] **Step 6: Full backend test suite**

Run:

```powershell
cd backend
python -m pytest -v
```

Expected: all backend tests pass.

- [ ] **Step 7: Full frontend build**

Run after Node.js is installed:

```powershell
cd frontend
npm run build
```

Expected: build exits with code 0.

- [ ] **Step 8: Production smoke test**

Run:

```powershell
scripts\start-prod.ps1
```

Expected: app is reachable at `http://localhost:8000`, login works with `admin/admin123`, and `/api/health` returns `{"status":"ok"}`.

- [ ] **Step 9: Checkpoint**

Record checkpoint: production startup path is documented and smoke tested.

---

## Plan Self-Review

- Spec coverage: The plan covers authentication, admin/member roles, user management, knowledge bases, groups, notes, rich text, images, autosave conflict handling, SQLite, local uploads, LAN binding, startup scripts, and README.
- Scope control: The plan excludes registration, email recovery, document history, comments, public sharing, real-time collaboration, Docker, cloud object storage, and fine-grained ACL as required.
- Environment notes: Python is available. Node.js and npm are not on PATH, so frontend build verification waits until Node.js 20 LTS or newer is installed. Git is not on PATH, so checkpoints replace commit steps in this environment.
- Type consistency: Backend models, schemas, and route payload names use `knowledge_base_id`, `group_id`, `content_json`, `content_text`, and `version` consistently.
