"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ChevronDown, MapPin, Search, SearchX } from "lucide-react";

import BottomNav from "@/components/layout/BottomNav";
import { BUILDINGS, CATEGORIES, type Category } from "@/lib/constants";
import { ITEMS_TABLE, SUPABASE_CONFIG_ERROR, supabase } from "@/lib/supabase";

type ItemRow = {
  id: number;
  title: string;
  price_cents: number;
  images: string[] | null;
  building: string | null;
  category: string | null;
  supports_inspection: boolean | null;
  created_at: string;
};

const FALLBACK_IMAGE = "/images/item-digital.svg";

function formatPrice(priceCents: number) {
  const yuan = priceCents / 100;
  return Number.isInteger(yuan) ? String(yuan) : yuan.toFixed(2);
}

export default function HomePage() {
  const [building, setBuilding] = useState(BUILDINGS[0]);
  const [buildingOpen, setBuildingOpen] = useState(false);
  const [category, setCategory] = useState<Category>("教材书");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<ItemRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const categoryScrollRef = useRef<HTMLDivElement | null>(null);
  const buildingMenuRef = useRef<HTMLDivElement | null>(null);
  const dragState = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  useEffect(() => {
    if (!buildingOpen) return;

    function handleOutside(event: MouseEvent | TouchEvent) {
      if (!buildingMenuRef.current?.contains(event.target as Node)) {
        setBuildingOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);

    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [buildingOpen]);

  function handleCategoryPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;

    const el = categoryScrollRef.current;
    if (!el) return;

    dragState.current = {
      active: true,
      startX: event.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
  }

  function handleCategoryPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const state = dragState.current;
    const el = categoryScrollRef.current;
    if (!state.active || !el || event.pointerType !== "mouse") return;

    const delta = event.clientX - state.startX;
    if (!state.moved && Math.abs(delta) > 4) {
      state.moved = true;
    }
    if (!state.moved) return;

    el.scrollLeft = state.startScrollLeft - delta;
    event.preventDefault();
  }

  function endCategoryDrag() {
    dragState.current.active = false;
    if (dragState.current.moved) {
      window.setTimeout(() => {
        dragState.current.moved = false;
      }, 0);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function loadItems() {
      if (!supabase) {
        setItems([]);
        setLoading(false);
        setError(SUPABASE_CONFIG_ERROR);
        return;
      }

      setLoading(true);
      setError("");

      const { data, error: queryError } = await supabase
        .from(ITEMS_TABLE)
        .select("*")
        .eq("building", building)
        .eq("status", "on_sale")
        .order("created_at", { ascending: false })
        .limit(20);

      if (cancelled) return;

      if (queryError) {
        setItems([]);
        setError(`加载失败：${queryError.message}`);
      } else {
        setItems((data ?? []) as ItemRow[]);
      }
      setLoading(false);
    }

    loadItems();

    return () => {
      cancelled = true;
    };
  }, [building, reloadKey]);

  const products = useMemo(() => {
    const keyword = query.trim().toLowerCase();

    return items.filter(
      (item) =>
        (item.category ?? "其他") === category &&
        (!keyword || item.title.toLowerCase().includes(keyword)),
    );
  }, [items, category, query]);

  return (
    <main className="relative min-h-dvh overflow-x-hidden bg-[#F4F5F1] pb-[calc(88px+env(safe-area-inset-bottom))]">
      <header className="relative z-20 bg-[linear-gradient(180deg,#D9F5A6_0%,#EDFAD2_52%,#FDFEF8_100%)] px-4 pb-2 pt-4">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -right-12 -top-16 h-52 w-52 rounded-full bg-[#D9F5A6]/70 blur-2xl" />
        </div>

        <div className="relative z-10">
          <div className="flex items-center justify-between">
            <h1 className="text-[25px] font-bold tracking-[-0.02em] text-[#17251A]">
              丽院小集市
            </h1>

            <div ref={buildingMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setBuildingOpen((open) => !open)}
                className="flex items-center gap-1 py-1 text-[16px] font-medium text-[#2F5B35]"
                aria-expanded={buildingOpen}
                aria-haspopup="listbox"
              >
                <MapPin
                  size={18}
                  className="text-brand"
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
                <span>{building}</span>
                <ChevronDown
                  size={17}
                  className={`text-[#4F6F52] transition-transform ${
                    buildingOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {buildingOpen ? (
                <div
                  className="absolute right-0 top-full z-30 mt-1 w-36 rounded-2xl border border-black/5 bg-white p-1 shadow-[0_12px_36px_rgba(31,41,55,0.14)]"
                  role="listbox"
                  aria-label="选择楼栋"
                >
                  {BUILDINGS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      role="option"
                      aria-selected={building === item}
                      onClick={() => {
                        setBuilding(item);
                        setBuildingOpen(false);
                      }}
                      className={`block w-full rounded-xl px-3 py-2.5 text-left text-[14px] ${
                        building === item
                          ? "bg-[#EFF8EC] font-semibold text-brand-deep"
                          : "text-[#4B5563] hover:bg-[#F7F9F6]"
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-3 flex h-11 items-center gap-2 rounded-full bg-white px-4 shadow-[0_4px_18px_rgba(76,175,80,0.08)] ring-1 ring-black/[0.03]">
            <Search
              size={18}
              className="shrink-0 text-[#9AA39A]"
              strokeWidth={2}
              aria-hidden="true"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索更多好物..."
              className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-[#1F2937] outline-none placeholder:text-[#A3AAA3]"
              aria-label="搜索商品"
            />
          </div>

          <div
            ref={categoryScrollRef}
            className="no-scrollbar mt-4 flex cursor-grab touch-pan-x select-none items-start gap-6 overflow-x-auto overscroll-x-contain pb-1 active:cursor-grabbing"
            onPointerDown={handleCategoryPointerDown}
            onPointerMove={handleCategoryPointerMove}
            onPointerUp={endCategoryDrag}
            onPointerLeave={endCategoryDrag}
            onPointerCancel={endCategoryDrag}
            aria-label="商品分类"
          >
            {CATEGORIES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  if (dragState.current.moved) {
                    dragState.current.moved = false;
                    return;
                  }
                  setCategory(item);
                }}
                aria-pressed={category === item}
                className={`flex shrink-0 flex-col items-center text-[15px] transition-colors ${
                  category === item
                    ? "font-bold text-[#17251A]"
                    : "font-medium text-[#59635A]"
                }`}
              >
                <span>{item}</span>
                <span
                  className={`mt-1.5 h-[3px] w-5 rounded-full ${
                    category === item ? "bg-brand" : "bg-transparent"
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
      </header>

      <section className="px-4 pt-3">
        {error ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <SearchX
              size={40}
              className="text-[#E3B3B3]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <p className="mt-3 max-w-[280px] text-[13px] leading-5 text-[#C2554A]">
              {error}
            </p>
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="mt-4 h-9 rounded-full bg-white px-4 text-[13px] font-medium text-[#1F2937] shadow-[0_2px_8px_rgba(31,41,55,0.06)]"
            >
              重新加载
            </button>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-2 items-start gap-3">
            {[0, 1, 2, 3].map((key) => (
              <div
                key={key}
                className="overflow-hidden rounded-xl bg-white shadow-[0_2px_8px_rgba(31,41,55,0.04)] ring-1 ring-black/[0.03]"
              >
                <div className="aspect-square w-full animate-pulse bg-[#EEF1EA]" />
                <div className="space-y-2 px-2 py-2">
                  <div className="h-5 w-16 animate-pulse rounded bg-[#EEF1EA]" />
                  <div className="h-4 w-full animate-pulse rounded bg-[#F2F4EF]" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length > 0 ? (
          <div className="grid grid-cols-2 items-start gap-3">
            {products.map((product) => (
              <Link
                key={product.id}
                href={`/item/${product.id}`}
                className="block min-w-0 overflow-hidden rounded-xl bg-white shadow-[0_2px_8px_rgba(31,41,55,0.04)] ring-1 ring-black/[0.03]"
              >
                <img
                  src={product.images?.[0] ?? FALLBACK_IMAGE}
                  alt={product.title}
                  loading="lazy"
                  decoding="async"
                  className="aspect-square w-full object-cover"
                />

                <div className="min-w-0 px-2 pb-2 pt-2">
                  <div className="flex items-end gap-3">
                    <p className="flex shrink-0 items-baseline leading-none text-price">
                      <span className="text-[13px] font-bold">¥</span>
                      <span className="text-[24px] font-bold tracking-tight">
                        {formatPrice(product.price_cents)}
                      </span>
                    </p>

                    {product.supports_inspection ? (
                      <span className="relative inline-block shrink-0 text-[16px] font-medium leading-none text-[#111827]">
                        <span
                          className="absolute -inset-x-1.5 bottom-0 h-[0.6em] bg-[#FFE94A]"
                          aria-hidden="true"
                        />
                        <span className="relative">支持验货</span>
                      </span>
                    ) : null}
                  </div>

                  <h2
                    className="mt-1.5 truncate text-[14px] font-normal leading-5 text-[#3F4653]"
                    title={product.title}
                  >
                    {product.title}
                  </h2>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <SearchX
              size={40}
              className="text-[#C9D2C9]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <p className="mt-3 text-[14px] font-medium text-[#7B857B]">
              还没有找到好物
            </p>
            <p className="mt-1 text-[12px] text-[#A6AEA6]">
              换个楼栋或分类看看，也可以发布一件闲置
            </p>
            <Link
              href="/publish"
              className="mt-4 h-9 rounded-full bg-[#3DCF7E] px-4 text-[13px] font-medium leading-9 text-white"
            >
              去发布
            </Link>
          </div>
        )}
      </section>

      <BottomNav active="home" />
    </main>
  );
}
