# 云雀知识库 Outline/Wiki.js 风格重构设计

日期：2026-07-05

## 背景

当前云雀知识库已经具备账号、知识库、分组、笔记、富文本编辑、图片上传和手动保存能力，但主工作台更像后台 CRUD 管理面板。用户需要在“知识库 / 分组 / 笔记”三块之间切换，创建、移动、重命名、删除等动作分散在底部按钮和表单中，不符合主流团队知识库软件的操作习惯。

本次重构对标 Outline 和 Wiki.js 的团队知识库范式：以知识库为顶层空间，以页面树作为主要导航，以全局搜索和快速新建作为高频入口，以页面级编辑区作为核心体验。

参考项目：

- Outline: https://github.com/outline/outline
- Outline collections 文档: https://docs.getoutline.com/s/guide/doc/collections-l9o3LD22sV
- Wiki.js: https://github.com/requarks/wiki
- Wiki.js navigation 文档: https://docs.requarks.io/en/navigation

## 目标

- 将主工作台重构为“团队文档工作台”，而不是三栏管理界面。
- 保留现有 FastAPI、React、SQLite、Tiptap、local image upload 技术栈。
- 保留手动保存，不引入自动保存。
- 保留现有用户数据，通过兼容迁移把知识库、分组、笔记转换为知识库和页面树。
- 第一版支持页面树、根页面、子页面、面包屑、全局搜索、最近编辑、页面级操作、归档删除。
- 第一版保持轻量，不引入实时协作、评论、复杂权限、文档历史或块数据库。

## 非目标

- 不做 Notion 式块数据库。
- 不做多人实时协同光标。
- 不做页面历史版本。
- 不做页面评论、审核流或公开分享。
- 不做拖拽排序第一版；移动页面先使用“移动到...”选择器。
- 不物理删除旧 `groups` 表；第一版保留兼容层。

## 产品结构

新版第一屏采用四区结构：

```text
顶部栏
  应用名 / 全局搜索 Ctrl+K / 新建页面 / 当前用户

左侧文档树
  知识库切换
  页面树
  最近编辑
  管理入口

中间正文
  面包屑
  页面标题
  保存状态 / 保存按钮 / 更多操作
  富文本正文编辑区

右侧目录
  根据当前页面 H1/H2/H3 自动生成本文目录
```

关键交互：

- `+ 新建页面` 默认在当前页面下创建子页面；没有当前页面时创建知识库根页面。
- 页面树节点提供更多菜单：新建子页面、重命名、移动、归档。
- 点击页面树节点加载页面内容。
- 标题或正文变化后显示“有未保存修改”。
- 用户点击保存按钮或按 `Ctrl+S` 才保存。
- `Ctrl+K` 打开全局搜索/命令面板，支持搜索页面和创建新页面。
- 归档页面默认从树中隐藏，避免误删。

## 数据模型

保留 `knowledge_bases` 作为顶层空间，类似 Outline collection。

`notes` 升级为页面树节点，新增字段：

```text
parent_note_id: int | None
sort_order: int
is_pinned: bool
icon: str | None
cover_url: str | None
archived_at: datetime | None
source_group_id: int | None
```

字段说明：

- `parent_note_id` 表示父页面，为空表示知识库根页面。
- `sort_order` 表示同级页面排序。
- `is_pinned` 支持后续置顶；第一版可只建字段，不做复杂 UI。
- `icon` 支持页面图标；第一版可显示默认文件图标。
- `cover_url` 支持后续页面封面；第一版不做封面 UI。
- `archived_at` 表示归档删除；归档页面从默认树中隐藏。
- `source_group_id` 只用于旧分组迁移，保证每个 group 最多生成一个目录页。

继续保留原有字段：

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

兼容原则：

- `deleted_at` 仍表示旧语义的软删除。
- 新版页面删除使用 `archived_at`。
- `group_id` 保留用于迁移和旧接口兼容。
- 因为现有 SQLite 数据库里 `group_id` 是必填字段，新版页面创建时后端会为根页面使用一个兼容分组；新版前端不展示这个分组概念。

## 迁移策略

现有数据按以下规则进入页面树：

```text
每个 knowledge_base 保留。
每个 group 转成一个一级目录页。
每个 note 挂到对应 group 目录页下面。
没有 group 的 note 挂到知识库根部。
```

迁移示例：

```text
迁移前：

研发知识库
  后端
    FastAPI 入门
    数据库规范

迁移后：

研发知识库
  后端
    FastAPI 入门
    数据库规范
```

迁移后视觉层级相同，但 `后端` 变成可编辑的目录页，`FastAPI 入门` 可以继续创建子页面。

迁移实现约束：

- 迁移必须幂等，可重复执行。
- 已经有 `parent_note_id` 的页面不重复迁移。
- 每个 group 最多生成一个目录页，通过 `source_group_id` 保证幂等。
- 目录页内容为一个空 Tiptap 文档。
- 目录页标题使用原 group name。
- 目录页 `group_id` 仍指向原 group id，方便兼容。

## API 设计

保留现有 `/api/notes`、`/api/groups` 接口，降低风险。新版前端主要使用 `/api/pages`。

新增接口：

```text
GET    /api/pages/tree?knowledge_base_id=1
GET    /api/pages/recent?knowledge_base_id=1
GET    /api/pages/search?knowledge_base_id=1&keyword=api

POST   /api/pages
GET    /api/pages/{id}
PATCH  /api/pages/{id}
PATCH  /api/pages/{id}/title
POST   /api/pages/{id}/move
POST   /api/pages/{id}/archive
```

第一版不新增物理删除接口；归档使用 `/api/pages/{id}/archive`。

`POST /api/pages` 请求：

```json
{
  "knowledge_base_id": 1,
  "parent_note_id": 12,
  "title": "新页面"
}
```

`POST /api/pages` 行为：

- `parent_note_id` 可为空。
- 如果父页面存在，必须属于同一个知识库。
- 新页面使用空 Tiptap 文档。
- 新页面 `sort_order` 取当前同级最大值加 10。
- 新页面 `version` 从 1 开始。

`PATCH /api/pages/{id}` 请求：

```json
{
  "title": "页面标题",
  "content_json": {"type": "doc", "content": []},
  "version": 2
}
```

保存行为：

- 保存时必须携带 `version`。
- 版本不一致返回 `409 Conflict`。
- 保存成功后更新 `content_text`、`updated_at`、`updated_by`、`version`。

`POST /api/pages/{id}/move` 请求：

```json
{
  "parent_note_id": 18,
  "sort_order": 20,
  "version": 3
}
```

移动行为：

- 目标父页面可为空。
- 禁止移动到自己。
- 禁止移动到自己的子孙节点。
- 目标父页面必须属于同一知识库。
- 版本不一致返回 `409 Conflict`。

`POST /api/pages/{id}/archive` 请求：

```json
{
  "version": 3
}
```

归档行为：

- 设置当前页面和所有子页面的 `archived_at`。
- 默认页面树、搜索、最近编辑不返回归档页面。
- 版本不一致返回 `409 Conflict`。

## 前端组件设计

重构后组件结构：

```text
WorkspacePage
  KnowledgeShell
    AppTopBar
    PageTreeSidebar
      KnowledgeBaseSwitcher
      PageTree
      PageTreeItem
      RecentPages
    PageEditorPane
      PageBreadcrumbs
      PageHeaderActions
      RichTextEditor
    PageOutlinePanel
    CommandPalette
```

新增或重构文件：

```text
frontend/src/pages/WorkspacePage.tsx
frontend/src/components/PageTreeSidebar.tsx
frontend/src/components/PageTree.tsx
frontend/src/components/PageTreeItem.tsx
frontend/src/components/PageBreadcrumbs.tsx
frontend/src/components/PageHeaderActions.tsx
frontend/src/components/PageOutlinePanel.tsx
frontend/src/components/CommandPalette.tsx
frontend/src/hooks/usePageTree.ts
frontend/src/hooks/useCurrentPageDraft.ts
frontend/src/utils/pageTree.ts
```

复用文件：

```text
frontend/src/editor/RichTextEditor.tsx
frontend/src/components/SaveStatus.tsx
frontend/src/api/client.ts
frontend/src/api/types.ts
frontend/src/utils/date.ts
frontend/src/utils/noteDraft.ts
```

逐步替换：

- `KnowledgeBaseSidebar.tsx` 的知识库切换能力迁入 `KnowledgeBaseSwitcher`。
- `DirectoryPanel.tsx` 的分组和笔记列表能力由 `PageTreeSidebar` 取代。
- `WorkspacePage.tsx` 只保留页面级状态编排，不再承载大量 UI 细节。

## 前端状态和操作流

### 打开知识库

1. 加载知识库列表。
2. 选中上次选择的知识库；如果没有本地记录，选择第一个。
3. 请求 `/api/pages/tree` 和 `/api/pages/recent`。
4. 默认打开最近编辑页面；没有页面则显示“新建第一页”空状态。

### 新建页面

1. 用户点击顶部 `+ 新建页面`。
2. 当前页面存在时，以当前页面为父页面。
3. 当前页面不存在时，创建根页面。
4. 新页面创建后刷新页面树并打开该页面。

### 选择页面

1. 用户点击树节点。
2. 加载 `/api/pages/{id}`。
3. 设置标题、正文、版本、保存快照。
4. 面包屑根据页面树路径生成。

### 手动保存

1. 标题或正文变化后，状态变为“有未保存修改”。
2. 用户点击保存或按 `Ctrl+S`。
3. 前端调用 `PATCH /api/pages/{id}`。
4. 保存成功后更新版本号、保存快照和最近保存时间。
5. 如果保存请求期间继续编辑，旧响应不能覆盖新草稿。
6. 如果后端返回 409，显示版本冲突，需要用户重新加载。

### 移动页面

1. 用户从页面节点菜单点击“移动到...”。
2. 打开移动面板，显示可选父页面树。
3. 不允许选择自己和自己的子孙。
4. 调用 `/api/pages/{id}/move`。
5. 成功后刷新树并保持当前页面打开。

### 搜索和命令面板

1. 用户按 `Ctrl+K` 或点击搜索入口。
2. 输入关键词后请求 `/api/pages/search`。
3. 结果显示标题、所在知识库、面包屑路径、更新时间。
4. 回车打开当前高亮结果。
5. 无结果时显示“创建包含该关键词的新页面”。

## 错误和空状态

- 没有知识库：显示创建知识库入口。
- 有知识库但没有页面：显示“新建第一页”。
- 页面加载失败：编辑区显示错误和重试按钮，侧边栏保持可用。
- 页面树加载失败：侧边栏显示重试按钮。
- 保存冲突：页面顶部显示冲突提示，不静默覆盖。
- 搜索无结果：显示创建入口。
- 移动失败：保留移动面板，显示错误信息。

## 视觉设计原则

- 工具型产品，避免营销页式卡片堆叠。
- 页面树和正文是主角，减少装饰性渐变和大面积阴影。
- 左侧导航紧凑，正文区宽敞。
- 编辑器不要再包在厚重卡片中，像文档一样直接编辑。
- 按钮用图标加必要文字；节点菜单用图标按钮和 tooltip。
- 移动端第一版采用纵向布局：顶部栏、页面树抽屉、正文。

## 测试策略

后端测试：

- 页面树接口返回嵌套结构。
- 新建根页面。
- 新建子页面。
- 页面保存版本冲突返回 409。
- 移动页面到新父级。
- 禁止移动页面到自己。
- 禁止移动页面到自己的子孙节点。
- 归档页面后默认树不返回该页面和子页面。
- 旧分组迁移成一级目录页。

前端测试：

- `buildPageTree` 能把扁平页面数组转为嵌套树。
- `findPagePath` 能返回面包屑路径。
- `isDescendantPage` 能判断非法移动目标。
- 草稿保存状态正确。
- 保存中继续编辑不被旧响应覆盖。
- 命令面板能过滤和选择搜索结果。
- 前端构建通过。

## 分阶段实施

第一阶段：后端页面树基础

- 扩展 `Note` 模型。
- 新增页面 schema。
- 新增页面树工具函数。
- 新增 `/api/pages` 路由。
- 加后端测试。

第二阶段：迁移和兼容

- 实现旧 group 到目录页的幂等迁移。
- 保留旧接口。
- 确保现有数据能显示在新页面树中。

第三阶段：前端页面树工作台

- 拆分工作台组件。
- 新增页面树、面包屑、页面头部操作。
- 复用富文本编辑器和手动保存逻辑。

第四阶段：搜索和命令面板

- 新增全局搜索接口。
- 新增 `Ctrl+K` 命令面板。
- 支持跳转页面和创建页面入口。

第五阶段：收尾和验证

- 清理旧三栏 UI 的主路径。
- 保留必要兼容组件或删除未使用组件。
- 跑前端构建、前端单元测试、后端测试。

## 验收标准

- 用户进入知识库后看到页面树，而不是分组/笔记管理面板。
- 用户可以创建根页面和子页面。
- 用户可以从页面树切换页面。
- 用户可以查看面包屑。
- 用户可以手动保存标题和正文。
- 保存冲突不会静默覆盖。
- 用户可以移动页面。
- 用户可以归档页面。
- 用户可以通过 `Ctrl+K` 搜索并打开页面。
- 现有知识库、分组、笔记迁移后仍可访问。
- 前端构建通过。
- 后端测试通过。
