"use client";

import { ShieldCheck } from "lucide-react";

import PageHeader from "@/components/layout/PageHeader";
import { useAuth } from "@/lib/auth";

function formatDate(iso: string | undefined) {
  if (!iso) return "—";
  const date = new Date(iso);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0",
  )}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function VerifyPage() {
  const { profile, loading } = useAuth();
  const verified = Boolean(profile?.is_verified);

  return (
    <main className="min-h-dvh bg-[#F4F5F1] pb-10">
      <PageHeader title="校园认证信息" />

      <div className="px-4 pt-4">
        <section className="rounded-2xl bg-white px-4 py-6 text-center shadow-[0_2px_10px_rgba(31,41,55,0.04)]">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#EAF7E6] text-[#2F6B34]">
            <ShieldCheck size={34} strokeWidth={1.8} aria-hidden="true" />
          </div>
          <p className="mt-3 text-[18px] font-semibold text-[#17251A]">
            {loading ? "加载中…" : verified ? "已通过校园身份认证" : "尚未完成认证"}
          </p>
          <p className="mt-1.5 text-[13px] leading-5 text-[#8A928A]">
            认证身份会在商品详情和聊天中展示，帮助同学更快建立信任
          </p>
        </section>

        <section className="mt-3 overflow-hidden rounded-2xl bg-white shadow-[0_2px_10px_rgba(31,41,55,0.04)]">
          <div className="flex items-center justify-between border-b border-[#F0F2EE] px-4 py-4">
            <span className="text-[15px] text-[#5B6573]">认证方式</span>
            <span className="text-[15px] text-[#1F2937]">学校统一身份认证</span>
          </div>
          <div className="flex items-center justify-between border-b border-[#F0F2EE] px-4 py-4">
            <span className="text-[15px] text-[#5B6573]">建档时间</span>
            <span className="text-[15px] text-[#1F2937]">
              {formatDate(profile?.created_at)}
            </span>
          </div>
          <div className="flex items-center justify-between px-4 py-4">
            <span className="text-[15px] text-[#5B6573]">认证状态</span>
            <span
              className={`text-[15px] font-medium ${
                verified ? "text-[#2F6B34]" : "text-[#A6AEA6]"
              }`}
            >
              {verified ? "已认证" : "未认证"}
            </span>
          </div>
        </section>

        <p className="mt-4 px-1 text-[12px] leading-5 text-[#A6AEA6]">
          认证信息仅用于交易信任展示，不会公开学号等个人信息。接入学校统一认证后，认证状态会自动同步。
        </p>
      </div>
    </main>
  );
}
