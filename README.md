# Yunque Knowledge Base

Yunque Knowledge Base is a LAN-friendly local knowledge base app with a FastAPI backend, a React/Vite frontend, SQLite storage, and local image uploads.

## Requirements

- Python 3.10 or newer
- Node.js 20 LTS or newer for frontend development and fresh production builds
- Optional portable Node.js bundle under `.tools/node-*-win-x64` (the included scripts use the newest matching folder automatically when present)

## Install

Backend:

```powershell
cd backend
python -m pip install -r requirements.txt
```

Frontend:

```powershell
cd frontend
npm install
```

If you want to use a portable Node.js bundle instead of a system install, put the extracted Windows x64 Node folder under `.tools/` with a name like `node-v24.18.0-win-x64`, then use the provided PowerShell scripts from the repo root.

## Start

Development mode:

```powershell
.\scripts\start-dev.ps1
```

This starts:

- backend API at `http://localhost:8000`
- frontend Vite dev server on its default port, typically `http://localhost:5173`

Production-style local hosting:

```powershell
.\scripts\start-prod.ps1
```

This script ensures backend dependencies from `backend/requirements.txt` are installed, builds `frontend/dist` when Node.js/npm is available, and then starts FastAPI on `0.0.0.0:8000`. On first production startup, it also creates `backend/.env` with a random `YUNQUE_SECRET_KEY` if that value is missing.

## First Login

On first startup, the backend creates the default admin account:

- username: `admin`
- password: `admin123`

Change that password after the first login if you are using the app on a shared network. Keep `backend/.env` private; its `YUNQUE_SECRET_KEY` signs login tokens, and changing or deleting it invalidates existing sessions.

## LAN Access

The backend binds to `0.0.0.0`, so other devices on the same LAN can reach it with:

```text
http://<your-computer-lan-ip>:8000
```

Examples include `http://192.168.1.20:8000` or `http://10.0.0.15:8000`.

## Data Paths

- SQLite database: `backend/data/app.db`
- Uploaded images: `backend/data/uploads/images/`
- Backend data root: `backend/data/`
- Production frontend build: `frontend/dist/`

FastAPI serves `frontend/dist` when it exists, while `/api/*` stays on the backend and uploaded files remain available under `/uploads/images/*`.

The implemented API uses `GET /api/groups?knowledge_base_id=<id>` for group lists and `/uploads/images/<filename>` for uploaded image URLs.

## Backups

Back up both `backend/data/` and `backend/.env` to preserve:

- the SQLite database
- uploaded images
- the signing secret used for login sessions
- any future local backend state

For a simple manual backup, stop the app and copy `backend/data/` plus `backend/.env` to another folder, drive, or sync target. Restoring those files restores the app state and keeps existing tokens valid.
