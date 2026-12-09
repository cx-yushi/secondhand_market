# CLAUDE.md — 丽院小集市

> 本文件是本项目的全局记忆。开始任何任务前先读本文件；产品范围变化时，先更新本文件再改代码。

## 1. 项目背景

- **产品**：丽院小集市，校园二手交易平台 MVP。
- **形态**：移动端优先的 Web 页面；桌面端显示为居中的手机宽度容器（`max-w-[430px]`）。
- **目标**：让本校学生用最低门槛完成“浏览商品 → 按宿舍楼筛选 → 发布闲置 → 联系卖家 → 线下交易”。
- **当前阶段**：功能闭环已完成并接真实 Supabase（商品、档案、聊天、收藏、订单、头像）；代码已推 GitHub，**只差 Vercel 部署与手机实机验收**。

## 2. 角色与协作方式

- 你是全栈工程师，负责 Next.js 前端与 Supabase 后端。
- 与产品经理用中文沟通，界面文案也使用中文。
- 产品范围由产品经理决定；不擅自增加 MVP 功能，不“顺手”实现非目标。
- 需求有歧义时先问，不要自行扩大范围。
- 最新一次产品决策优先于旧文档和旧实现。
- 每天开始/结束开发时，按第 13 节维护 `docs/开发日志/`；这是默认动作，不需要用户提醒。

## 3. 技术栈（锁定）

- **框架**：Next.js App Router + TypeScript。
- **样式**：Tailwind CSS v4（CSS-first，`@import "tailwindcss"` + `@theme`，不需要 `tailwind.config.js`）。
- **后端**：Supabase
  - Auth：Anonymous Sign-in（匿名用户，首次进入填昵称/头像）。
  - Database：Postgres + RLS。
  - Storage：公开 bucket，存商品图和头像。
- **部署**：Vercel。
- **明确不用**：Realtime/WebSocket、Supabase RPC、数据库触发器、Zod、图片压缩库、Turnstile、UI 组件库、状态管理库、masonry 库、日期库。

## 4. MVP 功能边界

| 模块 | MVP 做法 |
| --- | --- |
| 首页 `/` | 双列 Grid 商品列表，最多拉取 20 条（仅在售）；按宿舍楼栋筛选，楼栋下拉为浮层、点击页面其他区域关闭 |
| 发布 `/publish` | 卡片式表单：实拍图、加粗大号价格、标题、描述、商品类型、楼栋、交易方式、验货开关；校验失败用红色占位/提示就地替换原文字；真实上传 + 入库；带 `?edit=<id>` 时进入编辑模式（预填、保留旧图、update 后跳详情） |
| 详情 `/item/[id]` | 服务端按 id 查 `Items`（`force-dynamic`）；返回按钮回到来源页（收藏/历史/首页）；1–3 张图横滑、价格、验货标签、卖家信息、可关闭信息卡、已售出禁用购买；底部收藏/立即购买（面板不含数量）/私信卖家 |
| 消息 `/messages` | **单页**会话列表 + 聊天记录 + 发送 + 手动刷新；无 Realtime；未读数按 `conversation_reads.last_read_at` 计算，列表与底部导航都显示红点，进入会话即清零 |
| 我的 `/me` | 真实档案（昵称/头像/认证/统计）；统计卡「我发布的 / 在售中 / 已售出 / 我买到的」各自跳独立页面（带 `?tab` 的页面不显示页签切换）；交易记录里商品被卖家标记已售后，买家可「确认收货」把订单置为 `done`；菜单：我的收藏、历史浏览、交易记录、认证信息、个人资料（保存后变「已保存」且禁用）、帮助（FAQ 直接展开）、设置 |
| 建档 `/onboarding` | 匿名登录后填写昵称，可选头像；支持 `?next=` 填完回到来源页。**浏览首页/详情不需要建档**，只有发布、消息、我的、收藏、下单、私信时才要求建档 |

聊天只做最小闭环：详情页点击按钮 → 查会话，没有就插入；新建会话时插入一条初始消息 → 跳转 `/messages`；双方通过刷新看到记录。

首页的搜索框、分类标签、楼栋筛选当前为 **mock 本地过滤**，不接数据库；真实搜索/分类仍是非目标。

详情页的“收藏 / 立即购买 / 私信卖家”已有本地交互（星标变黄、购买面板、聊天浮层），但仍未接收藏表、支付和数据库。

## 5. 设计规范（必须遵守）

- **布局**：移动优先；桌面居中手机壳 `mx-auto min-h-dvh w-full max-w-[430px] bg-white`；外背景浅灰。
- **主色**：`#4CAF50`；纯白 `#FFFFFF`。
- **价格**：红色 `#FF3B30`，大号粗体；`¥` 符号小一号。数据库用 `price_cents`（分），界面按元展示。
- **标签**：首页商品卡的“支持验货”用 16px 黑色文字 + 黄色高光条 `#FFE94A`（高度约为字号的 3/5，位于文字下部）；详情页的验货/认证标签和主按钮用浅绿 `#8BC34A` + 白字。
- **顶部渐变**：首页与详情页标题栏用亮浅绿渐变 `linear-gradient(180deg,#D9F5A6 0%,#FFFFFF 100%)`（首页收尾到 `#FDFEF8`）。
- **商品卡**：页面背景用浅灰 `#F4F5F1`，商品卡为纯白圆角卡；图片铺满卡片宽度，卡片与图片同宽，信息在图片下方；不加厚重阴影。
- **商品信息**：标题/描述使用常规字重（`font-normal`），只显示一行，超出省略；完整内容进入详情页查看。
- **列表**：`grid grid-cols-2 gap-3`，图片统一 `aspect-square object-cover`；**不用 CSS columns / 瀑布流**。
- **圆角**：用于卡片、图片、按钮、标签；卡片圆角保持轻量。
- **按钮**：主按钮绿底白字，整行或胶囊形；最小点击区 44px。
- **底部导航**：首页 / 消息 / 发布 / 我的；留出安全区，不遮挡内容。
- **字体**：系统字体栈（PingFang SC / Noto Sans SC / Segoe UI），不引入字体库。
- **认证标签**：
  - `profiles.is_verified` 默认 `true`。
  - “我的”页昵称旁显示绿色“已认证”。
  - 详情页卖家头像旁显示绿色“已通过校园网认证”。
  - UI 读取字段，不无条件写死；默认 true 使 MVP 效果等同硬编码。
  - 未来接校园认证时只替换该字段的数据来源，UI 不动。
- **文案**：简洁、口语化、面向同学；避免营销腔。

## 6. 信息架构

| 路由 | 说明 |
| --- | --- |
| `/` | 首页商品 Grid + 楼栋筛选 |
| `/publish` | 发布商品 |
| `/item/[id]` | 商品详情 |
| `/messages` | **唯一**消息页：会话列表 + 聊天记录 + 发送 + 手动刷新（列表与聊天在同一路由内切换视图） |
| `/me` | 我的 |
| `/me/posts` `/me/orders` `/me/verify` `/me/profile` `/me/help` `/me/settings` | 我的二级页：我的发布、交易记录、校园认证、个人资料、帮助与反馈、设置 |
| `/onboarding` | 首次昵称/头像建档 |

- 不创建 `/messages/[id]`，不在 URL 里做 conversation_id 路由过滤。
- 详情页和发布页隐藏底部导航；详情页底部为“聊一聊”操作栏。

## 7. 数据约定

### 表

- `profiles`：`id`（= `auth.uid()`）、`nickname`、`avatar_url`、`dorm_building`、`is_verified`（默认 true）、`created_at`。
- `Items`（商品表，PM 于 2026-11-29 定名，首字母大写，SQL 里需加引号）：`id`、`title`、`description`、`price_cents`、`images text[]`、`building`、`category`、`trade_method`、`supports_inspection`、`status`、`seller_id`（→ `profiles.id`）、`created_at`。
- `favorites`：`user_id`、`item_id`、`created_at`，主键 `(user_id, item_id)`。
- `orders`：`item_id`、`buyer_id`、`seller_id`、`price_cents`、`status`（`created`/`done`）、`created_at`；`unique(item_id, buyer_id)`。
- `conversations`：`product_id`、`buyer_id`、`seller_id`、`created_at`；`unique(product_id, buyer_id)`。
- `messages`：`id bigint`、`conversation_id`、`sender_id`、`content`、`created_at`。

### 硬性约定

- 价格存**分**（`price_cents`），不存浮点元。
- `Items.images` 存**最多 3 个完整的公开 URL**，不存相对路径；第一张为封面；图片桶为 `item_images`。
- `profiles.avatar_url` 也存完整公开 URL。
- 图片直接原图上传，不做压缩；单张 >5MB 时前端报错。
- 商品状态只有 `on_sale` 和 `sold`；不物理删除商品，只标记已售。
- 首页“支持验货”标签只在 `supports_inspection = true` 时展示；有些商品没有，取决于卖家选择。
- 详情页图片取 `Items.images` 前 3 张，横向滑动、不自动轮播。
- 详情页图片切换圆点只在信息卡关闭（大图模式）时显示，位置在图片底部；信息卡打开时看不到圆点。
- 楼栋存 `Items.building` 字符串，清单来自 `lib/constants.ts` 的 `BUILDINGS`（具体楼栋待 PM 提供）。
- 发布页“交易方式”存 `Items.trade_method`，选项为“支持宿舍楼下自提 / 支持校内当面交易”。
- 发布页“商品类型”存 `Items.category`，取自 `lib/constants.ts` 的 `CATEGORIES`（与首页 9 个分类同一份常量）。
- 首页查询：`select` + `eq('building', 楼栋)` + `order('created_at', desc)` + `limit(20)`；分类与搜索在已取回的 20 条里本地过滤。
- 不建 `last_message_*` 字段；消息页用 `select` 联表取会话与消息。
- 不写触发器、不写 RPC、不启用 Realtime。

## 8. 安全铁律

- 每张表必须启用 RLS，并配索引。
- `profiles`：登录用户可读；只能 insert/update 自己。
- `profiles`：公开可读（详情页联表显示卖家昵称/认证）；只有本人能 insert/update 自己的档案（`id = auth.uid()`）。
- `Items`：公开可读；insert 仅限 `authenticated`（匿名登录用户也是该角色）且 `seller_id = auth.uid()`；不开放删除。
- `conversations`：仅买卖双方可读；买家可 insert，但 `seller_id` 必须等于商品卖家，且不能和自己聊天。
- `messages`：仅会话参与者可读/发；`sender_id` 必须是本人。
- `service_role` key 绝不出现在客户端；只在本地脚本/服务端使用。
- 服务端鉴权只用 `getUser()`，不信任 `getSession()`。
- MVP 不接 Turnstile、不做限流、不用 Zod；依靠 RLS + 数据库约束保证数据不被跨用户篡改。
- `is_verified` 在 MVP 无触发器保护，UI 不提供编辑入口；未来真实认证必须走服务端。

## 9. 代码约定

- 默认使用 Server Components；`"use client"` 只放在需要交互的叶子组件（筛选、上传、聊天、表单）。
- Supabase 客户端：
  - 浏览器：`lib/supabase.ts`，模块级单例（已实现）；环境变量缺失时导出 `null`，页面展示“未配置”提示而不是崩溃。
  - 服务端：`lib/supabase/server.ts`，每请求创建，cookies 用 `getAll/setAll`。
  - 会话刷新：`proxy.ts`（Next 16；旧版本为 `middleware.ts`）。
- `types/database.ts` 由 Supabase CLI 生成，禁止手改。
- 表单只用 HTML 原生校验（`required`、`maxLength`、`type=number` 等）+ 简单手动检查；不引入 Zod。
- 禁用 `any`；查询返回值用生成类型。
- 每个页面都要有加载态、空态、错误态。
- 移动端按 375px 宽度自测，不能横向滚动。
- 不引入过度抽象；MVP 优先可读、可改、能跑通。

## 10. 常用命令

```bash
npm run dev            # 本地开发，监听 0.0.0.0:3000（手机同 Wi-Fi 可用局域网 IP 访问）
npm run build          # 生产构建
npm run lint           # ESLint（当前 0 error / 19 warning）
npx tsc --noEmit       # 类型检查
npm run test:rls       # RLS 反例测试（直连真实 Supabase）
npm run test:ui        # 375px / 430px 回流检查（需 dev server 与本机 Edge）
npm test               # 两套一起跑；结束会打印测试数据清理 SQL
```

> 未配置本地 Supabase CLI（`supabase db reset` / `gen types` 暂时用不了），数据库变更通过 `supabase/migrations/` 在 Dashboard SQL Editor 手动执行。

环境变量：

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

- Supabase Dashboard 需开启 Anonymous Sign-ins。
- `.env.local` 不入库。

## 11. 非目标（不要实现）

搜索、分类体系、收藏、支付、订单、管理员后台、真实校园认证、Realtime/WebSocket、自动轮询、未读红点/已读回执、消息推送、评论/评分、商品编辑、商品物理删除、图片压缩、超过 3 张图、瀑布流、无限滚动、Turnstile、限流、Zod、RPC、数据库触发器、`/messages/[id]` 独立聊天路由。

## 12. 完成定义

- 匿名进入后可浏览首页、按楼栋筛选、看到 20 条以内的商品。
- 能发布最多 3 张图、价格、楼栋、验货开关的商品。
- 详情页能看到卖家认证标签，并能发起聊天、插入初始消息。
- 双方在 `/messages` 能看到记录、发送消息、手动刷新后看到新消息。
- “我的”页能看到认证标签、我的发布，并标记已售。
- RLS 反例测试通过：A 不能改 B 的商品，非参与者不能读会话/消息。
- 375px 手机宽度与桌面居中手机壳均正常。

## 13. 标准文件路径与开发日志

### 13.1 标准文件路径

| 路径 | 用途 | 维护说明 |
| --- | --- | --- |
| `CLAUDE.md` | 全局记忆 | 范围/规范变化时先改这里 |
| `docs/开发计划.md` | 产品范围、表结构、依赖、开发顺序 | 与最新 PM 决策同步 |
| `docs/开发日志/YYYY-MM-DD.md` | 每日完成、待办、风险、决策 | 一天一个文件，自动创建、Claude 维护 |
| `docs/开发日志/_模板.md` | 开发日志模板 | 不要删除；Hook 依赖它 |
| `app/` | Next.js 路由 | 首页、详情、发布、消息、我的已创建；onboarding 后续 |
| `components/` | 页面组件 | 详情页在 `components/item`，底部导航在 `components/layout/BottomNav.tsx`；首页与发布页当前内联 |
| `public/images/` | 商品图/SVG 占位图 | 替换真实商品图时放这里 |
| `lib/mock-conversations.ts` | 消息页 mock 会话与初始消息 | 接 Supabase 后替换或删除 |
| `lib/unread-store.ts` | 已读会话集合 + 未读总数（导航与列表共用，写 sessionStorage） | 接 Supabase 后改由已读状态驱动 |
| `lib/mock-profile.ts` | 只剩 `FAQ` 常量（帮助页用） | 已不涉及用户数据 |
| `README.md` | 启动/环境变量/迁移顺序/部署说明 | 与实现同步维护 |
| `eslint.config.mjs` | ESLint flat config | `react-hooks/set-state-in-effect` 降为 warning |
| `lib/supabase.ts` | 浏览器 Supabase 单例 + 表名/桶名常量 | 已实现 |
| `lib/auth.tsx` | 匿名登录 + 档案上下文（`useAuth`），无档案自动跳 `/onboarding` | 已实现 |
| `lib/chat.ts` | 会话查/建、消息读取与发送、时间格式化 | 已实现 |
| `components/ui/FallbackImage.tsx` | 图片加载失败自动回落占位图 | 列表/详情/消息都用它渲染商品图 |
| `lib/unread.ts` | 未读计算（`conversation_reads`）与已读标记 | `markConversationRead` 会广播 `unread:changed` 事件刷新导航红点 |
| `app/onboarding/page.tsx` | 昵称建档页 | 已实现 |
| `lib/constants.ts` | `BUILDINGS` / `CATEGORIES` | 已实现 |
| `supabase/migrations/` | 数据库迁移（`Items` 表 + `item_images` 桶） | 已有一条迁移；只增不改 |
| `lib/supabase/server.ts` | 服务端每请求客户端 | 计划中 |
| `types/database.ts` | Supabase 生成类型 | 自动生成，禁止手改 |
| `proxy.ts` | 会话刷新 | Next 16；旧版为 `middleware.ts` |
| `scripts/seed.ts` | 本地种子数据 | 仅使用 `service_role` |
| `.env.local` | 本地环境变量 | 不入库 |

> `app/`、`components/`、`lib/`、`supabase/migrations/`、`public/images/` 已创建；`lib/supabase/server.ts`、`types/`、`scripts/` 尚未创建，属于后续阶段产物；创建后以本表为准。首页、详情页、发布页已接 Supabase；消息页、我的页仍在用 mock。`lib/mock-products.ts` 已删除，商品数据唯一来源是 `Items` 表。

### 13.2 开发日志工作说明

- **一天一个文件**：`docs/开发日志/YYYY-MM-DD.md`，按本地日期命名；不按会话拆分。
- **自动创建**：`.claude/settings.local.json` 的 `SessionStart` Hook 会从 `_模板.md` 复制当天日志；已存在时绝不覆盖。Hook 只负责建文件，内容由 Claude 按本节维护。
- **开始开发**：先读当天日志，确认待办；如果当天文件不存在，从模板手动创建。
- **结束会话前必须更新**：记录今日完成、待办、风险/阻塞、关键决策、关联文件/提交。不要等用户提醒。
- **完成项**：写入“今日完成”，并从“待办”移除，避免同一事项重复出现。
- **未完成项**：保留在“待办”，用 `- [ ]`；次日复制到新一天日志并继续跟踪。
- **风险/阻塞**：写清楚卡点、需要谁提供什么；不要只留在对话里。
- **关键决策**：只记会影响后续开发的决策，附一句原因；与 `CLAUDE.md` 冲突时以 `CLAUDE.md` 或最新 PM 决策为准。
- **日志纪律**：只写事实，不写空话；不粘贴大段代码；不写密钥、token、个人隐私。
- **无开发活动**：保留当天文件并注明“无开发活动”，不要删除。
- **故障兜底**：Hook 未创建文件时，手动执行 `cp docs/开发日志/_模板.md "docs/开发日志/$(date +%F).md"`，再把标题里的 `YYYY-MM-DD` 改成当天日期。
- **共享范围**：`docs/开发日志/` 和模板随仓库共享；Hook 在 `.claude/settings.local.json`，仅本机生效，换机器需重新配置。

## 14. 文档

- 开发计划与 Supabase 表结构：[docs/开发计划.md](docs/开发计划.md)
- 每日开发日志目录：[docs/开发日志/](docs/开发日志/)
- 日志模板：[docs/开发日志/_模板.md](docs/开发日志/_模板.md)
