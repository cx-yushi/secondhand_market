import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

const REQUEST_TIMEOUT_MS = 15000;

/**
 * 浏览器端 Supabase 单例。
 * 环境变量缺失时为 null，页面据此展示“未配置”提示，避免构建/首屏直接崩溃。
 * 所有请求带 15 秒超时：网络被拦/不可达时会快速失败并显示错误，而不是无限骨架。
 */
export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey, {
        global: {
          fetch: (input, init) =>
            fetch(input, {
              ...init,
              signal: init?.signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            }),
        },
      })
    : null;

export const SUPABASE_CONFIG_ERROR =
  "尚未配置 Supabase：请在 .env.local 填写 NEXT_PUBLIC_SUPABASE_URL 和 NEXT_PUBLIC_SUPABASE_ANON_KEY";

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new Error(SUPABASE_CONFIG_ERROR);
  return supabase;
}

export const ITEMS_TABLE = "Items";
export const ITEM_IMAGES_BUCKET = "item_images";
export const PROFILES_TABLE = "profiles";
export const CONVERSATIONS_TABLE = "conversations";
export const MESSAGES_TABLE = "messages";
export const FAVORITES_TABLE = "favorites";
export const ORDERS_TABLE = "orders";
export const ITEM_VIEWS_TABLE = "item_views";
export const CONVERSATION_READS_TABLE = "conversation_reads";
export const AVATARS_BUCKET = "avatars";
