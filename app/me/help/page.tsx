"use client";

import { useEffect, useState } from "react";
import { ChevronDown, MessageCircle } from "lucide-react";

import PageHeader from "@/components/layout/PageHeader";
import { FAQ } from "@/lib/mock-profile";

export default function HelpPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <main className="min-h-dvh bg-[#F4F5F1] pb-10">
      <PageHeader title="帮助与反馈" />

      <div className="px-4 pt-4">
        <p className="px-1 text-[13px] text-[#8A928A]">常见问题</p>

        <section className="mt-2 overflow-hidden rounded-2xl bg-white shadow-[0_2px_10px_rgba(31,41,55,0.04)]">
          {FAQ.map((item, index) => {
            const open = openIndex === index;

            return (
              <div
                key={item.question}
                className={index < FAQ.length - 1 ? "border-b border-[#F0F2EE]" : ""}
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(open ? null : index)}
                  aria-expanded={open}
                  className="flex w-full items-center gap-3 px-4 py-4 text-left"
                >
                  <span className="flex-1 text-[15px] text-[#1F2937]">
                    {item.question}
                  </span>
                  <ChevronDown
                    size={18}
                    className={`shrink-0 text-[#C3CAC0] transition-transform ${
                      open ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {open ? (
                  <p className="px-4 pb-4 text-[13px] leading-5 text-[#7B857B]">
                    {item.answer}
                  </p>
                ) : null}
              </div>
            );
          })}
        </section>

        <button
          type="button"
          onClick={() => setToast("客服功能待接入")}
          className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-white text-[15px] font-medium text-[#1F2937] shadow-[0_2px_10px_rgba(31,41,55,0.04)]"
        >
          <MessageCircle size={18} aria-hidden="true" />
          联系客服
        </button>

        <p className="mt-4 px-1 text-[12px] leading-5 text-[#A6AEA6]">
          遇到问题也可以直接在消息里联系卖家。校园二手交易请尽量当面验货，平台不代收货款。
        </p>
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
