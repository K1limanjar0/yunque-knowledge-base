# 云雀归档、编辑器与目标规划设计

日期：2026-07-06

## 背景

云雀知识库当前已经具备页面树、页面归档、富文本编辑、图片上传和用户管理能力。现有缺口是：

- 页面之上的知识库层级不能归档。
- 页面归档后没有前端恢复入口。
- 编辑器还缺少语雀常见的标题设置、折叠块、通用附件上传。
- 顶部导航缺少“目标规划”工作区，成员不能记录目标、日程并维护状态。

本轮目标是交付一版可上线 MVP，保持本地优先、SQLite 单机、手动保存和非实时协作的既有定位。

## 范围

本轮包含：

1. 知识库归档和恢复。
2. 页面归档箱和恢复。
3. 编辑器标题按钮、折叠块和附件上传。
4. 顶部新增“目标规划” tab。
5. 目标规划支持新增、编辑、删除、列表查看和状态维护。
6. 后端、前端测试和生产构建。
7. 远程部署前备份，部署后健康检查。

本轮不包含：

- 多人实时协作。
- 复杂日历拖拽视图。
- 知识库级 ACL。
- 文件预览和在线 Office 编辑。
- 页面历史版本。

## 业务语义

### 知识库归档

知识库归档是软删除语义，不物理删除数据。归档后的知识库默认从知识库列表隐藏，相关页面也不会出现在工作台默认入口中。管理员和普通成员都可以恢复可见的归档知识库；本项目目前没有细粒度权限，所以沿用现有登录用户即可操作的规则。

接口使用 `archived_at` 字段，而不是复用 `deleted_at`。`deleted_at` 继续表示旧删除语义。

### 页面归档箱

页面归档仍保持递归归档子页面。新增归档页面列表和恢复接口。恢复父页面时，可以恢复该页面及其被同一轮归档影响的子页面；MVP 中不记录归档批次，因此恢复实现采用恢复目标页面和所有已归档后代页面的简单规则。

### 编辑器增强

标题设置通过工具栏按钮完成，支持正文中的 H1、H2、H3 和正文段落切换。页面最上方的标题输入框仍是页面标题。

折叠块使用 Tiptap 自定义节点保存为 JSON：

```json
{
  "type": "detailsBlock",
  "attrs": { "summary": "折叠标题", "open": false },
  "content": [{ "type": "paragraph" }]
}
```

渲染为 HTML 的 `details` / `summary`。编辑器内允许编辑 summary 文本和折叠内容。

附件上传扩展现有上传体系：图片仍使用 `/api/uploads/images` 并插入图片；非图片文件使用 `/api/uploads/files` 并插入附件链接节点。

### 目标规划

“目标规划”是顶部独立 tab，先做全团队共享列表，不绑定某个知识库。记录字段：

- 标题
- 负责人名称
- 类型：目标或日程
- 状态：未开始、进行中、已完成、延期
- 开始日期
- 截止日期
- 描述

删除采用软删除，写入 `deleted_at`。

## 后端设计

### 数据模型

扩展 `KnowledgeBase`：

- `archived_at: Optional[datetime]`

扩展 `Attachment`：

- 保持现有字段。
- 图片和附件共用 `Attachment` 表。
- 非图片文件保存到 `backend/data/uploads/files/`。

新增 `Goal`：

- `id`
- `title`
- `owner_name`
- `item_type`
- `status`
- `start_date`
- `due_date`
- `description`
- `created_by`
- `updated_by`
- `created_at`
- `updated_at`
- `deleted_at`

SQLite 轻量迁移在 `database.py` 中增加：

- `knowledgebase.archived_at`
- `goal` 表由 SQLModel 创建。

### API

知识库：

- `GET /api/knowledge-bases` 默认只返回未删除且未归档知识库。
- `GET /api/knowledge-bases/archived` 返回已归档知识库。
- `POST /api/knowledge-bases/{id}/archive` 归档知识库。
- `POST /api/knowledge-bases/{id}/restore` 恢复知识库。

页面：

- `GET /api/pages/archived?knowledge_base_id={id}` 返回归档页面。
- `POST /api/pages/{page_id}/restore` 恢复页面及其已归档后代。

上传：

- `POST /api/uploads/files` 支持常见安全附件类型和最大尺寸限制。
- `GET /uploads/files/{filename}` 托管附件下载。

目标规划：

- `GET /api/goals`
- `POST /api/goals`
- `PATCH /api/goals/{goal_id}`
- `DELETE /api/goals/{goal_id}`

## 前端设计

### 导航

`AppView` 扩展为：

- `workspace`
- `goals`
- `users`

`TopBar` 新增“目标规划”按钮。用户管理仍仅管理员可见。

### 知识库工作台

`usePageTree` 负责加载知识库列表时默认不显示归档库，并新增：

- 加载归档知识库列表。
- 归档当前知识库。
- 恢复归档知识库。
- 加载归档页面。
- 恢复归档页面。

`PageTreeSidebar` 增加知识库归档入口和归档箱入口。归档箱可切换查看“归档知识库”和“归档页面”。

### 编辑器

`editorExtensions.ts` 新增 `DetailsBlock` 自定义节点。`RichTextEditor` 工具栏新增：

- H1 / H2 / H3 / 正文
- 折叠块
- 上传附件

附件上传成功后插入链接文本，格式为文件名并指向 `/uploads/files/{filename}`。

### 目标规划页

新增 `frontend/src/pages/GoalsPage.tsx`。页面布局为工作台式列表：

- 顶部工具栏：新增目标/日程、刷新。
- 筛选：全部、未开始、进行中、已完成、延期。
- 表格/列表：标题、负责人、类型、状态、日期、描述摘要、操作。
- 表单：新增和编辑共用，支持取消。

## 错误处理

- API 404：目标、页面或知识库不存在时返回明确错误。
- API 409：页面恢复和归档沿用版本冲突规则；知识库归档不需要版本。
- 上传超限返回 413。
- 不支持的附件类型返回 400。
- 前端展示错误消息，不吞掉异常。

## 测试计划

后端：

- 知识库归档后默认列表隐藏。
- 归档知识库列表返回归档项。
- 恢复知识库后默认列表重新显示。
- 页面恢复后页面树重新显示。
- 非图片附件上传返回 `/uploads/files/` URL，并可下载。
- 目标规划新增、列表、编辑、删除。

前端：

- 类型和工具函数测试目标状态筛选。
- 编辑器内容同步既有测试不回归。
- 页面树既有测试不回归。

构建与部署：

- 后端 `pytest`。
- 前端 `node --test tests/*.test.ts`。
- 前端 `npm run build`。
- 远程部署前备份 `/opt/yunque`。
- 部署后验证 `/api/health` 和首页。

## 约束

- 不引入新的数据库服务，继续使用 SQLite。
- 不新增重量级 UI 框架。
- 不改变手动保存语义。
- 不物理删除用户内容。
- 不把远程密码、token、`.env` 内容写入仓库。
