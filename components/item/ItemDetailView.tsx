"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  BadgeCheck,
  ChevronLeft,
  MapPin,
  RefreshCw,
  Send,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";

import { useAuth } from "@/lib/auth";
import {
  fetchMessages,
  getOrCreateConversation,
  sendMessage,
  type ChatMessageRow,
} from "@/lib/chat";
import FallbackImage from "@/components/ui/FallbackImage";
import {
  FAVORITES_TABLE,
  ITEM_VIEWS_TABLE,
  ORDERS_TABLE,
  SUPABASE_CONFIG_ERROR,
  supabase,
} from "@/lib/supabase";

export type ItemDetail = {
  id: number;
  title: string;
  description: string;
  price: number;
  images: string[];
  building: string;
  supportsInspection: boolean;
  status: "on_sale" | "sold";
  sellerId: string | null;
  sellerName: string;
  sellerAvatarUrl: string | null;
  sellerVerified: boolean;
  distance?: string;
};

type ItemDetailViewProps = {
  product: ItemDetail;
};

const FALLBACK_IMAGE = "/images/item-digital.svg";

export default function ItemDetailView({ product }: ItemDetailViewProps) {
  const router = useRouter();
  const images =
    product.images.length > 0 ? product.images.slice(0, 3) : [FALLBACK_IMAGE];
  const sold = product.status === "sold";
  const [activeImage, setActiveImage] = useState(0);
  const [cardOpen, setCardOpen] = useState(true);
  const [favorited, setFavorited] = useState(false);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const { user, profile } = useAuth();
  const [purchasing, setPurchasing] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessageRow[]>([]);
  const [chatDraft, setChatDraft] = useState("");
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState("");

  const galleryRef = useRef<HTMLDivElement | null>(null);
  const tapRef = useRef({ startX: 0, moved: false });
  const chatListRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const el = chatListRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chatMessages.length, chatOpen]);

  function ensureProfile() {
    if (profile) return true;
    router.push(
      `/onboarding?next=${encodeURIComponent(window.location.pathname)}`,
    );
    return false;
  }

  async function openChat() {
    if (!ensureProfile()) return;
    if (!user) {
      setToast("登录还没完成，请刷新页面重试");
      return;
    }
    if (!product.sellerId) {
      setToast("这个商品没有卖家信息，暂时无法私信");
      return;
    }
    if (user.id === product.sellerId) {
      setToast("这是你自己发布的商品");
      return;
    }

    setChatOpen(true);
    setChatError("");

    if (conversationId) return;

    setChatLoading(true);
    try {
      const id = await getOrCreateConversation(
        product.id,
        user.id,
        product.sellerId,
      );
      setConversationId(id);
      setChatMessages(await fetchMessages(id));
    } catch (error) {
      setChatError(error instanceof Error ? error.message : "打开聊天失败");
    } finally {
      setChatLoading(false);
    }
  }

  async function reloadChat() {
    if (!conversationId) return;
    setChatLoading(true);
    setChatError("");
    try {
      setChatMessages(await fetchMessages(conversationId));
    } catch (error) {
      setChatError(error instanceof Error ? error.message : "刷新失败");
    } finally {
      setChatLoading(false);
    }
  }

  async function sendChat() {
    const content = chatDraft.trim();
    if (!content || !conversationId || !user || sending) return;

    setSending(true);
    setChatError("");
    try {
      const row = await sendMessage(conversationId, user.id, content);
      setChatMessages((prev) => [...prev, row]);
      setChatDraft("");
    } catch (error) {
      setChatError(error instanceof Error ? error.message : "发送失败");
    } finally {
      setSending(false);
    }
  }

  // 记录浏览历史（上云），供「我的 → 历史浏览」使用
  useEffect(() => {
    const client = supabase;
    if (!client || !user) return;

    client
      .from(ITEM_VIEWS_TABLE)
      .upsert(
        {
          user_id: user.id,
          item_id: product.id,
          viewed_at: new Date().toISOString(),
        },
        { onConflict: "user_id,item_id" },
      )
      .then(() => {
        // 浏览记录失败不影响页面
      });
  }, [user, product.id]);

  useEffect(() => {
    const client = supabase;
    if (!client || !user) return;

    let active = true;

    client
      .from(FAVORITES_TABLE)
      .select("item_id")
      .eq("user_id", user.id)
      .eq("item_id", product.id)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setFavorited(Boolean(data));
      });

    return () => {
      active = false;
    };
  }, [user, product.id]);

  function goBack() {
    // 从收藏/历史/首页进来都回到原来的页面；直接打开时回首页
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  }

  async function toggleFavorite() {
    if (!ensureProfile()) return;

    const client = supabase;
    if (!client) {
      setToast(SUPABASE_CONFIG_ERROR);
      return;
    }
    if (!user) {
      setToast("登录还没完成，请刷新页面重试");
      return;
    }

    const next = !favorited;
    setFavorited(next);

    const { error } = next
      ? await client
          .from(FAVORITES_TABLE)
          .insert({ user_id: user.id, item_id: product.id })
      : await client
          .from(FAVORITES_TABLE)
          .delete()
          .eq("user_id", user.id)
          .eq("item_id", product.id);

    if (error) {
      setFavorited(!next);
      setToast(`收藏失败：${error.message}`);
    }
  }

  async function confirmPurchase() {
    if (!ensureProfile()) return;

    const client = supabase;
    if (!client) {
      setToast(SUPABASE_CONFIG_ERROR);
      return;
    }
    if (!user) {
      setToast("登录还没完成，请刷新页面重试");
      return;
    }
    if (!product.sellerId || user.id === product.sellerId) {
      setToast("不能购买自己发布的商品");
      return;
    }

    setPurchasing(true);

    const { error } = await client.from(ORDERS_TABLE).insert({
      item_id: product.id,
      buyer_id: user.id,
      seller_id: product.sellerId,
      price_cents: Math.round(product.price * 100),
    });

    setPurchasing(false);

    if (error) {
      setToast(
        error.code === "23505"
          ? "你已经下过单了"
          : `下单失败：${error.message}`,
      );
      return;
    }

    setPurchaseOpen(false);
    setToast("下单成功，请联系卖家自提");
  }

  function handleGalleryScroll() {
    const el = galleryRef.current;
    if (!el) return;

    const index = Math.round(el.scrollLeft / el.clientWidth);
    setActiveImage(Math.max(0, Math.min(index, images.length - 1)));
  }

  function goToImage(index: number) {
    const el = galleryRef.current;
    if (!el) return;

    el.scrollTo({ left: index * el.clientWidth, behavior: "smooth" });
    setActiveImage(index);
  }

  function handleGalleryPointerDown(
    event: ReactPointerEvent<HTMLDivElement>,
  ) {
    tapRef.current = { startX: event.clientX, moved: false };
  }

  function handleGalleryPointerMove(
    event: ReactPointerEvent<HTMLDivElement>,
  ) {
    if (Math.abs(event.clientX - tapRef.current.startX) > 8) {
      tapRef.current.moved = true;
    }
  }

  function handleGalleryPointerUp() {
    if (tapRef.current.moved) {
      window.setTimeout(() => {
        tapRef.current.moved = false;
      }, 0);
    }
  }

  function handleImageClick() {
    if (tapRef.current.moved) {
      tapRef.current.moved = false;
      return;
    }

    setCardOpen((open) => !open);
  }

  return (
    <main
      className={`relative min-h-dvh bg-white ${
        cardOpen ? "pb-[calc(92px+env(safe-area-inset-bottom))]" : ""
      }`}
    >
      <header className="flex h-[52px] items-center justify-between bg-[linear-gradient(180deg,#D9F5A6_0%,#FFFFFF_100%)] px-4">
        <button
          type="button"
          onClick={goBack}
          aria-label="返回上一页"
          className="flex h-9 w-9 items-center justify-center rounded-full text-[#1F2937]"
        >
          <ChevronLeft size={24} strokeWidth={2} aria-hidden="true" />
        </button>
        <h1 className="text-[18px] font-semibold text-[#1F2937]">
          商品详情
        </h1>
        <span className="h-9 w-9" aria-hidden="true" />
      </header>

      <div className="relative">
        <div
          ref={galleryRef}
          className={`no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain ${
            cardOpen
              ? ""
              : "h-[calc(100dvh-114px-env(safe-area-inset-bottom))] bg-black"
          }`}
          onScroll={handleGalleryScroll}
          onPointerDown={handleGalleryPointerDown}
          onPointerMove={handleGalleryPointerMove}
          onPointerUp={handleGalleryPointerUp}
          onPointerCancel={handleGalleryPointerUp}
        >
          {images.map((src, index) => (
            <button
              key={`${src}-${index}`}
              type="button"
              onClick={handleImageClick}
              className={`shrink-0 snap-center ${
                cardOpen ? "w-full" : "h-full w-full"
              }`}
              aria-label={cardOpen ? "关闭商品详情" : "查看商品详情"}
            >
              <FallbackImage
                src={src}
                alt={`${product.title} 图片 ${index + 1}`}
                className={`w-full ${
                  cardOpen
                    ? "aspect-[10/9] object-cover"
                    : "h-full object-cover"
                }`}
              />
            </button>
          ))}
        </div>

        {!cardOpen && images.length > 1 ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center gap-2">
            {images.map((image, index) => (
              <button
                key={`${image}-dot-${index}`}
                type="button"
                onClick={() => goToImage(index)}
                aria-label={`查看第 ${index + 1} 张图片`}
                aria-current={activeImage === index}
                className={`pointer-events-auto h-2.5 rounded-full transition-all ${
                  activeImage === index
                    ? "w-7 bg-white shadow-[0_0_4px_rgba(0,0,0,0.35)]"
                    : "w-2.5 bg-white/65 shadow-[0_0_4px_rgba(0,0,0,0.3)]"
                }`}
              />
            ))}
          </div>
        ) : null}
      </div>

      {cardOpen ? (
        <section className="relative -mt-5 rounded-t-[24px] bg-white px-4 pb-6 pt-3 shadow-[0_-8px_24px_rgba(31,41,55,0.04)]">
          <div className="mb-1 flex items-center justify-end">
            <button
              type="button"
              onClick={() => setCardOpen(false)}
              aria-label="关闭详情卡片"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#7B857B]"
            >
              <X size={19} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-end justify-between gap-3">
            <p className="flex items-baseline leading-none text-price">
              <span className="text-[18px] font-bold">¥</span>
              <span className="text-[34px] font-bold tracking-tight">
                {product.price}
              </span>
            </p>

            <div className="flex shrink-0 items-center gap-2">
              {sold ? (
                <span className="inline-flex items-center rounded-full bg-[#F1F2EF] px-3 py-1.5 text-[13px] font-medium text-[#8A928A]">
                  已售出
                </span>
              ) : null}
              {product.supportsInspection ? (
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#8BC34A] px-3 py-1.5 text-[13px] font-medium text-white">
                  <ShieldCheck size={14} strokeWidth={2.4} aria-hidden="true" />
                  支持当面验货
                </span>
              ) : null}
            </div>
          </div>

          <h2 className="mt-3 text-[20px] font-semibold leading-7 text-[#1F2937]">
            {product.title}
          </h2>
          <p className="mt-2 text-[14px] leading-6 text-[#5B6573]">
            {product.description}
          </p>

          <div className="my-4 h-px bg-[#F0F1EE]" />

          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {product.sellerAvatarUrl ? (
                <img
                  src={product.sellerAvatarUrl}
                  alt={product.sellerName}
                  className="h-14 w-14 shrink-0 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#EAF7E6] text-[20px] font-semibold text-[#2F6B34]">
                  {product.sellerName.slice(0, 1)}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-[17px] font-semibold text-[#1F2937]">
                  {product.sellerName}
                </p>
                {product.sellerVerified ? (
                  <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#8BC34A] px-2 py-0.5 text-[11px] font-medium text-white">
                    <BadgeCheck size={11} aria-hidden="true" />
                    已认证
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1 text-[12px] text-[#8A928A]">
              <MapPin size={13} aria-hidden="true" />
              <span>
                {product.building}
                {product.distance ? ` · ${product.distance}` : ""}
              </span>
            </div>
          </div>
        </section>
      ) : null}

      <div className="fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 border-t border-black/[0.06] bg-white px-4 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void toggleFavorite()}
            aria-label={favorited ? "取消收藏" : "收藏"}
            aria-pressed={favorited}
            className={`flex h-11 w-11 shrink-0 items-center justify-center ${
              favorited ? "text-[#FFC107]" : "text-[#5B6573]"
            }`}
          >
            <Star
              size={22}
              strokeWidth={1.8}
              fill={favorited ? "currentColor" : "none"}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            onClick={() => {
              if (ensureProfile()) setPurchaseOpen(true);
            }}
            disabled={sold}
            className={`flex h-11 flex-1 items-center justify-center rounded-full text-[14px] font-medium disabled:opacity-100 ${
              sold
                ? "bg-[#F2F3F0] text-[#A6AEA6]"
                : "bg-[#F7F7F5] text-[#1F2937]"
            }`}
          >
            {sold ? "已售出" : "立即购买"}
          </button>
          <button
            type="button"
            onClick={openChat}
            className="flex h-11 flex-1 items-center justify-center rounded-full bg-[#8BC34A] text-[14px] font-medium text-white"
          >
            私信卖家
          </button>
        </div>
      </div>

      {purchaseOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40"
          onClick={() => setPurchaseOpen(false)}
        >
          <div
            className="w-full max-w-[430px] rounded-t-2xl bg-white px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-4"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="text-[17px] font-semibold text-[#1F2937]">
                确认购买
              </p>
              <button
                type="button"
                onClick={() => setPurchaseOpen(false)}
                aria-label="关闭购买面板"
                className="flex h-8 w-8 items-center justify-center text-[#7B857B]"
              >
                <X size={19} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3 flex items-center gap-3 rounded-2xl bg-[#F7F8F5] p-3">
              <FallbackImage
                src={images[0]}
                alt={product.title}
                className="h-14 w-14 shrink-0 rounded-lg object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] text-[#1F2937]">
                  {product.title}
                </p>
                <p className="mt-1 text-[12px] text-[#8A928A]">
                  {product.building} · 宿舍楼下自提
                </p>
              </div>
              <span className="shrink-0 text-[16px] font-bold text-price">
                ¥{product.price}
              </span>
            </div>

            <div className="mt-3 space-y-2.5 border-t border-[#F0F2EE] pt-3 text-[14px]">
              <div className="flex items-center justify-between">
                <span className="text-[#8A928A]">交易方式</span>
                <span className="text-[#1F2937]">宿舍楼下自提</span>
              </div>
              {product.supportsInspection ? (
                <div className="flex items-center justify-between">
                  <span className="text-[#8A928A]">验货</span>
                  <span className="text-[#2F6B34]">支持当面验货</span>
                </div>
              ) : null}
              <div className="flex items-baseline justify-between pt-1">
                <span className="text-[#8A928A]">合计</span>
                <span className="flex items-baseline text-price">
                  <span className="text-[13px] font-bold">¥</span>
                  <span className="text-[26px] font-bold tracking-tight">
                    {product.price}
                  </span>
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void confirmPurchase()}
              disabled={purchasing}
              className="mt-4 h-12 w-full rounded-[14px] bg-[#3DCF7E] text-[16px] font-semibold text-white active:opacity-90 disabled:opacity-60"
            >
              {purchasing ? "提交中…" : "确认购买"}
            </button>
            <p className="mt-2 text-center text-[11px] text-[#A6AEA6]">
              线下当面交易，平台不代收货款
            </p>
          </div>
        </div>
      ) : null}

      {chatOpen ? (
        <div className="fixed inset-y-0 left-1/2 z-50 flex w-full max-w-[430px] -translate-x-1/2 flex-col bg-white">
          <header className="flex h-[52px] shrink-0 items-center justify-between bg-[linear-gradient(180deg,#D9F5A6_0%,#FFFFFF_100%)] px-4">
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              aria-label="关闭聊天"
              className="flex h-9 w-9 items-center justify-center text-[#1F2937]"
            >
              <ChevronLeft size={24} strokeWidth={2} aria-hidden="true" />
            </button>
            <h2 className="text-[18px] font-semibold text-[#1F2937]">
              {product.sellerName}
            </h2>
            <button
              type="button"
              onClick={reloadChat}
              aria-label="刷新消息"
              className="flex h-9 w-9 items-center justify-center text-[#1F2937]"
            >
              <RefreshCw size={19} strokeWidth={2} aria-hidden="true" />
            </button>
          </header>

          <div className="mx-4 mt-3 flex shrink-0 items-center gap-3 rounded-2xl bg-[#F7F8F5] p-2.5">
            <FallbackImage
              src={images[0]}
              alt={product.title}
              className="h-11 w-11 shrink-0 rounded-lg object-cover"
            />
            <span className="min-w-0 flex-1 truncate text-[14px] text-[#3F4653]">
              {product.title}
            </span>
            <span className="shrink-0 text-[15px] font-bold text-price">
              ¥{product.price}
            </span>
          </div>

          <div ref={chatListRef} className="flex-1 overflow-y-auto px-4 py-4">
            <p className="mb-4 text-center text-[11px] text-[#B4BBB4]">
              仅买卖双方可见，请勿发送手机号等隐私信息
            </p>
            {chatLoading && chatMessages.length === 0 ? (
              <p className="text-center text-[13px] text-[#A6AEA6]">
                加载中…
              </p>
            ) : null}

            {chatError ? (
              <p className="mb-3 text-center text-[12px] text-[#C2554A]">
                {chatError}
              </p>
            ) : null}

            <div className="space-y-3">
              {chatMessages.map((message) => {
                const mine = message.sender_id === user?.id;

                return (
                  <div
                    key={message.id}
                    className={`flex ${mine ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[76%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-[14px] leading-5 ${
                        mine
                          ? "rounded-tr-md bg-[#D9F5A6] text-[#17251A]"
                          : "rounded-tl-md bg-[#F4F5F1] text-[#1F2937]"
                      }`}
                    >
                      {message.content}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="shrink-0 border-t border-black/[0.06] bg-white px-3 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void sendChat();
              }}
              className="flex items-center gap-2"
            >
              <input
                value={chatDraft}
                onChange={(event) => setChatDraft(event.target.value)}
                placeholder="发消息问问卖家…"
                aria-label="消息内容"
                className="h-11 min-w-0 flex-1 rounded-full bg-[#F4F5F1] px-4 text-[14px] text-[#1F2937] outline-none placeholder:text-[#A3AAA3]"
              />
              <button
                type="submit"
                aria-label="发送"
                disabled={sending}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full disabled:opacity-60 ${
                  chatDraft.trim()
                    ? "bg-[#3DCF7E] text-white"
                    : "bg-[#E9ECE6] text-[#A3AAA3]"
                }`}
              >
                <Send size={18} strokeWidth={2} aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-black/75 px-4 py-2 text-[13px] text-white"
        >
          {toast}
        </div>
      ) : null}
    </main>
  );
}
