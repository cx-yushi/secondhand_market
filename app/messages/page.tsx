"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  Send,
} from "lucide-react";

import BottomNav from "@/components/layout/BottomNav";
import FallbackImage from "@/components/ui/FallbackImage";
import { useAuth } from "@/lib/auth";
import {
  fetchMessages,
  formatMessageTime,
  sendMessage,
  type ChatMessageRow,
  type ConversationRow,
} from "@/lib/chat";
import {
  CONVERSATIONS_TABLE,
  MESSAGES_TABLE,
  SUPABASE_CONFIG_ERROR,
  supabase,
} from "@/lib/supabase";
import { fetchUnread, markConversationRead } from "@/lib/unread";

const CONVERSATION_SELECT = `id, product_id, buyer_id, seller_id, created_at,
  product:Items!conversations_product_id_fkey(id, title, images, price_cents),
  buyer:profiles!conversations_buyer_id_fkey(id, nickname),
  seller:profiles!conversations_seller_id_fkey(id, nickname)`;

export default function MessagesPage() {
  const { user, loading: authLoading } = useAuth();

  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [lastMessages, setLastMessages] = useState<
    Record<number, ChatMessageRow>
  >({});
  const [unreadByConversation, setUnreadByConversation] = useState<
    Record<number, number>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  const [activeId, setActiveId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessageRow[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState("");

  const listRef = useRef<HTMLDivElement | null>(null);

  const activeConversation =
    conversations.find((conversation) => conversation.id === activeId) ?? null;

  const otherParty = useCallback(
    (conversation: ConversationRow) =>
      conversation.buyer_id === user?.id ? conversation.seller : conversation.buyer,
    [user?.id],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadConversations = useCallback(async () => {
    if (!user) return;

    const client = supabase;
    if (!client) {
      setError(SUPABASE_CONFIG_ERROR);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const { data, error: conversationError } = await client
      .from(CONVERSATIONS_TABLE)
      .select(CONVERSATION_SELECT)
      .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`);

    if (conversationError) {
      setError(`加载会话失败：${conversationError.message}`);
      setLoading(false);
      return;
    }

    const rows = (data ?? []) as unknown as ConversationRow[];

    const last: Record<number, ChatMessageRow> = {};
    if (rows.length > 0) {
      const { data: messageRows } = await client
        .from(MESSAGES_TABLE)
        .select("id, conversation_id, sender_id, content, created_at")
        .in(
          "conversation_id",
          rows.map((row) => row.id),
        )
        .order("created_at", { ascending: false });

      for (const message of (messageRows ?? []) as ChatMessageRow[]) {
        if (!last[message.conversation_id]) {
          last[message.conversation_id] = message;
        }
      }
    }

    setLastMessages(last);
    setConversations(
      [...rows].sort((a, b) =>
        (last[b.id]?.created_at ?? b.created_at).localeCompare(
          last[a.id]?.created_at ?? a.created_at,
        ),
      ),
    );

    const summary = await fetchUnread(user.id);
    setUnreadByConversation(summary.byConversation);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (!authLoading) void loadConversations();
  }, [authLoading, loadConversations]);

  const openConversation = useCallback(
    async (id: number) => {
      setActiveId(id);
      setMessages([]);
      setDraft("");
      setChatLoading(true);

      try {
        setMessages(await fetchMessages(id));
        if (user) {
          await markConversationRead(id, user.id);
          setUnreadByConversation((prev) => {
            const next = { ...prev };
            delete next[id];
            return next;
          });
        }
      } catch (loadError) {
        setToast(
          loadError instanceof Error ? loadError.message : "加载消息失败",
        );
      } finally {
        setChatLoading(false);
      }
    },
    [user],
  );

  async function refreshChat() {
    if (!activeId) return;
    setChatLoading(true);
    try {
      setMessages(await fetchMessages(activeId));
      await loadConversations();
      setToast("已刷新");
    } catch (refreshError) {
      setToast(
        refreshError instanceof Error ? refreshError.message : "刷新失败",
      );
    } finally {
      setChatLoading(false);
    }
  }

  async function handleSend() {
    const content = draft.trim();
    if (!content || !user || !activeId || sending) return;

    setSending(true);
    try {
      const row = await sendMessage(activeId, user.id, content);
      setMessages((prev) => [...prev, row]);
      setDraft("");
      void loadConversations();
    } catch (sendError) {
      setToast(sendError instanceof Error ? sendError.message : "发送失败");
    } finally {
      setSending(false);
    }
  }

  const visibleConversations = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return conversations;

    return conversations.filter((conversation) => {
      const name = otherParty(conversation)?.nickname ?? "";
      const last = lastMessages[conversation.id]?.content ?? "";
      return (
        name.toLowerCase().includes(keyword) ||
        last.toLowerCase().includes(keyword)
      );
    });
  }, [conversations, otherParty, lastMessages, query]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, activeId]);

  if (activeConversation) {
    const other = otherParty(activeConversation);

    return (
      <main className="flex h-dvh flex-col bg-white">
        <header className="flex h-[52px] shrink-0 items-center justify-between bg-[linear-gradient(180deg,#D9F5A6_0%,#FFFFFF_100%)] px-4">
          <button
            type="button"
            onClick={() => {
              setActiveId(null);
              void loadConversations();
            }}
            aria-label="返回会话列表"
            className="flex h-9 w-9 items-center justify-center text-[#1F2937]"
          >
            <ChevronLeft size={24} strokeWidth={2} aria-hidden="true" />
          </button>
          <h1 className="text-[18px] font-semibold text-[#1F2937]">
            {other?.nickname ?? "同学"}
          </h1>
          <button
            type="button"
            onClick={refreshChat}
            aria-label="刷新消息"
            className="flex h-9 w-9 items-center justify-center text-[#1F2937]"
          >
            <RefreshCw size={19} strokeWidth={2} aria-hidden="true" />
          </button>
        </header>

        {activeConversation.product ? (
          <Link
            href={`/item/${activeConversation.product.id}`}
            className="mx-4 mt-3 flex shrink-0 items-center gap-3 rounded-2xl bg-[#F7F8F5] p-2.5"
          >
            <FallbackImage
              src={activeConversation.product.images?.[0]}
              alt={activeConversation.product.title}
              className="h-11 w-11 shrink-0 rounded-lg object-cover"
            />
            <span className="min-w-0 flex-1 truncate text-[14px] text-[#3F4653]">
              {activeConversation.product.title}
            </span>
            <span className="shrink-0 text-[15px] font-bold text-price">
              ¥{activeConversation.product.price_cents / 100}
            </span>
            <ChevronRight
              size={16}
              className="shrink-0 text-[#C3CAC0]"
              aria-hidden="true"
            />
          </Link>
        ) : null}

        <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-4">
          <p className="mb-4 text-center text-[11px] text-[#B4BBB4]">
            仅买卖双方可见，请勿发送手机号等隐私信息
          </p>

          {chatLoading && messages.length === 0 ? (
            <p className="text-center text-[13px] text-[#A6AEA6]">加载中…</p>
          ) : null}

          <div className="space-y-3">
            {messages.map((message) => {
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
              void handleSend();
            }}
            className="flex items-center gap-2"
          >
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="发消息问问对方…"
              aria-label="消息内容"
              className="h-11 min-w-0 flex-1 rounded-full bg-[#F4F5F1] px-4 text-[14px] text-[#1F2937] outline-none placeholder:text-[#A3AAA3]"
            />
            <button
              type="submit"
              aria-label="发送"
              disabled={sending}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full disabled:opacity-60 ${
                draft.trim()
                  ? "bg-[#3DCF7E] text-white"
                  : "bg-[#E9ECE6] text-[#A3AAA3]"
              }`}
            >
              <Send size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </form>
        </div>

        {toast ? (
          <div
            role="status"
            className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-black/75 px-4 py-2 text-[13px] text-white"
          >
            {toast}
          </div>
        ) : null}
      </main>
    );
  }

  return (
    <main className="relative min-h-dvh bg-white pb-[calc(84px+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-30 bg-[linear-gradient(180deg,#D9F5A6_0%,#FFFFFF_100%)] px-5 pb-3 pt-6">
        <div className="flex items-center justify-between">
          <h1 className="text-[26px] font-bold tracking-[-0.01em] text-[#17251A]">
            消息
          </h1>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void loadConversations()}
              aria-label="刷新会话"
              className="flex h-9 w-9 items-center justify-center text-[#1F2937]"
            >
              <RefreshCw size={20} strokeWidth={2} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="搜索会话"
              aria-expanded={searchOpen}
              onClick={() => {
                setSearchOpen((open) => !open);
                if (searchOpen) setQuery("");
              }}
              className="flex h-9 w-9 items-center justify-center text-[#1F2937]"
            >
              <Search size={22} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>

        {searchOpen ? (
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索联系人或聊天内容"
            aria-label="搜索会话"
            autoFocus
            className="mt-3 h-10 w-full rounded-full bg-white px-4 text-[14px] text-[#1F2937] shadow-[0_2px_10px_rgba(31,41,55,0.06)] outline-none ring-1 ring-black/[0.03] placeholder:text-[#A3AAA3]"
          />
        ) : null}
      </header>

      {error ? (
        <div className="px-5 py-16 text-center">
          <p className="text-[13px] leading-5 text-[#C2554A]">{error}</p>
        </div>
      ) : loading ? (
        <div className="space-y-3 px-5 py-6">
          {[0, 1, 2].map((key) => (
            <div key={key} className="flex items-center gap-3">
              <div className="h-12 w-12 shrink-0 animate-pulse rounded-full bg-[#EEF1EA]" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-24 animate-pulse rounded bg-[#EEF1EA]" />
                <div className="h-3 w-40 animate-pulse rounded bg-[#F2F4EF]" />
              </div>
            </div>
          ))}
        </div>
      ) : visibleConversations.length > 0 ? (
        <ul>
          {visibleConversations.map((conversation, index) => {
            const other = otherParty(conversation);
            const last = lastMessages[conversation.id];

            return (
              <li key={conversation.id} className="relative ml-4">
                <button
                  type="button"
                  onClick={() => void openConversation(conversation.id)}
                  className="flex w-full items-center gap-3 py-3.5 pr-4 text-left"
                >
                  <span className="relative shrink-0">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF7E6] text-[18px] font-semibold text-[#2F6B34]">
                      {(other?.nickname ?? "同").slice(0, 1)}
                    </span>
                    {(unreadByConversation[conversation.id] ?? 0) > 0 ? (
                      <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#FF3B30] px-1 text-[11px] font-semibold leading-none text-white">
                        {unreadByConversation[conversation.id]}
                      </span>
                    ) : null}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[18px] font-semibold leading-6 text-[#1F2937]">
                      {other?.nickname ?? "同学"}
                    </span>
                    <span className="mt-0.5 block truncate text-[14px] leading-5 text-[#8A928A]">
                      {last?.content ?? "还没有消息"}
                    </span>
                    <span className="mt-0.5 block text-[12px] leading-4 text-[#B4BBB4]">
                      {last ? formatMessageTime(last.created_at) : ""}
                    </span>
                  </span>

                  <FallbackImage
                    src={conversation.product?.images?.[0]}
                    alt={conversation.product?.title ?? "商品"}
                    loading="lazy"
                    className="h-[46px] w-[46px] shrink-0 rounded-lg object-cover"
                  />
                </button>

                {index < visibleConversations.length - 1 ? (
                  <span className="absolute bottom-0 left-[60px] right-0 h-px bg-[#F0F2EE]" />
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="flex flex-col items-center justify-center px-6 py-24 text-center">
          <p className="text-[14px] font-medium text-[#7B857B]">
            还没有聊天
          </p>
          <p className="mt-1 text-[12px] text-[#A6AEA6]">
            在商品详情页点「私信卖家」就能开始
          </p>
          <Link
            href="/"
            className="mt-4 h-9 rounded-full bg-[#3DCF7E] px-4 text-[13px] font-medium leading-9 text-white"
          >
            去逛集市
          </Link>
        </div>
      )}

      <BottomNav active="messages" />
    </main>
  );
}
