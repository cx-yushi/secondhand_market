"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, MessageCircle, Plus, UserRound } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { fetchUnread, UNREAD_CHANGED_EVENT } from "@/lib/unread";

type NavKey = "home" | "publish" | "messages" | "me";

type BottomNavProps = {
  active: NavKey;
};

export default function BottomNav({ active }: BottomNavProps) {
  const { user } = useAuth();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!user) {
      setUnread(0);
      return;
    }

    let activeRequest = true;

    function refresh() {
      fetchUnread(user!.id).then((summary) => {
        if (activeRequest) setUnread(summary.total);
      });
    }

    refresh();
    window.addEventListener(UNREAD_CHANGED_EVENT, refresh);

    return () => {
      activeRequest = false;
      window.removeEventListener(UNREAD_CHANGED_EVENT, refresh);
    };
  }, [user, pathname]);

  return (
    <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 border-t border-black/[0.06] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="grid h-[62px] grid-cols-4">
        <Link
          href="/"
          aria-current={active === "home" ? "page" : undefined}
          className={`flex flex-col items-center justify-center gap-1 ${
            active === "home" ? "text-brand" : "text-[#1F2937]"
          }`}
        >
          <span className="flex h-6 items-center justify-center">
            <Home
              size={22}
              strokeWidth={active === "home" ? 2.2 : 2}
              aria-hidden="true"
            />
          </span>
          <span
            className={`text-[10px] ${
              active === "home" ? "font-semibold" : "font-medium"
            }`}
          >
            首页
          </span>
        </Link>

        <Link
          href="/publish"
          aria-current={active === "publish" ? "page" : undefined}
          aria-label="发布"
          className={`flex flex-col items-center justify-center gap-1 ${
            active === "publish" ? "text-brand" : "text-[#1F2937]"
          }`}
        >
          <span className="flex h-6 w-6 items-center justify-center">
            <span
              className={`flex h-[23px] w-[23px] items-center justify-center rounded-full border-[1.8px] ${
                active === "publish" ? "border-brand" : "border-[#1F2937]"
              }`}
            >
              <Plus size={13} strokeWidth={2.2} aria-hidden="true" />
            </span>
          </span>
          <span
            className={`text-[10px] ${
              active === "publish" ? "font-semibold" : "font-medium"
            }`}
          >
            发布
          </span>
        </Link>

        <Link
          href="/messages"
          aria-current={active === "messages" ? "page" : undefined}
          aria-label="消息"
          className={`flex flex-col items-center justify-center gap-1 ${
            active === "messages" ? "text-brand" : "text-[#1F2937]"
          }`}
        >
          <span className="relative flex h-6 items-center justify-center">
            <MessageCircle
              size={22}
              strokeWidth={active === "messages" ? 2.2 : 2}
              aria-hidden="true"
            />
            {unread > 0 ? (
              <span className="absolute -right-2.5 -top-1 flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-[#FF3B30] px-1 text-[10px] font-semibold leading-none text-white">
                {unread}
              </span>
            ) : null}
          </span>
          <span
            className={`text-[10px] ${
              active === "messages" ? "font-semibold" : "font-medium"
            }`}
          >
            消息
          </span>
        </Link>

        <Link
          href="/me"
          aria-current={active === "me" ? "page" : undefined}
          aria-label="我的"
          className={`flex flex-col items-center justify-center gap-1 ${
            active === "me" ? "text-brand" : "text-[#1F2937]"
          }`}
        >
          <span className="flex h-6 items-center justify-center">
            <UserRound
              size={22}
              strokeWidth={active === "me" ? 2.2 : 2}
              aria-hidden="true"
            />
          </span>
          <span
            className={`text-[10px] ${
              active === "me" ? "font-semibold" : "font-medium"
            }`}
          >
            我的
          </span>
        </Link>
      </div>
    </nav>
  );
}
