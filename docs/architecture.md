# 家务协作应用：当前设计与结构

最后核对：2026-07-24。本文以当前代码和 `supabase/migrations/` 为准。根目录的 `supabase-implementation-plan.md` 是历史实施计划，部分状态标记已过期，不能代替本文描述的当前状态。

## 产品范围

这是一个移动优先的双人家庭家务协作应用。两位成员共享家务清单、完成记录和积分报表，并在两台设备间实时同步。

- **Today**：仅展示当天完成记录与当天积分。
- **Chores**：维护共用的家务名称、分类、图标和积分。
- **History**：按成员和时间范围查看记录与积分；全部记录可游标分页。
- **记一笔**：从右下角入口创建或编辑记录；一笔记录选择一项家务和一至两位成员，多人参与时积分平均分配。

一个账号只能属于一个家庭，一个家庭固定两人。当前不支持成员移除、退出/切换家庭、owner 转移、显示名修改、账号注销或公网部署。

## 技术架构

```text
浏览器（HouseholdApp，交互和 Realtime 订阅）
  │ Supabase Browser Client：写入、订阅
  ▼
Next.js App Router
  │ Server Components：认证检查与首屏数据加载
  │ Server Actions：登录、资料和家庭初始化
  ▼
Supabase
  ├─ Auth：认证、会话、auth.users
  ├─ PostgreSQL：业务表、RLS、RPC、触发器
  └─ Realtime：私有 household:{householdId} 频道
```

技术栈是 Next.js App Router、React、TypeScript、Supabase、Phosphor Icons。首屏数据在服务端读取；表单、弹层、本地状态和实时订阅使用客户端组件。全局视觉 token 和样式在 `app/globals.css`。

## 目录结构

| 路径 | 职责 |
|---|---|
| `app/` | 路由、页面、服务端 action 和全局样式。 |
| `app/login/` | 登录和注册页面；当前使用邮箱加密码，注册邮件只用于邮箱确认。 |
| `app/auth/confirm-signup/` | 注册确认邮件的 PKCE code exchange 回调。 |
| `app/auth/reset-password/` | 密码重置邮件的 PKCE code exchange 回调。 |
| `app/forgot-password/` / `app/reset-password/` | 发起密码重置和设置新密码。 |
| `components/household-app.tsx` | 已登录家庭应用的主要交互界面。 |
| `components/profile-bootstrap.tsx` | 使用注册 metadata 自动创建业务 `profiles` 记录。 |
| `lib/domain.ts` | 前端领域类型。 |
| `lib/data/household.ts` | 服务端首屏数据聚合和积分报表读取。 |
| `lib/data/browser.ts` | 浏览器端家务、记录、邀请和分页操作。 |
| `lib/supabase/` | Browser/Server client、会话刷新 proxy 和数据库类型。 |
| `supabase/migrations/` | 数据库 schema 的唯一来源；当前 migration 为 `20260715090000_initial_household_schema.sql`。 |
| `supabase/tests/` | 可回滚的事务 SQL 测试。 |
| `docs/` | 面向接手者的当前状态文档。 |

`components/household-demo.tsx` 和 `lib/mock-data.ts` 是早期前端 demo，不是当前持久化页面的数据来源。`app/auth/callback/` 是早期 magic-link 登录回调兼容入口，当前主登录流不使用它。

## 认证与进入家庭

当前实现使用 Supabase **邮箱加密码**。邮件只用于确认新注册邮箱和重置密码，不用于日常登录：

1. 新用户在 `/login?mode=register` 输入显示名、邮箱、密码和确认密码；`signUp` 将显示名写入 Auth metadata，并发送一次确认邮件。
2. 确认链接回到 `/auth/confirm-signup`，服务端交换 PKCE code 为会话 Cookie；`/onboarding` 自动创建业务 `profiles` 记录。
3. 已注册用户在 `/login` 调用 `signInWithPassword` 日常登录。
4. 忘记密码时，`/forgot-password` 在浏览器端发起重置请求；`/auth/reset-password` 交换会话后进入 `/reset-password` 设置新密码。邮件链接必须在发起请求的同一浏览器与设备中打开，这是 PKCE 的安全要求。
5. `proxy.ts` 刷新会话；页面用 `auth.getClaims()` 判断已登录状态。
6. 有资料但没有家庭的用户创建家庭或输入邀请码加入；已有家庭的用户进入 `/`。

环境变量：

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Supabase Auth Redirect URLs 需允许本地与线上对应的 `/auth/confirm-signup`、`/auth/reset-password` 路径。`.env.local` 仅保存本机配置，不能提交。

账号和密码哈希由 Supabase 的 `auth.users` 管理；项目不保存密码，也不增加业务密码字段。

## 家庭邀请与权限

创建家庭的用户是 `owner`（`slot = 1`），被邀请者是 `member`（`slot = 2`）。创建时会写入六项默认家务。

owner 可在家庭设置中生成六码邀请码。邀请码只返回一次明文，库中仅保存哈希；24 小时过期，生成新码撤销旧码，成功使用后失效。错误、过期、已用或满员的邀请码统一对用户显示失败；同一用户 15 分钟内最多失败 5 次。

只有 owner 能生成或撤销邀请码。两位成员加入家庭后，都能读取家庭数据、维护家务、创建/编辑/删除记录。

## 数据模型

同一个 Supabase PostgreSQL 项目按 schema 分层：`auth` 由 Supabase 管理，`public` 存业务数据，`private` 存数据库内部辅助函数，`realtime` 管理私有频道授权。

```text
auth.users
  └─ public.profiles
       └─ public.household_members ── public.households
                                      ├─ public.chores
                                      ├─ public.chore_records
                                      │    └─ public.chore_record_members
                                      └─ public.household_invites
```

| 表 | 用途与关键约束 |
|---|---|
| `profiles` | 用户显示名；`id` 关联 `auth.users.id`。 |
| `households` | 家庭名称与固定 `Asia/Shanghai` 时区。 |
| `household_members` | 用户与家庭关系；`user_id` 全局唯一，`(household_id, slot)` 唯一，角色固定映射为 owner/1、member/2。 |
| `chores` | 家务定义；积分范围 0.5–99，步长 0.5。 |
| `chore_records` | 完成记录，保存家务名称、分类、总分的快照。 |
| `chore_record_members` | 记录参与者与个人积分快照；每条记录限 1–2 人。 |
| `household_invites` | 邀请码哈希、创建人、过期、使用、撤销状态。 |
| `household_join_attempts` | 邀请码失败尝试的限流数据。 |

删除家务会将关联记录的 `chore_id` 置空，历史快照不变；编辑家务也不会影响历史快照。时间以 `timestamptz`（UTC）存储，Today/周/月边界按上海时区计算。

## 数据访问、安全与同步

所有业务表开启 RLS。客户端可直接维护家务；成员关系、邀请码、完成记录及参与人只能经数据库 RPC 原子写入。

| RPC | 职责 |
|---|---|
| `create_household` | 创建家庭、owner 关系和默认家务。 |
| `create_household_invite` / `revoke_household_invite` | 仅 owner 管理邀请码。 |
| `join_household` | 校验邀请码、限流和容量后原子加入第二人。 |
| `create_chore_record` | 校验家务/成员归属，写入记录和积分分配快照。 |
| `update_chore_record` / `delete_chore_record` | 在家庭权限内修改或删除记录。 |
| `get_score_report` | 按时段、成员汇总积分。 |

RPC 使用 `auth.uid()` 授权，只授予 `authenticated`；`SECURITY DEFINER` 函数固定 `search_path`。数据库变更会广播到私有频道 `household:{householdId}`。浏览器收到事件后以 220ms 防抖执行 `router.refresh()`，重新从服务端读取数据。

## 记录、积分与报表

- 新记录默认选择当前成员和当前时间，可补录历史时间；禁止超过当前时间五分钟以上的未来时间。
- 个人积分为家务总积分除以参与人数；数据库 `numeric` 支持 0.5 ÷ 2 = 0.25。
- History 的今日/本周/本月/全部积分由 `get_score_report` 对完整数据集计算，不依赖当前加载的记录数。
- History 首次读取最近 50 条；在“全部”筛选下按完成时间与记录 ID 游标加载更多。

## 开发与验证

```bash
npm run lint
npm run build
```

数据库变更只能新增 UTC 时间戳前缀的 migration，不能编辑已应用 migration。`supabase/tests/01_security_and_transactions.sql` 会构造测试用户与数据，验证邀请、家庭容量、积分和快照，最后回滚事务。

交付前需要在 360–430px 宽度检查登录、注册确认、密码重置、创建/加入家庭、三个主页面、记录编辑和两端同步。

## 当前待决事项

- 尚未从仓库确认目标 Supabase 项目是否已经应用 migration，以及公网认证回调配置；当前范围是本地联调。
