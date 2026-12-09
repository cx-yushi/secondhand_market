/**
 * UI 回流检查：在 375px（iPhone SE 宽度）与 430px 下检查关键页面是否横向溢出。
 * 用法：node tests/ui.mjs   （需要 dev server 已在 http://localhost:3000 运行）
 *
 * 依赖本机安装的 Microsoft Edge（playwright-core 的 channel: "msedge"）。
 * 测试会新建 1 个匿名账号与 1 件商品，结束时会打印清理 SQL。
 */
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((line) => line.includes("="))
    .map((line) => {
      const i = line.indexOf("=");
      return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
    }),
);

const URL_BASE = env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SITE = process.env.SITE_URL ?? "http://localhost:3000";

if (!URL_BASE || !KEY) {
  console.error("缺少 Supabase 环境变量");
  process.exit(1);
}

async function withRetry(fn, attempts = 3) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 800));
    }
  }
  throw lastError;
}

async function signup() {
  const res = await withRetry(() =>
    fetch(`${URL_BASE}/auth/v1/signup`, {
      method: "POST",
      headers: { apikey: KEY, "Content-Type": "application/json" },
      body: "{}",
    }),
  );
  if (!res.ok) throw new Error(`signup failed: ${res.status}`);
  return res.json();
}

const session = await signup();
const auth = {
  apikey: KEY,
  Authorization: `Bearer ${session.access_token}`,
  "Content-Type": "application/json",
};

await withRetry(() =>
  fetch(`${URL_BASE}/rest/v1/profiles`, {
    method: "POST",
    headers: { ...auth, Prefer: "return=minimal" },
    body: JSON.stringify({ id: session.user.id, nickname: "ui测试用户" }),
  }),
);

const itemRes = await withRetry(() =>
  fetch(`${URL_BASE}/rest/v1/Items`, {
    method: "POST",
    headers: { ...auth, Prefer: "return=representation" },
    body: JSON.stringify({
      seller_id: session.user.id,
      title: "UI 回流测试商品 标题稍微长一点看看会不会撑破卡片",
      price_cents: 1999,
      building: "5号楼",
      category: "教材书",
    }),
  }),
);
const item = (await itemRes.json())[0];

const browser = await chromium.launch({ channel: "msedge" });
const failures = [];
const rows = [];

for (const width of [375, 430]) {
  const height = width === 375 ? 812 : 932;
  const ctx = await browser.newContext({ viewport: { width, height } });
  await ctx.route("**/auth/v1/signup", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(session),
    }),
  );
  const page = await ctx.newPage();

  const pages = [
    { name: "首页", path: "/", waitFor: "丽院小集市" },
    { name: "发布页", path: "/publish", waitFor: "发布闲置" },
    { name: "详情页", path: `/item/${item.id}`, waitFor: "商品详情" },
    { name: "消息页", path: "/messages", waitFor: "消息" },
    { name: "我的", path: "/me", waitFor: "我的" },
    { name: "历史浏览", path: "/me/history", waitFor: "历史浏览" },
    { name: "个人资料", path: "/me/profile", waitFor: "个人资料" },
  ];

  for (const target of pages) {
    await page.goto(`${SITE}${target.path}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1200);

    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));

    const overflow = metrics.scrollWidth - metrics.clientWidth;
    rows.push({ width, page: target.name, overflow });
    if (overflow > 1) {
      failures.push({
        width,
        page: target.name,
        overflow,
        scrollWidth: metrics.scrollWidth,
        clientWidth: metrics.clientWidth,
      });
      await page.screenshot({
        path: `tests/overflow-${target.name}-${width}.png`,
      });
    }
  }

  await ctx.close();
}

await browser.close();

console.log(JSON.stringify({ checked: rows, failures }, null, 2));
console.log(`
清理 SQL（匿名 key 无删除权限，请在 Supabase SQL Editor 执行）：
delete from public."Items" where id = ${item.id};
delete from public.profiles where id = '${session.user.id}';
`);

process.exit(failures.length === 0 ? 0 : 1);
