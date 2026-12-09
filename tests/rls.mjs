/**
 * RLS 反例测试：验证「别人改不了你的数据、非参与者看不到你的会话」。
 * 用法：node tests/rls.mjs   （需要根目录 .env.local 里有 Supabase 配置）
 *
 * 测试会新建 3 个匿名账号和 1 件商品 / 1 个会话 / 1 条消息，
 * 跑完会在末尾打印清理 SQL（匿名 key 没有删除权限，需要手动执行）。
 */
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

if (!URL_BASE || !KEY) {
  console.error("缺少 NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY");
  process.exit(1);
}

// 网络偶发超时（尤其是到 Cloudflare 节点），统一重试 3 次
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

function auth(session, extra = {}) {
  return {
    apikey: KEY,
    Authorization: `Bearer ${session.access_token}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

async function rest(path, session, init = {}) {
  const res = await withRetry(() =>
    fetch(`${URL_BASE}/rest/v1/${path}`, {
      ...init,
      headers: { ...auth(session), ...(init.headers ?? {}) },
    }),
  );
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: res.status, body };
}

const results = [];
function check(name, pass, detail) {
  results.push({ name, pass, detail });
}

const seller = await signup();
const buyer = await signup();
const stranger = await signup();

for (const [session, nickname] of [
  [seller, "rls测试卖家"],
  [buyer, "rls测试买家"],
  [stranger, "rls测试路人"],
]) {
  await rest("profiles", session, {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ id: session.user.id, nickname }),
  });
}

const itemRes = await rest("Items", seller, {
  method: "POST",
  headers: { Prefer: "return=representation" },
  body: JSON.stringify({
    seller_id: seller.user.id,
    title: "rls测试商品",
    price_cents: 100,
    building: "5号楼",
    category: "教材书",
  }),
});
const item = Array.isArray(itemRes.body) ? itemRes.body[0] : null;
if (!item) {
  console.error("商品创建失败", itemRes);
  process.exit(1);
}

const convRes = await rest("conversations", buyer, {
  method: "POST",
  headers: { Prefer: "return=representation" },
  body: JSON.stringify({
    product_id: item.id,
    buyer_id: buyer.user.id,
    seller_id: seller.user.id,
  }),
});
const conversation = Array.isArray(convRes.body) ? convRes.body[0] : null;
if (!conversation) {
  console.error("会话创建失败", convRes);
  process.exit(1);
}

const messageRes = await rest("messages", buyer, {
  method: "POST",
  headers: { Prefer: "return=representation" },
  body: JSON.stringify({
    conversation_id: conversation.id,
    sender_id: buyer.user.id,
    content: "rls 测试消息",
  }),
});
check("买家能在自己的会话里发消息", Boolean(messageRes.body?.[0]?.id), {
  status: messageRes.status,
});

// 1. 路人看不到别人的会话
const strangerConversations = await rest(
  `conversations?select=id&id=eq.${conversation.id}`,
  stranger,
);
check(
  "路人读不到别人的会话",
  Array.isArray(strangerConversations.body) &&
    strangerConversations.body.length === 0,
  { status: strangerConversations.status, rows: strangerConversations.body },
);

// 2. 路人看不到别人的消息
const strangerMessages = await rest(
  `messages?select=id&conversation_id=eq.${conversation.id}`,
  stranger,
);
check(
  "路人读不到别人会话里的消息",
  Array.isArray(strangerMessages.body) && strangerMessages.body.length === 0,
  { status: strangerMessages.status, rows: strangerMessages.body },
);

// 3. 路人不能往别人的会话里发消息
const strangerSend = await rest("messages", stranger, {
  method: "POST",
  body: JSON.stringify({
    conversation_id: conversation.id,
    sender_id: stranger.user.id,
    content: "路人插话",
  }),
});
check(
  "路人不能往别人的会话发消息",
  strangerSend.status >= 400 || strangerSend.body?.length === 0,
  { status: strangerSend.status, body: strangerSend.body },
);

// 4. 买家改不了卖家的商品
const buyerPatch = await rest(`Items?id=eq.${item.id}`, buyer, {
  method: "PATCH",
  headers: { Prefer: "return=representation" },
  body: JSON.stringify({ status: "sold" }),
});
check(
  "买家改不了卖家的商品状态",
  Array.isArray(buyerPatch.body) && buyerPatch.body.length === 0,
  { status: buyerPatch.status, rows: buyerPatch.body },
);

// 5. 路人不能以别人身份建会话（seller 必须等于商品卖家、buyer 必须是本人）
const spoofConversation = await rest("conversations", stranger, {
  method: "POST",
  body: JSON.stringify({
    product_id: item.id,
    buyer_id: seller.user.id,
    seller_id: seller.user.id,
  }),
});
check(
  "路人不能冒用别人的 buyer_id 建会话",
  spoofConversation.status >= 400,
  { status: spoofConversation.status, body: spoofConversation.body },
);

// 6. 路人不能改买家发过的消息
const strangerPatchMessage = await rest(
  `messages?id=eq.${messageRes.body?.[0]?.id}`,
  stranger,
  {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ content: "被篡改" }),
  },
);
// 没有 UPDATE 授权时会被直接拒绝（403），有授权但被策略拦下则返回空行，两种都算安全
check(
  "路人改不了别人的消息",
  strangerPatchMessage.status >= 400 ||
    (Array.isArray(strangerPatchMessage.body) &&
      strangerPatchMessage.body.length === 0),
  { status: strangerPatchMessage.status, rows: strangerPatchMessage.body },
);

const failed = results.filter((r) => !r.pass);
console.log(JSON.stringify({ results, failed: failed.length }, null, 2));

console.log(`
清理 SQL（匿名 key 无删除权限，请在 Supabase SQL Editor 执行）：
delete from public."Items" where id = ${item.id};
delete from public.profiles where id in (
  '${seller.user.id}',
  '${buyer.user.id}',
  '${stranger.user.id}'
);
`);

process.exit(failed.length === 0 ? 0 : 1);
