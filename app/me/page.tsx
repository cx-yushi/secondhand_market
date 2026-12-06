"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  Heart,
  History,
  IdCard,
  RefreshCw,
  Settings,
  ShieldCheck,
  CircleHelp,
} from "lucide-react";

import BottomNav from "@/components/layout/BottomNav";
import { useAuth } from "@/lib/auth";
import { CONVERSATIONS_TABLE, ITEMS_TABLE, supabase } from "@/lib/supabase";

const MENU = [
  { label: "我的收藏", href: "/me/favorites", icon: Heart },
  { label: "历史浏览", href: "/me/history", icon: History },
  { label: "交易记录", href: "/me/orders", icon: RefreshCw },
  { label: "校园认证信息", href: "/me/verify", icon: ShieldCheck },
  { label: "个人资料", href: "/me/profile", icon: IdCard },
  { label: "帮助与反馈", href: "/me/help", icon: CircleHelp },
  { label: "设置", href: "/me/settings", icon: Settings },
];

type Counts = {
  total: number;
  onSale: number;
  sold: number;
};

export default function MePage() {
  const { user, profile, loading } = useAuth();
  const [counts, setCounts] = useState<Counts | null>(null);
  const [receivedChats, setReceivedChats] = useState(0);

  useEffect(() => {
    if (!user) return;

    const client = supabase;
    if (!client) return;

    let active = true;

    async function loadCounts(userId: string) {
      const [itemsResult, chatsResult] = await Promise.all([
        client!
          .from(ITEMS_TABLE)
          .select("id, status")
          .eq("seller_id", userId),
        client!
          .from(CONVERSATIONS_TABLE)
          .select("id", { count: "exact", head: true })
          .eq("seller_id", userId),
      ]);

      if (!active) return;

      const rows = (itemsResult.data ?? []) as {
        id: number;
        status: string | null;
      }[];

      setCounts({
        total: rows.length,
        onSale: rows.filter((row) => (row.status ?? "on_sale") === "on_sale")
          .length,
        sold: rows.filter((row) => row.status === "sold").length,
      });
      setReceivedChats(chatsResult.count ?? 0);
    }

    void loadCounts(user.id);

    return () => {
      active = false;
    };
  }, [user]);

  const stats = [
    { label: "我发布的", value: counts?.total ?? 0, href: "/me/posts" },
    {
      label: "在售中",
      value: counts?.onSale ?? 0,
      href: "/me/posts?tab=on_sale",
    },
    { label: "已售出", value: counts?.sold ?? 0, href: "/me/posts?tab=sold" },
    { label: "收到私信", value: receivedChats, href: "/messages" },
  ];

  return (
    <main className="min-h-dvh bg-[#F4F5F1] pb-[calc(84px+env(safe-area-inset-bottom))]">
      <header className="bg-[linear-gradient(180deg,#D9F5A6_0%,#F4F5F1_100%)] px-5 pb-5 pt-7">
        <div className="flex items-center gap-4">
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile.nickname}
              className="h-[68px] w-[68px] shrink-0 rounded-full object-cover shadow-[0_2px_10px_rgba(31,41,55,0.08)]"
            />
          ) : (
            <div className="flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-full bg-white text-[26px] font-semibold text-[#2F6B34] shadow-[0_2px_10px_rgba(31,41,55,0.08)]">
              {loading ? (
                <span className="h-6 w-6 animate-pulse rounded-full bg-[#EEF1EA]" />
              ) : (
                (profile?.nickname ?? "?").slice(0, 1).toUpperCase()
              )}
            </div>
          )}

          <div className="min-w-0">
            <p className="truncate text-[28px] font-bold leading-9 text-[#17251A]">
              {loading ? "加载中…" : (profile?.nickname ?? "未建档")}
            </p>
            {profile?.is_verified ? (
              <p className="mt-1 flex items-center gap-1 text-[13px] font-medium text-[#3B8C43]">
                <ShieldCheck size={15} strokeWidth={2} aria-hidden="true" />
                已通过校园身份认证
              </p>
            ) : (
              <p className="mt-1 text-[13px] text-[#A6AEA6]">尚未完成认证</p>
            )}
          </div>
        </div>
      </header>

      <section className="px-4">
        <div className="grid grid-cols-4 rounded-2xl bg-white py-4 shadow-[0_2px_10px_rgba(31,41,55,0.04)]">
          {stats.map((stat) => (
            <Link
              key={stat.label}
              href={stat.href}
              className="flex flex-col items-center gap-1.5 rounded-xl py-1 active:bg-[#F7F9F5]"
            >
              <span className="text-[26px] font-bold leading-none text-[#17251A]">
                {stat.value}
              </span>
              <span className="text-[12px] text-[#8A928A]">{stat.label}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-3 px-4">
        <div className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_10px_rgba(31,41,55,0.04)]">
          {MENU.map((item, index) => {
            const Icon = item.icon;

            return (
              <Link
                key={item.label}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-4 ${
                  index < MENU.length - 1 ? "border-b border-[#F0F2EE]" : ""
                }`}
              >
                <Icon
                  size={20}
                  strokeWidth={1.8}
                  className="shrink-0 text-[#5B6573]"
                  aria-hidden="true"
                />
                <span className="flex-1 text-[16px] text-[#1F2937]">
                  {item.label}
                </span>
                {item.href === "/me/verify" ? (
                  <span
                    className={`text-[14px] font-medium ${
                      profile?.is_verified ? "text-[#3B8C43]" : "text-[#A6AEA6]"
                    }`}
                  >
                    {profile?.is_verified ? "已认证" : "未认证"}
                  </span>
                ) : (
                  <ChevronRight
                    size={18}
                    className="text-[#C3CAC0]"
                    aria-hidden="true"
                  />
                )}
              </Link>
            );
          })}
        </div>
      </section>

      <BottomNav active="me" />
    </main>
  );
}
