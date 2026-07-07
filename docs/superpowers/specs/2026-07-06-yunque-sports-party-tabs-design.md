# 云雀运动打卡与聚会邀请设计

日期：2026-07-06

## 目标

在云雀知识库顶部新增两个团队共享 tab：

- 运动打卡
- 聚会邀请

两个页面复用“目标规划”的工作台式交互：登录用户可查看列表、新增记录、编辑记录、删除记录，并通过筛选快速查看关心的信息。

## 运动打卡

运动打卡记录团队成员的日常运动情况。字段：

- 成员名称
- 运动项目：跑步、健身、骑行、游泳、瑜伽、其他
- 打卡日期
- 时长，单位分钟
- 距离，单位公里，可为空
- 感受备注

页面能力：

- 新增、编辑、删除打卡记录
- 按运动项目筛选
- 默认按打卡日期倒序展示
- 删除使用软删除

## 聚会邀请

聚会邀请记录团队活动和邀请信息。字段：

- 聚会标题
- 地点
- 时间
- 发起人
- 状态：筹备中、已确认、已结束、已取消
- 说明

页面能力：

- 新增、编辑、删除聚会邀请
- 按状态筛选
- 默认按聚会时间升序展示，未设置时间的记录靠后
- 删除使用软删除

## 后端

新增模型：

- `SportsCheckin`
- `PartyInvitation`

新增 API：

```text
GET    /api/sports-checkins
POST   /api/sports-checkins
PATCH  /api/sports-checkins/{checkin_id}
DELETE /api/sports-checkins/{checkin_id}

GET    /api/party-invitations
POST   /api/party-invitations
PATCH  /api/party-invitations/{invitation_id}
DELETE /api/party-invitations/{invitation_id}
```

## 前端

新增页面：

- `SportsCheckinsPage`
- `PartyInvitationsPage`

新增工具：

- `filterSportsCheckinsByType`
- `filterPartyInvitationsByStatus`

导航：

- `TopBar` 增加“运动打卡”和“聚会邀请”按钮。
- `AppView` 增加 `sports` 和 `parties`。

## 测试

后端：

- 运动打卡 CRUD 和登录保护。
- 聚会邀请 CRUD 和登录保护。

前端：

- 运动项目筛选工具。
- 聚会状态筛选工具。
- 现有前端测试不回归。

## 约束

- 继续使用 SQLite。
- 不引入新 UI 框架。
- 不做复杂权限，沿用当前登录用户可访问规则。
- 不物理删除记录。
