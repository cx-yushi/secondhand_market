# 测试说明

两套冒烟测试，都是纯 Node 脚本，跑在真实 Supabase 项目上。

## 前置条件

- 根目录有 `.env.local`（`NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`）
- `npm install`
- UI 测试额外需要：本机安装 Microsoft Edge，且 `npm run dev` 已在 `http://localhost:3000` 运行
  （可用 `SITE_URL=https://你的域名 npm run test:ui` 指向线上环境）

## 运行

```bash
npm run test:rls   # RLS 反例：路人读不到/改不了别人的会话、消息、商品
npm run test:ui    # 375px / 430px 回流检查：7 个页面无横向溢出
npm test           # 两个都跑
```

## 注意

- 每次运行都会创建临时账号和数据（匿名 key 没有删除权限），**脚本结束会打印清理 SQL**，请到 Supabase SQL Editor 执行。
- 测试依赖真实网络访问 Supabase，网络不稳时脚本会自动重试 3 次。
