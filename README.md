# 丽院小集市

校园二手交易平台 MVP。移动端优先的 Web 应用，桌面端显示为居中的手机宽度容器。

## 技术栈

- Next.js 16（App Router）+ TypeScript + Tailwind CSS v4
- Supabase：Postgres + RLS、Storage、匿名登录（Anonymous Sign-in）
- 无 Realtime、无 RPC、无触发器、无状态管理库、无 UI 组件库

## 功能范围

| 路由 | 说明 |
| --- | --- |
| `/` | 首页：按楼栋筛选 + 分类 + 搜索（本地过滤），只显示在售商品 |
| `/publish` | 发布：最多 3 张图、价格、标题、描述、类型、楼栋、交易方式、验货开关 |
| `/item/[id]` | 详情：多图横滑、收藏、立即购买、私信卖家；已售出会禁用购买 |
| `/messages` | 会话列表 + 聊天面板（手动刷新，不实时） |
| `/me` | 我的：档案、统计、我的收藏、我发布的闲置、交易记录、认证信息、资料、帮助、设置 |
| `/onboarding` | 首次进入填写昵称建档 |

## 本地启动

```bash
npm install
cp .env.example .env.local   # 填入 Supabase 项目的 URL 和 anon key
npm run dev                  # http://localhost:3000
```

环境变量（`.env.local`，不入库）：

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon / publishable key>
```

> URL 只写到 `https://xxx.supabase.co`，不要带 `/rest/v1`；supabase-js 会自己拼接。

## 数据库

在 Supabase SQL Editor 里按顺序执行 `supabase/migrations/` 下的脚本（只需执行一次，脚本基本幂等）：

1. `20261129000000_items.sql` — `Items` 表 + `item_images` 桶（含 `DROP TABLE`，会清空商品）
2. `20261129000100_profiles.sql` — `profiles`、`Items.seller_id`、收紧写入策略
3. `20261129000200_messages.sql` — `conversations`、`messages`
4. `20261129000300_item_status.sql` — 允许卖家更新自己的商品状态
5. `20261129000400_favorites_orders_avatars.sql` — `favorites`、`orders`、`avatars` 桶

另外需在 **Authentication → Sign In / Providers** 打开 **Anonymous sign-ins**。

## 常用脚本

```bash
npm run dev      # 本地开发
npm run build    # 生产构建
npm run lint     # ESLint（0 error，剩余为 <img> / setState-in-effect 警告）
npx tsc --noEmit # 类型检查
```

## 目录

```
app/            页面路由（/、publish、item/[id]、messages、me/*、onboarding）
components/     详情页与公共布局（BottomNav、PageHeader）
lib/            supabase 单例、auth 上下文、chat 封装、常量
supabase/       数据库迁移
docs/           开发计划与每日开发日志
public/images/  SVG 占位图
```

## 部署

### 方案 A：Zeabur（国内访问更稳，推荐）

1. 打开 zeabur.com，用 GitHub 登录
2. **Create Project** → 选区域（香港 / 东京）
3. **Add Service → Git → 选择本仓库**
4. Zeabur 会自动识别 Next.js；如未识别，构建命令填 `npm run build`，启动命令填 `npm start`
5. 在服务的 **Environment Variables** 里添加：
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
6. **Networking → Generate Domain**，拿到 `https://xxx.zeabur.app`
7. 用手机流量打开验证能否访问

### 方案 B：Vercel

1. 导入 GitHub 仓库
2. 配置上面两个环境变量
3. Deploy

> `*.vercel.app` 在国内存在 DNS 污染，分享给同学前建议绑定自定义域名；Zeabur 默认域名通常可直接访问，但仍建议实测。

## 已知限制

- 聊天不实时，需手动刷新
- 未读红点、订单状态流转（确认收货）、支付均为 MVP 非目标
- 下单后商品不会自动变已售，需要卖家在「我发布的闲置」手动标记
- 图片不压缩，单张限制 5MB
