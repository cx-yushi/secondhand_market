"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import PageHeader from "@/components/layout/PageHeader";
import FallbackImage from "@/components/ui/FallbackImage";
import { VIEWED_ITEMS_KEY } from "@/lib/constants";
import { ITEMS_TABLE, supabase } from "@/lib/supabase";

type HistoryItem = {
  id: number;
  title: string;
  price_cents: number;
  images: string[] | null;
  status: string | null;
};

export default function HistoryPage() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ids: number[] = [];

    try {
      const raw = window.localStorage.getItem(VIEWED_ITEMS_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        ids = parsed.filter((value): value is number => typeof value === "number");
      }
    } catch {
      ids = [];
    }

    if (ids.length === 0) {
      setLoading(false);
      return;
    }

    const client = supabase;
    if (!client) {
      setLoading(false);
      return;
    }

    let active = true;

    client
      .from(ITEMS_TABLE)
      .select("id, title, price_cents, images, status")
      .in("id", ids)
      .then(({ data }) => {
        if (!active) return;

        const rows = (data ?? []) as HistoryItem[];
        const byId = new Map(rows.map((row) => [row.id, row]));
        setItems(
          ids
            .map((id) => byId.get(id))
            .filter((row): row is HistoryItem => Boolean(row)),
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="min-h-dvh bg-[#F4F5F1] pb-10">
      <PageHeader title="历史浏览" />

      <div className="px-4 pt-4">
        {loading ? (
          <div className="space-y-3">
            {[0, 1].map((key) => (
              <div
                key={key}
                className="h-[100px] animate-pulse rounded-2xl bg-white"
              />
            ))}
          </div>
        ) : items.length > 0 ? (
          <ul className="space-y-3">
            {items.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl bg-white shadow-[0_2px_10px_rgba(31,41,55,0.04)]"
              >
                <Link
                  href={`/item/${item.id}`}
                  className="flex items-center gap-3 p-3"
                >
                  <FallbackImage
                    src={item.images?.[0]}
                    alt={item.title}
                    className="h-16 w-16 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[15px] leading-5 text-[#1F2937]">
                      {item.title}
                    </p>
                    <p className="mt-1 flex items-baseline text-price">
                      <span className="text-[11px] font-bold">¥</span>
                      <span className="text-[18px] font-bold tracking-tight">
                        {item.price_cents / 100}
                      </span>
                    </p>
                  </div>
                  {item.status === "sold" ? (
                    <span className="shrink-0 rounded-full bg-[#F1F2EF] px-2 py-0.5 text-[11px] text-[#8A928A]">
                      已售出
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-24 text-center">
            <p className="text-[14px] font-medium text-[#7B857B]">还没有浏览记录</p>
            <p className="mt-1 text-[12px] text-[#A6AEA6]">
              看过的商品会出现在这里
            </p>
            <Link
              href="/"
              className="mt-4 inline-block h-9 rounded-full bg-[#3DCF7E] px-4 text-[13px] font-medium leading-9 text-white"
            >
              去逛集市
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
