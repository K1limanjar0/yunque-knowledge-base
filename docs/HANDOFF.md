# 云雀知识库交接文档

交接日期：2026-07-05

本文档面向后续接手开发、部署、运维的人员。它比 `docs/PROJECT.md` 更偏“交接和接手行动手册”，包含当前项目状态、关键实现、远程服务器信息、部署/回滚流程、测试验证记录、已知风险和后续建议。

> 安全约定：本文档不记录 SSH 密码、应用登录密码、`backend/.env` 里的 `YUNQUE_SECRET_KEY`。需要凭据时请通过安全渠道向项目负责人获取。

## 1. 当前结论

项目当前已经完成一次较大的工作台重构：

- 主界面从“知识库 / 分组 / 笔记”的管理面板，重构为 Outline / Wiki.js 风格的页面树文档工作台。
- 前端可以编辑标题和正文，并且只支持手动保存，不做自动保存。
- 打开页面后可以看到之前保存的正文内容。
- 页面树支持根页面、子页面、搜索、移动、归档。
- 知识库支持归档和恢复，页面支持归档箱恢复。
- 编辑器支持正文标题、折叠块、图片上传和通用附件上传。
- 顶部已新增“目标规划”tab，支持团队目标和日程的新增、编辑、删除。
- 顶部已新增“运动打卡”tab，支持成员运动记录的新增、编辑、删除。
- 顶部已新增“聚会邀请”tab，支持团队聚会邀请的新增、编辑、删除。
- 旧分组和旧笔记通过兼容迁移显示为页面树。
- 应用已部署到公网服务器，并通过 `http://39.105.11.126/` 对外访问。
- 远程服务由 systemd 管理，服务名为 `yunque.service`，当前状态为 `enabled` 和 `active`。

最近一次远程验证：

```text
公网首页 GET: 200
公网健康检查: {"status":"ok"}
远程监听: 0.0.0.0:80
yunque.service: enabled / active
bcrypt: 4.0.1
FastAPI: 0.115.6
Uvicorn: 0.32.1
SQLModel: 0.0.22
```

## 2. 项目定位

云雀知识库是一个轻量团队知识库系统，当前定位是：

- 本地优先，也可以小规模公网部署。
- 使用 SQLite，适合单机部署。
- 使用本地文件系统保存上传图片和附件。
- 不做实时协作，不做复杂权限，不做 Notion 式块数据库。
- 强调文档页面树、手动保存、简单可控的数据结构。

当前版本对标的产品体验：

- Outline：知识库/Collection + 文档树
- Wiki.js：导航树 + 文档页面

参考设计文档：

- `docs/superpowers/specs/2026-07-05-yunque-outline-style-redesign.md`
- `docs/superpowers/plans/2026-07-05-yunque-outline-style-redesign.md`

## 3. 技术栈

后端：

- Python 3.10
- FastAPI 0.115.6
- Uvicorn 0.32.1
- SQLModel 0.0.22
- SQLite
- passlib 1.7.4
- bcrypt 4.0.1

前端：

- React 18
- TypeScript
- Vite
- Tiptap 2
- lucide-react
- Plain CSS

部署：

- Ubuntu 22.04.5 LTS
- systemd
- Uvicorn 直接监听 80 端口
- 前端 `frontend/dist` 由 FastAPI 静态托管

## 4. 重要目录

仓库目录：

```text
backend/
  app/
    routers/
      auth.py
      users.py
      knowledge_bases.py
      groups.py
      notes.py
      pages.py
      uploads.py
    services/
      bootstrap.py
      content.py
      pages.py
    config.py
    database.py
    main.py
    models.py
    schemas.py
    security.py
  data/
    app.db
    uploads/images/
  tests/
  requirements.txt
  run.py

frontend/
  src/
    api/
    components/
    editor/
    hooks/
    pages/
    styles/
    utils/
  tests/
  dist/
  package.json

docs/
  PROJECT.md
  HANDOFF.md
  superpowers/

scripts/
  start-dev.ps1
  start-prod.ps1
```

远程部署目录：

```text
/opt/yunque/
  backend/
    app/
    data/
      app.db
      uploads/images/
    .env
    requirements.txt
  frontend/
    dist/
  .venv/
```

## 5. 核心数据文件

本地：

- SQLite 数据库：`backend/data/app.db`
- 上传图片：`backend/data/uploads/images/`
- 上传附件：`backend/data/uploads/files/`
- 后端密钥：`backend/.env`

远程：

- SQLite 数据库：`/opt/yunque/backend/data/app.db`
- 上传图片：`/opt/yunque/backend/data/uploads/images/`
- 上传附件：`/opt/yunque/backend/data/uploads/files/`
- 后端密钥：`/opt/yunque/backend/.env`
- Python 虚拟环境：`/opt/yunque/.venv/`

必须注意：

- `app.db` 和 `uploads/images/` 要一起备份，否则笔记里的图片链接会丢资源。
- `.env` 要一起备份，否则 `YUNQUE_SECRET_KEY` 改变后，旧登录 token 会失效。
- 不要把 `.env` 内容写入文档或提交仓库。

## 6. 当前远程部署信息

公网访问：

```text
http://39.105.11.126/
```

健康检查：

```text
http://39.105.11.126/api/health
```

SSH：

```text
Host: 39.105.11.126
Port: 22
User: root
```

凭据说明：

- SSH 密码不记录在本文档。
- 如需登录服务器，请从安全渠道获取。
- 建议后续改成 SSH key 登录，并禁用 root 密码登录。

服务器环境：

```text
OS: Ubuntu 22.04.5 LTS
Kernel: 5.15.x
Python: 3.10.12
Service manager: systemd
```

服务：

```text
Service name: yunque.service
Service file: /etc/systemd/system/yunque.service
Listen: 0.0.0.0:80
WorkingDirectory: /opt/yunque/backend
ExecStart: /opt/yunque/.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 80
```

常用运维命令：

```bash
systemctl status yunque.service
systemctl restart yunque.service
systemctl stop yunque.service
systemctl start yunque.service
systemctl is-active yunque.service
systemctl is-enabled yunque.service
journalctl -u yunque.service --no-pager -n 100
ss -lntp | grep ':80 '
curl -s http://127.0.0.1/api/health
```

服务文件内容参考：

```ini
[Unit]
Description=Yunque Knowledge Base
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/yunque/backend
ExecStart=/opt/yunque/.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 80
Restart=always
RestartSec=3
Environment=PYTHONUNBUFFERED=1

[Install]
WantedBy=multi-user.target
```

## 7. 远程部署历史和现状

已完成的远程动作：

1. 安装 `python3.10-venv`。
2. 上传本地部署包到远程。
3. 解压到 `/opt/yunque`。
4. 创建 `/opt/yunque/.venv`。
5. 安装 `backend/requirements.txt`。
6. 创建 systemd 服务 `yunque.service`。
7. 设置开机自启。
8. 启动服务并验证公网可访问。
9. 修复远程登录 500：将 `bcrypt` 固定并降级为 `4.0.1`。

当前远程依赖关键版本：

```text
fastapi==0.115.6
uvicorn[standard]==0.32.1
sqlmodel==0.0.22
passlib[bcrypt]==1.7.4
bcrypt==4.0.1
```

`bcrypt==4.0.1` 是重要约束：

- 项目使用 `passlib==1.7.4`。
- `bcrypt 5.x` 会导致密码校验异常，表现为 `/api/auth/login` 返回 500。
- 因此 `backend/requirements.txt` 中显式添加了 `bcrypt==4.0.1`。
- 已增加测试：`backend/tests/test_dependency_pins.py`。

## 8. 本地开发启动

安装后端依赖：

```powershell
cd backend
python -m pip install -r requirements.txt
```

安装前端依赖：

```powershell
cd frontend
npm install
```

如果使用仓库内便携 Node：

```powershell
.\.tools\node-v24.18.0-win-x64\node.exe
.\.tools\node-v24.18.0-win-x64\npm.cmd
```

开发启动：

```powershell
.\scripts\start-dev.ps1
```

本地生产式启动：

```powershell
.\scripts\start-prod.ps1
```

后端默认监听：

```text
http://localhost:8000
```

前端开发服务通常监听：

```text
http://localhost:5173
```

## 9. 构建和测试

后端测试：

```powershell
cd backend
python -m pytest -v
```

最近一次本地后端测试结果：

```text
33 passed
```

前端测试：

```powershell
cd frontend
& '..\.tools\node-v24.18.0-win-x64\node.exe' --test tests\*.test.ts
```

最近一次本地前端测试结果：

```text
11 passed
```

前端生产构建：

```powershell
cd frontend
$nodeDir = Resolve-Path '..\.tools\node-v24.18.0-win-x64'
$env:PATH = "$nodeDir;$env:PATH"
& "$nodeDir\npm.cmd" run build
```

构建说明：

- 构建产物输出到 `frontend/dist/`。
- Vite 目前会提示 chunk 大于 500 kB，这是警告，不阻塞运行。

## 10. 主要后端模块

### `backend/app/main.py`

职责：

- 创建 FastAPI app。
- 启动时初始化数据库。
- 启动时创建默认管理员。
- 注册所有路由。
- 托管 `frontend/dist`。
- 保留 `/api/*` 路由、`/uploads/images/*` 图片访问和 `/uploads/files/*` 附件访问。

注意：

- 目前使用 `@app.on_event("startup")`，FastAPI 会提示 deprecation warning，但不影响运行。
- 后续可迁移到 lifespan。

### `backend/app/database.py`

职责：

- 创建 SQLModel engine。
- 初始化表结构。
- 轻量迁移 `note` 表页面树字段。

新增页面树字段迁移：

- `parent_note_id`
- `sort_order`
- `is_pinned`
- `icon`
- `cover_url`
- `archived_at`
- `source_group_id`

### `backend/app/models.py`

核心模型：

- `User`
- `KnowledgeBase`
- `Group`
- `Note`
- `ImageAsset`

`Note` 目前同时承载旧笔记和新版页面树节点。

### `backend/app/routers/pages.py`

新版工作台主接口：

```text
GET    /api/pages/tree
GET    /api/pages/recent
GET    /api/pages/search
POST   /api/pages
GET    /api/pages/{page_id}
PATCH  /api/pages/{page_id}
PATCH  /api/pages/{page_id}/title
POST   /api/pages/{page_id}/move
POST   /api/pages/{page_id}/archive
```

关键规则：

- 页面保存必须带 `version`。
- 版本不一致返回 409。
- 移动页面禁止移动到自己或自己的子孙页面。
- 归档页面会递归归档子页面。
- 页面树不返回 `deleted_at` 或 `archived_at` 非空的页面。

### `backend/app/services/pages.py`

职责：

- 页面树构建。
- 旧 group 到目录页的兼容迁移。
- 兼容分组 `未分组` 的创建。
- 判断页面是否为子孙页面。
- 收集子页面用于归档。

重要约定：

- `COMPAT_GROUP_NAME = "未分组"`。
- 该兼容分组不展示为页面目录。
- 旧分组会迁移为一级页面目录。

### `backend/app/services/content.py`

职责：

- 从 Tiptap JSON 中提取纯文本，写入 `content_text`。
- 搜索依赖 `content_text`。

### `backend/app/security.py`

职责：

- 密码 hash 和验证。
- JWT token 创建。

注意：

- 密码验证依赖 `passlib` + `bcrypt`。
- `bcrypt==4.0.1` 不能随意升级。

## 11. 主要前端模块

### `frontend/src/pages/WorkspacePage.tsx`

新版工作台编排层：

- 组合页面树侧栏。
- 组合正文编辑区。
- 组合右侧目录。
- 组合命令面板。
- 处理当前选中页面。
- 绑定 `Ctrl+S` 和 `Ctrl+K`。

### `frontend/src/hooks/usePageTree.ts`

职责：

- 加载知识库列表。
- 加载页面树。
- 加载最近编辑。
- 创建知识库。
- 创建页面。
- 移动页面。
- 归档页面。

### `frontend/src/hooks/useCurrentPageDraft.ts`

职责：

- 加载当前页面。
- 维护标题草稿和正文草稿。
- 判断是否有未保存修改。
- 手动保存。
- 处理保存冲突。
- 防止保存请求返回时覆盖用户新输入。

### `frontend/src/editor/RichTextEditor.tsx`

Tiptap 富文本编辑器。

最近修复过一个关键问题：

- 旧实现会在每次父组件传入 `content` 时无条件 `setContent`。
- 用户输入后父组件更新草稿，又触发编辑器重设内容，导致编辑区失焦，表现为“记录内容的地方根本编辑不了”。
- 现在改为只有当前编辑器内容和传入内容确实不一致时才同步。

相关文件：

- `frontend/src/editor/editorSync.ts`
- `frontend/tests/editorSync.test.ts`

### `frontend/src/components/PageTreeSidebar.tsx`

左侧栏：

- 知识库切换。
- 新建页面。
- 页面树。
- 最近编辑。

### `frontend/src/components/PageTreeItem.tsx`

页面树节点：

- 展开/收起。
- 选中页面。
- 新建子页面。
- 归档页面。

### `frontend/src/components/PageHeaderActions.tsx`

页面头部操作：

- 保存。
- 重新加载。
- 移动。
- 归档。
- 保存状态展示。

### `frontend/src/components/CommandPalette.tsx`

命令面板：

- `Ctrl+K` 打开。
- 搜索页面。
- 选择页面。
- 无结果时创建页面。

### `frontend/src/utils/pageTree.ts`

页面树工具：

- `buildPageTree`
- `flattenPageTree`
- `findPagePath`
- `isDescendantPage`

### `frontend/src/utils/noteDraft.ts`

草稿比较工具：

- 判断标题和正文是否变化。
- 判断保存中继续编辑时，响应是否还能安全写回。

## 12. 业务语义

### 知识库

知识库是顶层空间，类似 Outline 的 collection。

### 页面

页面复用后端 `notes` 表。

根页面：

- `parent_note_id = null`

子页面：

- `parent_note_id = 父页面 id`

### 旧分组

旧 `groups` 不再作为新版工作台主概念展示。

迁移时：

- 每个旧 group 生成一个一级目录页。
- group 下旧 note 挂到该目录页下面。
- 用 `source_group_id` 防止重复迁移。

### 手动保存

不会自动保存。

触发保存：

- 点击保存按钮。
- 按 `Ctrl+S`。

保存成功：

- 后端更新 `content_json`。
- 后端提取并更新 `content_text`。
- 后端 `version += 1`。
- 前端更新保存快照。

### 归档

归档是软删除，不是物理删除。

影响：

- 页面树隐藏。
- 搜索隐藏。
- 最近编辑隐藏。
- 子页面递归隐藏。

数据仍在：

- `notes.archived_at` 有值。

当前入口：

- 左侧“归档箱”支持恢复归档知识库和归档页面。

## 13. API 快速参考

认证：

```text
POST /api/auth/login
GET  /api/auth/me
POST /api/auth/logout
```

用户：

```text
GET   /api/users
POST  /api/users
PATCH /api/users/{user_id}
POST  /api/users/{user_id}/reset-password
```

知识库：

```text
GET    /api/knowledge-bases
GET    /api/knowledge-bases/archived
POST   /api/knowledge-bases
GET    /api/knowledge-bases/{id}
PATCH  /api/knowledge-bases/{id}
POST   /api/knowledge-bases/{id}/archive
POST   /api/knowledge-bases/{id}/restore
DELETE /api/knowledge-bases/{id}
```

旧分组：

```text
GET    /api/groups?knowledge_base_id={id}
POST   /api/groups
PATCH  /api/groups/{id}
DELETE /api/groups/{id}
```

旧笔记：

```text
GET    /api/notes
POST   /api/notes
GET    /api/notes/{id}
PATCH  /api/notes/{id}
PATCH  /api/notes/{id}/title
POST   /api/notes/{id}/move
DELETE /api/notes/{id}
```

新版页面：

```text
GET    /api/pages/tree?knowledge_base_id={id}
GET    /api/pages/recent?knowledge_base_id={id}
GET    /api/pages/search?knowledge_base_id={id}&keyword={keyword}
GET    /api/pages/archived?knowledge_base_id={id}
POST   /api/pages
GET    /api/pages/{page_id}
PATCH  /api/pages/{page_id}
PATCH  /api/pages/{page_id}/title
POST   /api/pages/{page_id}/move
POST   /api/pages/{page_id}/archive
POST   /api/pages/{page_id}/restore
```

上传：

```text
POST /api/uploads/images
GET  /uploads/images/{filename}
POST /api/uploads/files
GET  /uploads/files/{filename}
```

目标规划：

```text
GET    /api/goals
POST   /api/goals
PATCH  /api/goals/{goal_id}
DELETE /api/goals/{goal_id}
```

运动打卡：

```text
GET    /api/sports-checkins
POST   /api/sports-checkins
PATCH  /api/sports-checkins/{checkin_id}
DELETE /api/sports-checkins/{checkin_id}
```

聚会邀请：

```text
GET    /api/party-invitations
POST   /api/party-invitations
PATCH  /api/party-invitations/{invitation_id}
DELETE /api/party-invitations/{invitation_id}
```

## 14. 远程更新流程

推荐流程：

1. 本地跑测试。
2. 本地构建前端。
3. 远程备份 `/opt/yunque`。
4. 上传新包。
5. 解压覆盖应用代码。
6. 更新依赖。
7. 重启 systemd 服务。
8. 验证公网访问和登录。

### 14.1 本地测试

```powershell
cd backend
python -m pytest -v
```

```powershell
cd frontend
& '..\.tools\node-v24.18.0-win-x64\node.exe' --test tests\*.test.ts
```

### 14.2 本地构建前端

```powershell
cd frontend
$nodeDir = Resolve-Path '..\.tools\node-v24.18.0-win-x64'
$env:PATH = "$nodeDir;$env:PATH"
& "$nodeDir\npm.cmd" run build
```

### 14.3 打包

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

### 14.4 远程备份

```bash
tar -czf /opt/yunque-backup-$(date +%Y%m%d%H%M%S).tar.gz -C /opt yunque
```

### 14.5 远程更新

上传包到：

```text
/tmp/yunque-deploy.tar.gz
```

更新：

```bash
rm -rf /opt/yunque-new
mkdir -p /opt/yunque-new
tar -xzf /tmp/yunque-deploy.tar.gz -C /opt/yunque-new

# 保留现有远程数据和密钥
cp -a /opt/yunque/backend/data /opt/yunque-new/backend/data
cp -a /opt/yunque/backend/.env /opt/yunque-new/backend/.env

mv /opt/yunque /opt/yunque-old-$(date +%Y%m%d%H%M%S)
mv /opt/yunque-new /opt/yunque

/opt/yunque/.venv/bin/pip install -r /opt/yunque/backend/requirements.txt
systemctl restart yunque.service
```

如果虚拟环境不存在：

```bash
python3 -m venv /opt/yunque/.venv
/opt/yunque/.venv/bin/pip install -r /opt/yunque/backend/requirements.txt
systemctl restart yunque.service
```

### 14.6 更新后验证

```bash
systemctl is-active yunque.service
systemctl is-enabled yunque.service
ss -lntp | grep ':80 '
curl -s http://127.0.0.1/api/health
```

公网验证：

```text
http://39.105.11.126/
http://39.105.11.126/api/health
```

还需要浏览器验证：

- 能打开登录页或工作台。
- 管理员能登录。
- 能打开页面树。
- 能编辑正文。
- 点击保存后刷新仍能看到内容。

## 15. 回滚流程

如果更新后服务异常：

1. 查看日志：

```bash
journalctl -u yunque.service --no-pager -n 100
```

2. 停止服务：

```bash
systemctl stop yunque.service
```

3. 找到最近备份：

```bash
ls -lh /opt/yunque-backup-*.tar.gz
```

4. 回滚：

```bash
mv /opt/yunque /opt/yunque-bad-$(date +%Y%m%d%H%M%S)
mkdir -p /opt/restore-yunque
tar -xzf /opt/yunque-backup-YYYYMMDDHHMMSS.tar.gz -C /opt
systemctl start yunque.service
```

5. 验证：

```bash
systemctl status yunque.service
curl -s http://127.0.0.1/api/health
```

## 16. 备份策略

最低备份：

```bash
tar -czf /opt/yunque-data-backup-$(date +%Y%m%d%H%M%S).tar.gz \
  -C /opt/yunque/backend data .env
```

完整备份：

```bash
tar -czf /opt/yunque-full-backup-$(date +%Y%m%d%H%M%S).tar.gz \
  -C /opt yunque
```

建议频率：

- 开发/测试期：每次部署前备份。
- 小规模使用期：每天一次数据备份。
- 正式使用期：至少每天一次异地备份。

备份必须包含：

- `app.db`
- `uploads/images/`
- `.env`

## 17. 故障排查手册

### 17.1 公网打不开

检查服务：

```bash
systemctl status yunque.service
ss -lntp | grep ':80 '
curl -s http://127.0.0.1/api/health
```

如果本机健康检查正常但公网不通：

- 检查云厂商安全组是否开放 80。
- 检查服务器防火墙。
- 检查是否有其他服务占用 80。

当前服务器本机防火墙状态曾检查为：

```text
ufw inactive
firewalld not active / not configured
```

### 17.2 登录 500

优先检查 bcrypt 版本：

```bash
/opt/yunque/.venv/bin/python - <<'PY'
import bcrypt
print(bcrypt.__version__)
PY
```

正确版本：

```text
4.0.1
```

如果是 5.x：

```bash
/opt/yunque/.venv/bin/pip install bcrypt==4.0.1
systemctl restart yunque.service
```

### 17.3 页面能打开但静态资源 404

检查：

```bash
ls -lh /opt/yunque/frontend/dist
```

确认存在：

- `index.html`
- `assets/*.js`
- `assets/*.css`

如果没有，重新本地构建并部署 `frontend/dist`。

### 17.4 编辑器不能输入或输入后丢焦点

重点检查：

- `frontend/src/editor/RichTextEditor.tsx`
- `frontend/src/editor/editorSync.ts`
- `frontend/tests/editorSync.test.ts`

已有修复逻辑：

- 只有当编辑器当前 JSON 和传入 `content` 不一致时才调用 `setContent`。
- 不要恢复为“每次 prop 改变都无条件 setContent”的写法。

验证方式：

- 打开一篇页面。
- 连续输入多个词。
- 确认焦点不丢。
- 保存。
- 刷新。
- 正文仍显示。

### 17.5 页面树没有旧笔记

页面树接口会触发兼容迁移：

```text
GET /api/pages/tree?knowledge_base_id={id}
```

检查：

- `backend/app/services/pages.py`
- `ensure_page_migration`
- `source_group_id`
- `parent_note_id`

可能原因：

- 旧 group 已 `deleted_at`。
- note 已 `deleted_at`。
- 页面已 `archived_at`。
- 迁移已经生成目录页，但前端选中了其他知识库。

### 17.6 图片不显示

检查：

```bash
ls -lh /opt/yunque/backend/data/uploads/images/
```

检查 URL：

```text
/uploads/images/{filename}
```

FastAPI mount：

```python
app.mount("/uploads/images", StaticFiles(directory=settings.upload_dir), name="uploads")
```

## 18. 已知风险

### 18.1 HTTP 明文

当前公网地址是 HTTP：

```text
http://39.105.11.126/
```

风险：

- 登录凭据明文传输。
- token 明文传输。

建议：

- 绑定域名。
- 配置 HTTPS。
- 推荐使用 Nginx 或 Caddy 反代 Uvicorn。

### 18.2 root 密码登录

当前 SSH 使用 root 用户。

建议：

- 创建普通运维用户。
- 配置 SSH key。
- 禁用 root 密码登录。
- 修改服务器密码。

### 18.3 SQLite 单机

SQLite 简单可靠，但不适合高并发多人写入。

建议：

- 小规模使用可以继续 SQLite。
- 后续多人高频使用时考虑 PostgreSQL。

### 18.4 无页面恢复入口

归档是软删除，但当前前端没有恢复入口。

建议：

- 增加“归档箱”。
- 增加恢复接口。
- 增加物理删除前二次确认。

### 18.5 移动页面交互较粗糙

当前移动页面使用 prompt 输入目标父页面 ID。

建议：

- 做成树形选择弹窗。
- 后续可支持拖拽排序。

### 18.6 权限模型简单

当前有 admin/member，但知识库级权限较简单。

建议：

- 如要多人公网使用，需要增加知识库级 ACL。
- 增加操作审计。

## 19. 后续开发建议

优先级高：

1. 配置 HTTPS。
2. 修改默认管理员密码。
3. 增加远程自动备份。
4. 增加归档箱和恢复功能。
5. 将移动页面改为树形选择器。
6. 增加更完整的浏览器端 E2E 测试。

优先级中：

1. 页面拖拽排序。
2. 页面图标。
3. 最近访问。
4. 页面搜索结果显示路径。
5. 页面冲突解决 UI。
6. 用户管理页面中文乱码/旧文案全面检查。

优先级低：

1. 页面封面。
2. 页面历史版本。
3. 评论。
4. 公开分享。
5. 多人实时协作。

## 20. 当前测试覆盖

后端：

- 登录和默认管理员。
- 用户管理。
- 知识库、分组、笔记旧接口。
- 页面树字段迁移。
- 页面树接口。
- 新建根页面和子页面。
- 禁止移动到子孙页面。
- 归档隐藏页面和子页面。
- 知识库归档和恢复。
- 页面归档箱恢复。
- 目标规划 CRUD。
- 运动打卡 CRUD。
- 聚会邀请 CRUD。
- 静态前端托管。
- 图片上传。
- 附件上传。
- 依赖 pin：`bcrypt==4.0.1`。

前端：

- 日期解析。
- 草稿变更判断。
- 保存中继续编辑保护。
- 页面树构建。
- 面包屑路径。
- 子孙页面判断。
- 目标规划状态筛选。
- 运动打卡项目筛选。
- 聚会邀请状态筛选。
- 编辑器内容同步策略。

手动/浏览器验证过：

- 登录。
- 页面树渲染。
- 新建根页面。
- 新建子页面。
- 连续编辑正文不丢焦点。
- 手动保存。
- 刷新后内容回显。
- `Ctrl+K` 搜索。
- 移动页面。
- 归档页面。

## 21. 最近关键修复记录

### 21.1 保存/编辑器问题

用户反馈：

```text
记录内容的地方根本编辑不了，需要可编辑可保存，打开笔记后能看到之前编辑的内容。
```

根因：

- `RichTextEditor` 将 `content` 放进 `useEditor` 依赖。
- 同时 effect 在 `content` 变化时无条件 `editor.commands.setContent`。
- 用户输入后父组件更新草稿，导致编辑器被重置，焦点丢失。

修复：

- 新增 `frontend/src/editor/editorSync.ts`。
- 增加 `shouldSyncEditorContent`。
- 只有当编辑器当前 JSON 和传入 JSON 不一致时才同步。
- `useEditor` 依赖移除 `normalizedContent`。

验证：

- 前端测试新增 `editorSync.test.ts`。
- 浏览器验证连续输入、保存、刷新回显。

### 21.2 远程登录 500

现象：

- 公网页面可访问。
- `/api/health` 正常。
- `/api/auth/login` 返回 500。

根因：

- 远程 pip 安装了 `bcrypt 5.0.0`。
- `passlib 1.7.4` 与 `bcrypt 5.x` 不兼容。

修复：

- `backend/requirements.txt` 添加 `bcrypt==4.0.1`。
- 远程执行 `/opt/yunque/.venv/bin/pip install bcrypt==4.0.1`。
- 重启 `yunque.service`。
- 增加 `backend/tests/test_dependency_pins.py`。

验证：

- 公网登录接口返回 bearer token。

## 22. 交接接手清单

接手后建议按顺序确认：

1. 打开 `http://39.105.11.126/`。
2. 登录管理员账号。
3. 打开已有知识库。
4. 打开页面树中的旧笔记，确认正文回显。
5. 新建测试页面，输入正文，保存，刷新确认内容存在。
6. SSH 登录服务器。
7. 执行 `systemctl status yunque.service`。
8. 执行 `journalctl -u yunque.service --no-pager -n 50`。
9. 执行一次远程备份。
10. 确认 `backend/.env` 和 `backend/data/` 已纳入备份策略。

## 23. 不要做的事

- 不要把 SSH 密码写入仓库。
- 不要把 `.env` 内容写入仓库。
- 不要删除 `/opt/yunque/backend/data/`。
- 不要删除 `/opt/yunque/backend/.env`。
- 不要把 `bcrypt` 升级到 5.x。
- 不要在未备份的情况下覆盖 `/opt/yunque`。
- 不要恢复编辑器无条件 `setContent` 的写法。
- 不要把归档当成物理删除。

## 24. 最短恢复路径

如果服务挂了，最快恢复顺序：

```bash
systemctl status yunque.service
journalctl -u yunque.service --no-pager -n 100
systemctl restart yunque.service
curl -s http://127.0.0.1/api/health
```

如果重启无效，并且刚部署过：

```bash
systemctl stop yunque.service
mv /opt/yunque /opt/yunque-bad-$(date +%Y%m%d%H%M%S)
tar -xzf /opt/yunque-backup-YYYYMMDDHHMMSS.tar.gz -C /opt
systemctl start yunque.service
curl -s http://127.0.0.1/api/health
```

如果登录 500：

```bash
/opt/yunque/.venv/bin/pip install bcrypt==4.0.1
systemctl restart yunque.service
```

## 25. 文档索引

- 总览文档：`docs/PROJECT.md`
- 交接文档：`docs/HANDOFF.md`
- 重构设计：`docs/superpowers/specs/2026-07-05-yunque-outline-style-redesign.md`
- 实施计划：`docs/superpowers/plans/2026-07-05-yunque-outline-style-redesign.md`
- README：`README.md`

## 26. 最后状态

截至 2026-07-05：

- 本地后端测试通过：33 passed。
- 本地前端测试通过：11 passed。
- 前端生产构建通过。
- 远程服务 active。
- 远程服务 enabled。
- 公网首页可访问。
- 公网健康检查正常。
- 公网登录接口已验证正常。
