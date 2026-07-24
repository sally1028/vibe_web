# PostgreSQL + Supabase 正式数据版实施计划

> 状态：历史计划，保留用于追溯实施思路。
> 当前事实以 `README.md`、`docs/architecture.md`、`AGENTS.md` 和 `supabase/migrations/` 为准。
> 本文中未勾选的阶段项不代表当前代码未实现；不要把本文当作验收清单或当前状态文档。

## 目标

将当前纯前端 mock demo 升级为双人家庭可用的真实应用：邮箱魔法链接登录、创建或加入家庭、PostgreSQL 持久化、家庭级 RLS 隔离，以及两台设备间实时同步。

首期只完成本地开发联调，不包含公网部署、域名和 CI/CD。

## 已确定的产品决策

- 使用 PostgreSQL 和 Supabase。
- 使用邮箱魔法链接登录。
- 用户首次登录后手动填写显示名称。
- 一个账号只能属于一个家庭。
- 一个家庭固定两位成员。
- 创建者为 `owner`，受邀者为 `member`。
- 两位成员均可维护家务和完成记录。
- 只有 `owner` 能生成和撤销邀请码。
- 使用六位邀请码，单次使用，24 小时后失效。
- 首次创建家庭时预置现有六项家务，不导入 demo 历史记录。
- 完成记录允许编辑家务、参与成员和完成时间，也允许删除。
- 新增记录默认当前时间，允许补记历史时间，不允许明显的未来时间。
- 家务名称、分类、总分和个人得分保存历史快照。
- 成员改名后，历史记录显示成员当前名称。
- 数据变更需要在两台已打开的设备间实时同步。
- 业务时区固定为 `Asia/Shanghai`，一周按周一至周日计算。

## 阶段 0：规则与工作区保护

### 实施项

- [ ] 更新 `AGENTS.md`，将当前里程碑从 frontend-only demo 改为 Supabase 持久化版本。
- [ ] 在 `AGENTS.md` 中增加目录约定：
  - `supabase/migrations/`：数据库结构、RLS、RPC 和 Realtime trigger。
  - `supabase/tests/`：数据库权限和事务测试。
  - `lib/supabase/`：Supabase browser client、server client 和 session proxy。
  - `lib/data/`：页面使用的数据访问接口。
- [ ] 检查当前未提交改动，逐文件合并，不覆盖用户已有内容。
- [ ] 确认本阶段不安装全局依赖或 Docker。

### 验收条件

- `AGENTS.md` 已先于新目录更新。
- 现有 demo 功能和用户改动未丢失。

## 阶段 1：项目依赖和环境配置

### 实施项

- [ ] 安装项目依赖：
  - `@supabase/supabase-js`
  - `@supabase/ssr`
- [ ] 将 Supabase CLI 安装为项目开发依赖，不做全局安装。
- [ ] 新增 `.env.example`，仅包含：

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

- [ ] 用户在 Supabase Authentication 中启用 Email 登录。
- [ ] Site URL 设置为 `http://localhost:3000`。
- [ ] Redirect URL 增加 `http://localhost:3000/auth/callback`。
- [ ] 用户从 Supabase Connect 页面取得 Project URL、Publishable key 和 Project ref。
- [ ] 用户自行填写 `.env.local`；除非另行明确授权，Codex 不修改 `.env.local`。
- [ ] 确认浏览器代码、日志和仓库中不存在 `service_role` key。

### 验收条件

- 项目能读取两个公开环境变量。
- `.env.local` 未被 Git 跟踪。
- Supabase 登录回调地址配置正确。

## 阶段 2：认证和会话骨架

### 实施项

- [ ] 创建 Supabase browser client。
- [ ] 创建 Supabase server client。
- [ ] 增加 `proxy.ts`，刷新 Cookie 中的登录会话。
- [ ] 服务端使用 `getClaims()` 验证用户身份，不使用未经验证的 session 用户信息做授权判断。
- [ ] 创建 `/auth/callback`，完成魔法链接 PKCE code exchange。
- [ ] 实现邮箱登录页和“邮件已发送”状态。
- [ ] 实现链接过期、重复使用、换浏览器打开和会话失效后的错误恢复。
- [ ] 实现退出登录。

### 页面入口状态

```text
未登录
  → 邮箱魔法链接登录
已登录但没有 profile
  → 填写显示名称
已有 profile 但没有家庭
  → 创建家庭 / 输入邀请码
已有家庭
  → 进入家务应用
```

### 验收条件

- 用户能通过魔法链接登录。
- 刷新页面后登录状态仍有效。
- 未登录用户不能进入家庭数据页面。
- 退出登录后本地家庭数据和 Realtime 订阅被清理。

参考：[Supabase Next.js SSR 接入说明](https://supabase.com/docs/guides/auth/server-side/creating-a-client?queryGroups=framework&framework=nextjs)

## 阶段 3：PostgreSQL 数据模型

### 核心表

#### `profiles`

- `id`：引用 `auth.users.id`。
- `display_name`：家庭中展示的成员名称。
- `created_at`。

#### `households`

- `id`。
- `name`。
- `timezone`：V1 固定为 `Asia/Shanghai`。
- `created_at`。

#### `household_members`

- 独立成员 ID。
- `household_id`。
- `user_id`。
- `role`：`owner | member`。
- `slot`：只能为 `1 | 2`。
- `joined_at`。

#### `chores`

- `household_id`。
- 名称、分类、图标和积分。
- 创建和更新时间。

#### `chore_records`

- `household_id`。
- 可为空的原家务 ID。
- 家务名称、分类和总分快照。
- `completed_at timestamptz`。
- 创建人、创建和更新时间。

#### `chore_record_members`

- 记录 ID。
- 家庭成员 ID。
- 个人得分快照。

#### `household_invites`

- 家庭 ID。
- 邀请码慢哈希。
- 创建人、过期时间和使用时间。

#### `household_join_attempts`

- 用户 ID。
- 尝试时间。
- 是否成功。

### 数据库约束

- [ ] 一个 `user_id` 只能出现在一个家庭中。
- [ ] `(household_id, slot)` 唯一。
- [ ] `slot` 只能为 `1` 或 `2`。
- [ ] 创建者固定为 `owner + slot 1`。
- [ ] 受邀者固定为 `member + slot 2`。
- [ ] 家务分值范围为 `0.5–99`，步长为 `0.5`。
- [ ] 总分和个人分使用精确 `numeric`，支持 `0.25`。
- [ ] 每条记录至少一位、最多两位参与成员。
- [ ] 参与成员必须属于记录所在家庭。
- [ ] 删除家务时记录中的原家务 ID 置空，历史快照保留。
- [ ] `completed_at` 使用 UTC 存储，由业务层按上海时区计算日期边界。

### 验收条件

- 数据库自身能够阻止第三位成员和跨家庭引用。
- `0.5 ÷ 2` 精确得到 `0.25`。
- 删除或修改家务不会改变旧记录快照。

## 阶段 4：数据库 RPC 与邀请流程

### RPC 接口

- [ ] `create_household(name)`
  - 确认当前用户尚未加入家庭。
  - 创建家庭和 `owner + slot 1`。
  - 写入现有六项默认家务。
- [ ] `create_household_invite()`
  - 仅 owner 可调用。
  - 废弃旧邀请码。
  - 返回一次性明文邀请码和过期时间。
- [ ] `revoke_household_invite()`
- [ ] `join_household(code)`
  - 检查失败次数。
  - 锁定家庭行。
  - 校验邀请码、有效期和家庭容量。
  - 原子创建 `member + slot 2` 并消费邀请码。
- [ ] `create_chore_record(chore_id, member_ids, completed_at)`
- [ ] `update_chore_record(record_id, chore_id, member_ids, completed_at)`
- [ ] `delete_chore_record(record_id)`
- [ ] `get_score_report(start_at, end_at, member_id?)`

### 邀请码规则

- [ ] 使用六位 Base32 字符，排除容易混淆的字符。
- [ ] 使用带盐慢哈希保存，不保存明文。
- [ ] 明文只在生成时返回一次。
- [ ] 24 小时后失效。
- [ ] 成功使用后立即失效。
- [ ] 每个登录账号 15 分钟最多失败 5 次。
- [ ] 错误码、过期码和家庭满员返回统一错误。
- [ ] 加入事务锁定家庭行，并依靠唯一槽位约束防止并发加入第三人。

### 记录事务规则

- [ ] 从数据库重新读取所选家务的当前名称、分类和分值。
- [ ] 原子写入记录快照和参与成员。
- [ ] 根据参与人数重新生成个人得分快照。
- [ ] 任一步失败时整笔回滚。
- [ ] 记录修改为另一项家务时刷新该条记录的快照。

## 阶段 5：RLS 安全边界

### 实施项

- [ ] 所有业务表启用 RLS。
- [ ] `anon` 无业务数据权限。
- [ ] 用户只能读取本人家庭的数据。
- [ ] 两位成员均可维护家务和记录。
- [ ] 仅 owner 能生成或撤销邀请码。
- [ ] 客户端不能直接写成员关系、邀请表和记录参与人表。
- [ ] 记录写操作只能通过 RPC。
- [ ] `SECURITY DEFINER` 函数固定安全 `search_path`。
- [ ] 所有 RPC 内部验证 `auth.uid()`。
- [ ] RPC 只授权给 `authenticated`，撤销 `public` 和 `anon` 权限。

### 验收条件

- 即使客户端查询遗漏 `household_id`，数据库仍不会泄露其他家庭数据。
- 直接调用 Data API 无法绕过成员容量、邀请和记录事务规则。

参考：[Supabase RLS 文档](https://supabase.com/docs/guides/database/postgres/row-level-security)

## 阶段 6：实时同步

### 实施项

- [ ] 使用私有 Realtime Broadcast，不直接订阅全部业务表的 Postgres Changes。
- [ ] 频道格式为 `household:{householdId}`。
- [ ] 为 Realtime 私有频道配置成员权限。
- [ ] 家务或记录事务完成后只发送一次“家庭数据已变化”事件。
- [ ] 客户端收到事件后防抖并重新请求当前页面数据。
- [ ] 断线重连后强制全量刷新。
- [ ] 页面卸载、退出登录或身份变化时注销频道。
- [ ] 重复消息不得造成重复记录或重复统计。

### 验收条件

- 两个浏览器会话打开同一家庭时，一方变更数据后另一方自动更新。
- 其他家庭无法订阅该频道。
- 删除记录和删除家务同样会通知另一台设备。

参考：[Supabase Realtime 建议](https://supabase.com/docs/guides/realtime/subscribing-to-database-changes)

## 阶段 7：前端数据层与页面改造

### 结构改造

- [ ] 将认证、家庭初始化、数据加载和 Realtime 从大型 UI 组件中拆出。
- [ ] 保留 Today、Chores、History 和记一笔的现有视觉组件。
- [ ] 将领域类型与 mock 数据分离。
- [ ] 删除固定的 `"chenghui" | "partner"` 成员 ID。
- [ ] 使用 `slot 1/2` 稳定映射现有两种成员颜色。
- [ ] 生成并使用 Supabase Database TypeScript 类型。

### 数据读取

- [ ] Today 使用上海时区当天的 UTC 起止范围查询。
- [ ] 本周使用周一至周日。
- [ ] 本月使用自然月。
- [ ] 删除 `daysAgo` 数据字段和相关逻辑。
- [ ] History 使用每页 50 条的游标分页。
- [ ] 积分汇总由数据库 RPC 对完整筛选范围计算，不使用当前已加载页面求和。

### 写入交互

- [ ] 请求期间禁用提交按钮，防止重复提交。
- [ ] 数据库成功后再更新 UI，不做难以回滚的乐观写入。
- [ ] 网络失败时保留表单内容并允许重试。
- [ ] 家务支持新增、编辑和删除。
- [ ] 记录支持新增、编辑和删除。
- [ ] 记录可修改家务、参与成员和历史完成时间。
- [ ] 操作成功和失败都有明确反馈。

## 阶段 8：Migration 与类型工作流

### 实施项

- [ ] migration 包含 extension、表、索引、约束、RLS、RPC、Realtime authorization 和 trigger。
- [ ] migration 是 schema 的唯一真相源，不在 Dashboard 单独手工创建业务表。
- [ ] 使用项目级命令连接和更新远程 Supabase：

```bash
npx supabase link
npx supabase db push
npx supabase gen types typescript --linked
```

- [ ] 将生成的 Database TypeScript 类型纳入仓库。
- [ ] 已执行 migration 不直接修改，后续修复使用新的前向 migration。

### 验收条件

- 新 Supabase 项目可以仅依靠 migration 重建结构。
- 前端类型与远程数据库结构一致。

## 阶段 9：数据库安全测试

当前电脑没有 Docker，因此先使用事务包裹的 SQL 测试脚本，在托管项目执行后回滚，不污染真实数据。以后若需要本地 Supabase + pgTAP，再单独批准安装 Docker。

### 测试项

- [ ] 两个家庭之间无法互读互写。
- [ ] `anon` 无业务权限。
- [ ] 一个用户不能加入两个家庭。
- [ ] 并发加入不能产生第三位成员。
- [ ] 普通成员不能管理邀请码。
- [ ] 邀请码错误、过期、复用、满员和限流行为正确。
- [ ] 客户端不能绕过 RPC 直接写成员和记录参与人。
- [ ] RPC 失败后不留下半条记录。
- [ ] `0.5 ÷ 2 = 0.25`。
- [ ] 家务删除或修改不改变旧记录快照。

## 阶段 10：应用验收

### 功能验收

- [ ] 两个邮箱账号完成登录、创建家庭和邀请码加入。
- [ ] 两个设备之间新增、编辑、删除自动同步。
- [ ] 魔法链接过期和会话失效后能够恢复。
- [ ] 今日、本周、本月和全部历史范围正确。
- [ ] 历史补记、成员筛选、分页和积分汇总正确。
- [ ] 删除家务后历史记录仍然完整。

### 工程验收

- [ ] 执行 `npm run lint`。
- [ ] 执行 `npm run build`。
- [ ] 在 360–430px 视口完成登录、邀请和三页主流程视觉检查。
- [ ] 检查源码、Git diff 和日志中不存在密钥。

## 阶段 11：正式使用前的后续工作

以下内容不在本轮本地接入范围内：

- [ ] 选择并配置前端托管平台。
- [ ] 配置生产 Site URL 和 Redirect URL。
- [ ] 配置自定义 SMTP。
- [ ] 定期执行 `supabase db dump` 并将备份保存在项目之外。
- [ ] 评估免费项目一周无活动暂停和无自动备份的影响。
- [ ] 决定是否升级 Supabase 付费套餐。

参考：

- [Supabase Auth 邮件限流](https://supabase.com/docs/guides/auth/rate-limits)
- [Supabase 数据库备份](https://supabase.com/docs/guides/platform/backups)
- [Supabase 免费套餐](https://supabase.com/pricing)

## V1 明确不做

- 第三位家庭成员。
- 一个账号加入多个家庭。
- 家庭切换。
- 移除成员、退出家庭或转让 owner。
- 注销账号。
- 修改成员显示名称。
- 公网部署、域名和 CI/CD。
