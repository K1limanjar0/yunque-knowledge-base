# 云雀知识库设计方案

日期：2026-07-05

## 目标

开发一款类似语雀基础体验的网页端知识库应用，后端部署在用户自己的电脑上，支持局域网多人共同使用。第一版强调可用、轻量、易启动，不追求完整复刻语雀的企业级权限、实时协同和复杂空间管理。

## 已确认范围

第一版采用以下产品边界：

- 多人共同使用
- 支持账号密码登录
- 支持管理员和普通成员两级角色
- 支持知识库、分组、笔记管理
- 支持所见即所得富文本编辑器
- 支持图片上传和粘贴到笔记
- 后端部署在本机
- 使用 SQLite 本地数据库
- 通过一个启动脚本运行正式版本

第一版暂不做：

- 用户自行注册、邮箱找回密码
- 复杂知识库成员权限
- 分组或文档级 ACL
- 文档历史版本
- 多人实时协同光标
- 评论、审批、公开分享链接
- 云端对象存储
- Docker 部署

## 技术路线

推荐方案为 React + FastAPI + SQLite。

前端使用 React、Vite、TypeScript 构建类似语雀的工作台界面。后端使用 FastAPI 提供认证、用户管理、知识库、分组、笔记和上传接口。数据库使用 SQLite，图片和附件存储在本机目录。

该方案的优势是结构清晰、部署轻、开发速度快，适合本机部署和局域网小团队使用。后续如果使用规模增长，可以将 SQLite 迁移到 PostgreSQL 或 MySQL。

## 应用架构

项目采用前后端分离、同仓库管理：

```text
云雀知识库/
  backend/
    app/
      main.py
      config.py
      database.py
      models/
      schemas/
      routers/
      services/
      security/
    data/
      app.db
      uploads/
    requirements.txt
    run.py

  frontend/
    src/
      api/
      components/
      pages/
      routes/
      store/
      editor/
      styles/
    package.json
    vite.config.ts

  scripts/
    start-dev.ps1
    start-prod.ps1

  docs/
    superpowers/
      specs/
```

开发阶段前后端分别启动。正式使用阶段前端构建为静态文件，由 FastAPI 提供前端页面和 API，用户通过 `http://本机局域网IP:8000` 访问。

## 页面结构

### 登录页

登录页包含用户名、密码和登录按钮。首次启动时系统自动创建默认管理员账号，并在 README 或启动日志中提示默认账号信息。

默认管理员：

- 用户名：`admin`
- 初始密码：`admin123`

管理员首次登录后应修改密码。

### 主工作台

登录后进入主工作台，采用四块布局：

- 顶部栏：显示应用名、全局搜索入口、当前用户、保存状态、退出按钮；管理员可进入用户管理。
- 左侧知识库栏：显示知识库列表，支持创建、重命名、删除知识库。
- 中间目录栏：显示当前知识库下的分组和笔记，支持新建分组、新建笔记、重命名、删除、移动笔记和标题搜索。
- 右侧编辑区：包含笔记标题、富文本工具栏、编辑器正文和自动保存状态。

第一版不做拖拽排序。分组排序可以使用 `sort_order` 字段，界面上先提供上移、下移或按创建时间排序。

### 用户管理页

管理员可进入用户管理页，功能包括：

- 查看用户列表
- 创建用户
- 修改昵称
- 设置角色
- 启用或禁用用户
- 重置密码

普通成员无法访问用户管理页。

## 数据模型

### users

用户表：

- `id`
- `username`
- `display_name`
- `password_hash`
- `role`：`admin` 或 `member`
- `is_active`
- `created_at`
- `updated_at`

### knowledge_bases

知识库表：

- `id`
- `name`
- `description`
- `created_by`
- `created_at`
- `updated_at`

### groups

分组表：

- `id`
- `knowledge_base_id`
- `name`
- `sort_order`
- `created_by`
- `created_at`
- `updated_at`

### notes

笔记表：

- `id`
- `knowledge_base_id`
- `group_id`
- `title`
- `content_json`
- `content_text`
- `version`
- `created_by`
- `updated_by`
- `created_at`
- `updated_at`
- `deleted_at`

`content_json` 保存富文本结构化文档，`content_text` 保存纯文本摘要，用于搜索和列表展示。`version` 用于自动保存时的并发冲突检测。

### attachments

附件表：

- `id`
- `note_id`
- `filename`
- `stored_path`
- `mime_type`
- `size`
- `uploaded_by`
- `created_at`

图片文件存储在 `backend/data/uploads/images/`，数据库只保存元信息和访问路径。

## 权限规则

### 管理员

管理员可以：

- 登录系统
- 创建、禁用、启用用户
- 重置用户密码
- 设置用户角色
- 查看、创建、编辑、删除所有知识库
- 查看、创建、编辑、删除所有分组
- 查看、创建、编辑、删除所有笔记
- 上传图片

### 普通成员

普通成员可以：

- 登录系统
- 查看所有知识库、分组、笔记
- 创建知识库、分组、笔记
- 编辑所有笔记
- 上传图片

普通成员不可以：

- 管理用户
- 禁用其他用户
- 重置其他用户密码
- 修改角色

第一版按团队内部共同知识库处理，不做成员之间的内容隔离。

## 删除策略

笔记使用软删除，通过 `deleted_at` 标记。知识库和分组删除时需要二次确认。删除知识库会软删除其下笔记。

图片文件第一版不自动物理删除，避免误删后无法恢复。后续如增加回收站和清理任务，再处理无引用附件的物理清理。

## 后端接口

### 认证

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`

### 用户管理

- `GET /api/users`
- `POST /api/users`
- `PATCH /api/users/{id}`
- `POST /api/users/{id}/reset-password`

用户管理接口仅管理员可用。

### 知识库

- `GET /api/knowledge-bases`
- `POST /api/knowledge-bases`
- `PATCH /api/knowledge-bases/{id}`
- `DELETE /api/knowledge-bases/{id}`

### 分组

- `GET /api/knowledge-bases/{id}/groups`
- `POST /api/groups`
- `PATCH /api/groups/{id}`
- `DELETE /api/groups/{id}`

### 笔记

- `GET /api/notes?knowledge_base_id=&group_id=&keyword=`
- `POST /api/notes`
- `GET /api/notes/{id}`
- `PATCH /api/notes/{id}`
- `DELETE /api/notes/{id}`
- `POST /api/notes/{id}/move`

### 附件

- `POST /api/uploads/images`
- `GET /uploads/{filename}`

上传接口需要登录。图片访问路径不暴露真实磁盘路径。

## 富文本编辑器

前端使用 Tiptap 作为富文本编辑器。它基于 ProseMirror，适合实现结构化富文本编辑体验。

第一版支持以下文档组件：

- 标题 H1、H2、H3
- 段落
- 加粗
- 斜体
- 删除线
- 有序列表
- 无序列表
- 任务列表
- 引用块
- 代码块
- 表格
- 分割线
- 链接
- 图片

编辑器内容保存为 Tiptap JSON。保存笔记时，前端同时提取纯文本写入 `content_text`，用于标题搜索之外的后续全文搜索扩展。

## 图片上传

图片上传到 `backend/data/uploads/images/`。后端使用 UUID 生成文件名，避免文件重名和中文路径问题。

支持两种插入方式：

- 点击工具栏上传图片
- 从剪贴板粘贴图片

上传限制：

- 允许类型：`png`、`jpg`、`jpeg`、`gif`、`webp`
- 单张图片默认限制：10MB
- 文件访问通过后端静态路由提供

富文本中的图片节点保存图片 URL，而不是磁盘路径。

## 自动保存与冲突处理

前端编辑内容后延迟 1 秒自动保存，减少请求频率。保存时携带当前笔记 `version`。

保存流程：

1. 前端打开笔记，获得版本号。
2. 用户编辑内容。
3. 前端自动保存时提交内容和版本号。
4. 后端比较版本号。
5. 如果版本一致，保存内容并返回新版本号。
6. 如果版本不一致，返回 `409 Conflict`。

冲突时前端提示“文档已被其他人更新，请刷新后继续编辑”。第一版不尝试自动合并内容，避免错误合并导致数据丢失。

## 启动与部署

开发阶段：

```powershell
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

```powershell
cd frontend
npm run dev -- --host 0.0.0.0
```

正式使用阶段：

1. 构建前端静态文件。
2. FastAPI 加载静态文件并提供 API。
3. 运行 `scripts/start-prod.ps1` 启动应用。
4. 局域网用户访问 `http://本机局域网IP:8000`。

后端首次启动时：

- 创建 SQLite 数据库
- 创建必要数据表
- 创建默认管理员账号
- 创建上传目录

## 开发阶段

### 第一阶段：基础骨架

- 建立 FastAPI 项目
- 建立 React + Vite + TypeScript 项目
- 初始化 SQLite
- 实现登录、鉴权、默认管理员
- 搭建主工作台布局

### 第二阶段：知识库核心

- 实现知识库 CRUD
- 实现分组 CRUD
- 实现笔记 CRUD
- 实现三栏工作台数据联动
- 实现标题搜索和笔记移动

### 第三阶段：富文本编辑

- 接入 Tiptap
- 实现基础富文本组件
- 实现内容保存和读取
- 实现自动保存
- 实现版本冲突提示

### 第四阶段：图片与附件

- 实现图片上传接口
- 支持编辑器插入图片
- 支持粘贴图片
- 限制图片类型和大小
- 保存附件元信息

### 第五阶段：用户管理和收尾

- 实现管理员用户管理页面
- 支持禁用用户
- 支持重置密码
- 支持角色设置
- 完善错误提示、空状态、启动脚本和 README

## 验收标准

第一版完成时应满足：

- 管理员可以登录并创建成员账号
- 成员可以登录
- 禁用用户后无法继续登录
- 管理员可以重置用户密码
- 用户可以创建知识库、分组、笔记
- 用户可以编辑富文本笔记
- 富文本内容刷新后不丢失
- 用户可以上传或粘贴图片，图片刷新后正常显示
- 自动保存可用
- 两人同时编辑同一笔记时，后保存者收到冲突提示，不会静默覆盖
- 局域网其他设备可以访问应用
- 正式版本可以通过一个 PowerShell 脚本启动

## 后续可扩展方向

第一版稳定后可考虑：

- 文档历史版本
- 回收站
- 全文搜索
- 拖拽排序
- 知识库级成员权限
- 文档公开分享链接
- 评论
- Docker 部署
- PostgreSQL 或 MySQL 迁移
