"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

import PageHeader from "@/components/layout/PageHeader";
import FallbackImage from "@/components/ui/FallbackImage";
import { useAuth } from "@/lib/auth";
import { ITEMS_TABLE, SUPABASE_CONFIG_ERROR, supabase } from "@/lib/supabase";

type MyItem = {
  id: number;
  title: string;
  price_cents: number;
  images: string[] | null;
  status: string | null;
  created_at: string;
};

type Tab = "all" | "on_sale" | "sold";

const TITLES: Record<Tab, string> = {
  all: "我发布的闲置",
  on_sale: "在售中",
  sold: "已售出",
};

function formatDate(iso: string) {
  const date = new Date(iso);
  return `${date.getMonth() + 1}-${date.getDate()}`;
}

export default function MyPostsPage() {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<MyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadItems = useCallback(async () => {
    if (!user) return;

    const client = supabase;
    if (!client) {
      setError(SUPABASE_CONFIG_ERROR);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const { data, error: queryError } = await client
      .from(ITEMS_TABLE)
      .select("id, title, price_cents, images, status, created_at")
      .eq("seller_id", user.id)
      .order("created_at", { ascending: false });

    if (queryError) {
      setError(`加载失败：${queryError.message}`);
      setItems([]);
    } else {
      setItems((data ?? []) as MyItem[]);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (!authLoading) void loadItems();
  }, [authLoading, loadItems]);

  // 从「我的」页统计卡跳进来时带 ?tab=sold 之类，页面只展示对应状态，不再提供页签切换
  useEffect(() => {
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (tabParam === "sold" || tabParam === "on_sale") {
      setTab(tabParam);
    }
  }, []);

  const list = useMemo(() => {
    if (tab === "all") return items;
    return items.filter((item) => (item.status ?? "on_sale") === tab);
  }, [items, tab]);

  async function toggleStatus(item: MyItem) {
    const client = supabase;
    if (!client || updatingId) return;

    const nextStatus = (item.status ?? "on_sale") === "on_sale" ? "sold" : "on_sale";
    setUpdatingId(item.id);

    const { data: updated, error: updateError } = await client
      .from(ITEMS_TABLE)
      .update({ status: nextStatus })
      .eq("id", item.id)
      .select("id");

    if (updateError) {
      setError(`更新失败：${updateError.message}`);
    } else if (!updated || updated.length === 0) {
      // RLS 拦掉时 PostgREST 返回空数组，不会抛 error，这里显式当作失败
      setError("更新失败：没有权限修改这条商品（请确认商品属于当前账号）");
    } else {
      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, status: nextStatus } : row,
        ),
      );
    }

    setUpdatingId(null);
  }

  return (
    <main className="min-h-dvh bg-[#F4F5F1] pb-10">
      <PageHeader title={TITLES[tab]} />

      <div className="px-4 pt-4">
        {error ? (
          <p className="mt-6 text-center text-[13px] leading-5 text-[#C2554A]">
            {error}
          </p>
        ) : loading ? (
          <div className="mt-3 space-y-3">
            {[0, 1].map((key) => (
              <div
                key={key}
                className="h-[124px] animate-pulse rounded-2xl bg-white"
              />
            ))}
          </div>
        ) : list.length > 0 ? (
          <ul className="mt-3 space-y-3">
            {list.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl bg-white p-3 shadow-[0_2px_10px_rgba(31,41,55,0.04)]"
              >
                <Link href={`/item/${item.id}`} className="flex gap-3">
                  <FallbackImage
                    src={item.images?.[0]}
                    alt={item.title}
                    className="h-[76px] w-[76px] shrink-0 rounded-xl object-cover"
                  />

                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[15px] leading-5 text-[#1F2937]">
                      {item.title}
                    </p>
                    <p className="mt-1 flex items-baseline text-price">
                      <span className="text-[12px] font-bold">¥</span>
                      <span className="text-[20px] font-bold tracking-tight">
                        {item.price_cents / 100}
                      </span>
                    </p>
                    <p className="mt-1 text-[11px] text-[#A6AEA6]">
                      发布于 {formatDate(item.created_at)}
                    </p>
                  </div>
                </Link>

                <div className="mt-3 flex items-center justify-between border-t border-[#F0F2EE] pt-3">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-medium ${
                      (item.status ?? "on_sale") === "on_sale"
                        ? "bg-[#EAF7E6] text-[#2F6B34]"
                        : "bg-[#F1F2EF] text-[#8A928A]"
                    }`}
                  >
                    {(item.status ?? "on_sale") === "on_sale"
                      ? "在售中"
                      : "已售出"}
                  </span>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/publish?edit=${item.id}`}
                      className="flex h-8 items-center rounded-full border border-[#E3E7E0] px-3.5 text-[13px] font-medium text-[#5B6573]"
                    >
                      编辑
                    </Link>
                    <button
                      type="button"
                      onClick={() => void toggleStatus(item)}
                      disabled={updatingId === item.id}
                      className={`h-8 rounded-full px-3.5 text-[13px] font-medium disabled:opacity-60 ${
                        (item.status ?? "on_sale") === "on_sale"
                          ? "bg-[#F5F6F3] text-[#5B6573]"
                          : "bg-[#EAF7E6] text-[#2F6B34]"
                      }`}
                    >
                      {updatingId === item.id
                        ? "更新中…"
                        : (item.status ?? "on_sale") === "on_sale"
                          ? "标记已售"
                          : "重新上架"}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-24 text-center">
            <p className="text-[14px] font-medium text-[#7B857B]">
              {tab === "sold"
                ? "还没有已售的闲置"
                : tab === "on_sale"
                  ? "还没有在售的闲置"
                  : "还没有发布过闲置"}
            </p>
            <Link
              href="/publish"
              className="mt-4 inline-block h-9 rounded-full bg-[#3DCF7E] px-4 text-[13px] font-medium leading-9 text-white"
            >
              去发布
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
