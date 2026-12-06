"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import PageHeader from "@/components/layout/PageHeader";
import FallbackImage from "@/components/ui/FallbackImage";
import { useAuth } from "@/lib/auth";
import { ORDERS_TABLE, SUPABASE_CONFIG_ERROR, supabase } from "@/lib/supabase";

type OrderRow = {
  id: number;
  item_id: number;
  price_cents: number;
  status: string;
  created_at: string;
  item: {
    id: number;
    title: string;
    images: string[] | null;
    status: string | null;
  } | null;
  buyer: { id: string; nickname: string } | null;
  seller: { id: string; nickname: string } | null;
};

type Tab = "bought" | "sold";

const TABS: { key: Tab; label: string }[] = [
  { key: "bought", label: "我买到的" },
  { key: "sold", label: "我卖出的" },
];

function formatDate(iso: string) {
  const date = new Date(iso);
  return `${date.getMonth() + 1}-${date.getDate()}`;
}

export default function OrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<Tab>("bought");
  const [lockedTab, setLockedTab] = useState(false);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmingId, setConfirmingId] = useState<number | null>(null);

  const loadOrders = useCallback(async () => {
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
      .from(ORDERS_TABLE)
      .select(
        `id, item_id, price_cents, status, created_at,
         item:Items!orders_item_id_fkey(id, title, images, status),
         buyer:profiles!orders_buyer_id_fkey(id, nickname),
         seller:profiles!orders_seller_id_fkey(id, nickname)`,
      )
      .eq(tab === "bought" ? "buyer_id" : "seller_id", user.id)
      .order("created_at", { ascending: false });

    if (queryError) {
      setError(`加载失败：${queryError.message}`);
      setOrders([]);
    } else {
      setOrders((data ?? []) as unknown as OrderRow[]);
    }
    setLoading(false);
  }, [user, tab]);

  useEffect(() => {
    if (!authLoading) void loadOrders();
  }, [authLoading, loadOrders]);

  async function confirmOrder(order: OrderRow) {
    const client = supabase;
    if (!client || confirmingId) return;

    setConfirmingId(order.id);

    const { data: updated, error: updateError } = await client
      .from(ORDERS_TABLE)
      .update({ status: "done" })
      .eq("id", order.id)
      .select("id");

    if (updateError || !updated || updated.length === 0) {
      setError(
        updateError
          ? `确认收货失败：${updateError.message}`
          : "确认收货失败：没有权限更新这条订单",
      );
    } else {
      setOrders((prev) =>
        prev.map((row) =>
          row.id === order.id ? { ...row, status: "done" } : row,
        ),
      );
    }

    setConfirmingId(null);
  }

  // 从「我的」页统计卡跳进来时带 ?tab=bought / ?tab=sold
  useEffect(() => {
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (tabParam === "bought" || tabParam === "sold") {
      setTab(tabParam);
      setLockedTab(true);
    }
  }, []);

  return (
    <main className="min-h-dvh bg-[#F4F5F1] pb-10">
      <PageHeader
        title={lockedTab ? (tab === "bought" ? "我买到的" : "我卖出的") : "交易记录"}
      />

      <div className="px-4 pt-4">
        {lockedTab ? null : (
          <div className="flex gap-2">
            {TABS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                aria-pressed={tab === item.key}
                className={`h-9 rounded-full px-4 text-[14px] transition-colors ${
                  tab === item.key
                    ? "bg-[#3DCF7E] font-semibold text-white"
                    : "bg-white text-[#5B6573]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        {error ? (
          <p className="mt-8 text-center text-[13px] leading-5 text-[#C2554A]">
            {error}
          </p>
        ) : loading ? (
          <div className="mt-3 h-20 animate-pulse rounded-2xl bg-white" />
        ) : orders.length > 0 ? (
          <ul className="mt-3 space-y-3">
            {orders.map((order) => (
              <li
                key={order.id}
                className="rounded-2xl bg-white p-3 shadow-[0_2px_10px_rgba(31,41,55,0.04)]"
              >
                <Link
                  href={`/item/${order.item_id}`}
                  className="flex items-center gap-3"
                >
                  <FallbackImage
                    src={order.item?.images?.[0]}
                    alt={order.item?.title ?? "商品"}
                    className="h-14 w-14 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] text-[#1F2937]">
                      {order.item?.title ?? "商品已删除"}
                    </p>
                    <p className="mt-1 text-[11px] text-[#A6AEA6]">
                      {formatDate(order.created_at)} ·{" "}
                      {tab === "bought"
                        ? `卖家 ${order.seller?.nickname ?? "同学"}`
                        : `买家 ${order.buyer?.nickname ?? "同学"}`}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="flex items-baseline justify-end text-price">
                      <span className="text-[11px] font-bold">¥</span>
                      <span className="text-[18px] font-bold tracking-tight">
                        {order.price_cents / 100}
                      </span>
                    </p>
                    <span
                      className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        order.status === "done" || order.item?.status === "sold"
                          ? "bg-[#EAF7E6] text-[#2F6B34]"
                          : "bg-[#FFF4E2] text-[#B07A2F]"
                      }`}
                    >
                      {order.status === "done" || order.item?.status === "sold"
                        ? "完成交易"
                        : "待自提"}
                    </span>
                  </div>
                </Link>

                {tab === "bought" &&
                order.item?.status === "sold" &&
                order.status !== "done" ? (
                  <div className="mt-2 flex items-center justify-between border-t border-[#F0F2EE] pt-2">
                    <span className="text-[11px] text-[#A6AEA6]">
                      卖家已标记售出，收到货后请确认
                    </span>
                    <button
                      type="button"
                      onClick={() => void confirmOrder(order)}
                      disabled={confirmingId === order.id}
                      className="h-8 rounded-full bg-[#3DCF7E] px-3.5 text-[13px] font-medium text-white disabled:opacity-60"
                    >
                      {confirmingId === order.id ? "提交中…" : "确认收货"}
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-24 text-center">
            <p className="text-[14px] font-medium text-[#7B857B]">暂无记录</p>
            <p className="mt-1 text-[12px] text-[#A6AEA6]">
              {tab === "bought"
                ? "在商品详情页点「立即购买」会生成记录"
                : "有同学下单后会出现在这里"}
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
