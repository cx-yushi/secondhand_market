"use client";

import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";

import PageHeader from "@/components/layout/PageHeader";

export default function SettingsPage() {
  const [notify, setNotify] = useState(true);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <main className="min-h-dvh bg-[#F4F5F1] pb-10">
      <PageHeader title="设置" />

      <div className="px-4 pt-4">
        <section className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_10px_rgba(31,41,55,0.04)]">
          <div className="flex items-center justify-between border-b border-[#F0F2EE] px-4 py-4">
            <span className="text-[15px] text-[#1F2937]">新消息通知</span>
            <button
              type="button"
              role="switch"
              aria-checked={notify}
              aria-label="新消息通知"
              onClick={() => setNotify((value) => !value)}
              className={`relative h-[28px] w-[54px] rounded-full transition-colors ${
                notify ? "bg-[#3DCF7E]" : "bg-[#E3E7E0]"
              }`}
            >
              <span
                className={`absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow-[0_1px_3px_rgba(31,41,55,0.2)] transition-all ${
                  notify ? "left-[29px]" : "left-[3px]"
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setToast("缓存已清除")}
            className="flex w-full items-center justify-between border-b border-[#F0F2EE] px-4 py-4 text-left"
          >
            <span className="text-[15px] text-[#1F2937]">清除缓存</span>
            <ChevronRight
              size={18}
              className="text-[#C3CAC0]"
              aria-hidden="true"
            />
          </button>

          <div className="flex items-center justify-between px-4 py-4">
            <span className="text-[15px] text-[#1F2937]">关于丽院小集市</span>
            <span className="text-[14px] text-[#A6AEA6]">v0.1.0</span>
          </div>
        </section>

        <button
          type="button"
          onClick={() => setToast("退出登录待接入（当前为匿名登录）")}
          className="mt-6 h-12 w-full rounded-[14px] bg-white text-[16px] font-medium text-[#FF3B30] shadow-[0_2px_10px_rgba(31,41,55,0.04)]"
        >
          退出登录
        </button>
      </div>

      {toast ? (
        <div
          role="status"
          className="fixed bottom-16 left-1/2 z-50 -translate-x-1/2 rounded-full bg-black/75 px-4 py-2 text-[13px] text-white"
        >
          {toast}
        </div>
      ) : null}
    </main>
  );
}
