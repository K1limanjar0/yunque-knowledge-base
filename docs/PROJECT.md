# 云雀知识库项目文档

更新时间：2026-07-06

## 项目概览

云雀知识库是一个本地优先的团队知识库应用，当前版本已重构为 Outline / Wiki.js 风格的文档工作台。它以“知识库”为空间，以“页面树”为主要组织方式，支持富文本编辑、手动保存、页面搜索、子页面、移动和归档。

技术栈：

- 后端：FastAPI、SQLModel、SQLite、Uvicorn
- 前端：React 18、Vite、TypeScript、Tiptap、lucide-react
- 存储：SQLite 数据库、本地图片和附件上传目录
- 部署：systemd 后台服务，当前远程服务器直接监听 80 端口

## 核心功能

- 账号登录和用户管理
- 知识库空间管理
- 页面树导航
- 根页面和子页面
- 富文本编辑器
- 标题和正文手动保存
- `Ctrl+S` 手动保存快捷键
- `Ctrl+K` 页面搜索和快速打开
- 页面移动
- 页面归档
- 知识库归档和恢复
- 页面归档箱和恢复
- 图片、附件上传和本地托管
- 富文本标题、折叠块、表格、任务列表
- 目标规划 tab，支持目标和日程新增、编辑、删除
- 运动打卡 tab，支持成员运动记录新增、编辑、删除
- 聚会邀请 tab，支持团队聚会邀请新增、编辑、删除
- 旧分组 / 笔记数据兼容迁移为页面树

## 操作语义

### 手动保存

系统不做自动保存。标题或正文变化后会显示“有未保存修改”，只有用户点击“保存”或按 `Ctrl+S` 后才会写入后端。

保存时带页面版本号，后端发现版本不一致会返回冲突，避免静默覆盖他人或旧页面状态。

### 归档页面

归档页面可以理解为“软删除”：

- 页面和它的所有子页面会从默认页面树、搜索、最近编辑中隐藏。
- 数据不会被物理删除，后端会写入 `archived_at` 时间。
- 当前版本提供左侧“归档箱”入口，可以恢复归档页面。
- 归档不同于旧接口里的 `deleted_at`，新版页面操作主要使用 `archived_at`。

### 归档知识库

知识库归档也是软删除语义：

- 默认知识库列表隐藏 `archived_at` 非空的知识库。
- 左侧“归档箱”可以恢复归档知识库。
- 归档知识库不会物理删除页面、附件或目标规划数据。

## 目录结构

```text
backend/
  app/
    routers/          FastAPI 路由
    services/         内容处理、页面树迁移等服务
    models.py         SQLModel 数据模型
    schemas.py        请求/响应 schema
    database.py       SQLite 初始化和轻量迁移
  data/
    app.db            SQLite 数据库
    uploads/images/   上传图片
    uploads/files/    上传附件
  requirements.txt    Python 依赖
  run.py              本地启动入口

frontend/
  src/
    api/              前端 API 客户端和类型
    components/       页面树、命令面板、保存状态等组件
    editor/           Tiptap 富文本编辑器
    hooks/            页面树和当前页面草稿状态
    pages/            工作台页面
    styles/           应用样式
    utils/            日期、页面树、草稿比较工具
  dist/               生产构建产物
  package.json

docs/
  PROJECT.md          本文档
  superpowers/        设计文档和实施计划

scripts/
  start-dev.ps1       本地开发启动
  start-prod.ps1      本地生产式启动
```

## 数据模型要点

新版页面树复用 `notes` 表，并增加页面树字段：

- `parent_note_id`：父页面 ID，空值表示知识库根页面
- `sort_order`：同级排序
- `is_pinned`：预留置顶字段
- `icon`：预留页面图标
- `cover_url`：预留页面封面
- `archived_at`：归档时间
- `source_group_id`：旧分组迁移来源

知识库增加：

- `archived_at`：知识库归档时间

新增目标规划表 `goal`，保存团队共享目标和日程：

- 标题、负责人、类型、状态、开始日期、截止日期、描述
- `deleted_at` 用于软删除

新增运动打卡表 `sportscheckin`，保存团队共享运动记录：

- 成员、运动项目、打卡日期、时长、距离、备注
- `deleted_at` 用于软删除

新增聚会邀请表 `partyinvitation`，保存团队共享聚会邀请：

- 标题、地点、时间、发起人、状态、说明
- `deleted_at` 用于软删除

兼容策略：

- `knowledge_bases` 继续作为顶层空间。
- 旧 `groups` 会迁移为一级目录页。
- 旧 `notes` 会挂到对应目录页下面。
- `group_id` 仍保留，用于兼容旧接口和 SQLite 约束。

## 本地运行

### 后端依赖

```powershell
cd backend
python -m pip install -r requirements.txt
```

`backend/requirements.txt` 中显式固定了 `bcrypt==4.0.1`，这是为了兼容 `passlib==1.7.4`。不要随意升级到 `bcrypt 5.x`，否则登录密码校验可能报 500。

### 前端依赖

```powershell
cd frontend
npm install
```

如果使用项目内便携 Node，路径通常是：

```powershell
.\.tools\node-v24.18.0-win-x64\node.exe
.\.tools\node-v24.18.0-win-x64\npm.cmd
```

### 开发启动

```powershell
.\scripts\start-dev.ps1
```

默认地址：

- 后端 API：`http://localhost:8000`
- Vite 前端：通常为 `http://localhost:5173`

### 本地生产式启动

```powershell
.\scripts\start-prod.ps1
```

该脚本会构建 `frontend/dist`，然后由 FastAPI 统一托管前端和 API。

## 测试与构建

后端测试：

```powershell
cd backend
python -m pytest -v
```

前端测试：

```powershell
cd frontend
& '..\.tools\node-v24.18.0-win-x64\node.exe' --test tests\*.test.ts
```

前端构建：

```powershell
cd frontend
$nodeDir = Resolve-Path '..\.tools\node-v24.18.0-win-x64'
$env:PATH = "$nodeDir;$env:PATH"
& "$nodeDir\npm.cmd" run build
```

当前已知构建提示：

- Vite 会提示主 chunk 超过 500 kB，这是体积警告，不影响运行。

## 远程部署信息

### 服务器

- 公网访问地址：`http://39.105.11.126/`
- 健康检查：`http://39.105.11.126/api/health`
- SSH 地址：`39.105.11.126`
- SSH 端口：`22`
- SSH 用户：`root`
- 操作系统：Ubuntu 22.04.5 LTS
- Python：3.10.12

安全说明：

- SSH 密码、应用管理员密码、`YUNQUE_SECRET_KEY` 不应写入仓库文档。
- 当前公网为 HTTP 明文访问，后续建议配置域名和 HTTPS。
- 生产环境建议禁用 root 密码登录，改用 SSH key，并修改默认管理员密码。

### 远程目录

```text
/opt/yunque/
  backend/
    app/
    data/
      app.db
      uploads/images/
    .env
    requirements.txt
  frontend/dist/
  .venv/
```

远程数据位置：

- SQLite 数据库：`/opt/yunque/backend/data/app.db`
- 上传图片：`/opt/yunque/backend/data/uploads/images/`
- 后端密钥文件：`/opt/yunque/backend/.env`
- Python 虚拟环境：`/opt/yunque/.venv/`

### systemd 服务

服务名称：`yunque.service`

服务文件：`/etc/systemd/system/yunque.service`

当前启动命令：

```text
/opt/yunque/.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 80
```

常用命令：

```bash
systemctl status yunque.service
systemctl restart yunque.service
systemctl stop yunque.service
systemctl start yunque.service
systemctl is-active yunque.service
systemctl is-enabled yunque.service
journalctl -u yunque.service --no-pager -n 100
```

当前验证状态：

- `yunque.service`：enabled
- `yunque.service`：active
- 监听端口：`0.0.0.0:80`
- 首页 GET：200
- 健康检查：`{"status":"ok"}`
- 登录接口：已验证可返回 bearer token

### 远程依赖

服务器安装过：

```bash
apt-get install -y python3.10-venv
```

远程 Python 依赖安装在：

```text
/opt/yunque/.venv/
```

关键依赖：

- `fastapi==0.115.6`
- `uvicorn[standard]==0.32.1`
- `sqlmodel==0.0.22`
- `passlib[bcrypt]==1.7.4`
- `bcrypt==4.0.1`

### 远程更新流程

本地构建前端：

```powershell
cd frontend
$nodeDir = Resolve-Path '..\.tools\node-v24.18.0-win-x64'
$env:PATH = "$nodeDir;$env:PATH"
& "$nodeDir\npm.cmd" run build
```

打包部署内容：

```powershell
python - <<'PY'
import tarfile
from pathlib import Path

root = Path.cwd()
archive = root / ".deploy" / "yunque-deploy.tar.gz"
archive.parent.mkdir(exist_ok=True)
if archive.exists():
    archive.unlink()

exclude_names = {".pytest_cache", "__pycache__"}
with tarfile.open(archive, "w:gz") as tar:
    for path in [root / "backend", root / "frontend" / "dist"]:
        for item in path.rglob("*"):
            rel_parts = item.relative_to(root).parts
            if any(part in exclude_names for part in rel_parts):
                continue
            if item.is_file():
                tar.add(item, arcname=str(item.relative_to(root)))

print(archive)
PY
```

上传并解压到远程后，更新依赖并重启：

```bash
cd /opt/yunque
/opt/yunque/.venv/bin/pip install -r /opt/yunque/backend/requirements.txt
systemctl restart yunque.service
systemctl status yunque.service
```

部署前建议先备份：

```bash
tar -czf /opt/yunque-backup-$(date +%Y%m%d%H%M%S).tar.gz -C /opt yunque
```

## 备份与恢复

必须备份：

- `backend/data/`
- `backend/.env`

本地备份：

```powershell
Copy-Item -Recurse backend\data backup\data
Copy-Item backend\.env backup\.env
```

远程备份：

```bash
tar -czf /opt/yunque-data-backup-$(date +%Y%m%d%H%M%S).tar.gz \
  -C /opt/yunque/backend data .env
```

恢复时停止服务，替换数据，再启动：

```bash
systemctl stop yunque.service
# restore backend/data and backend/.env
systemctl start yunque.service
```

## 默认账号

首次启动会创建默认管理员：

- 用户名：`admin`
- 默认密码：见初始化约定或安全渠道保存记录

公网部署后应立即修改默认管理员密码。

## 维护注意事项

- 不要把服务器 SSH 密码、应用登录密码、`.env` 内容提交到仓库。
- 不要删除 `backend/.env`，否则已有登录 token 会失效。
- 不要只备份 `app.db` 而忘记 `uploads/images/`，否则图片引用会丢。
- 升级依赖前先跑后端测试和登录接口验证。
- 远程服务异常时优先看：`journalctl -u yunque.service --no-pager -n 100`。
