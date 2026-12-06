"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, UserRound } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { SUPABASE_CONFIG_ERROR, supabase } from "@/lib/supabase";

export default function OnboardingPage() {
  const router = useRouter();
  const { user, profile, loading, error, refreshProfile } = useAuth();

  const [nickname, setNickname] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  function nextPath() {
    if (typeof window === "undefined") return "/";
    const next = new URLSearchParams(window.location.search).get("next");
    return next && next.startsWith("/") ? next : "/";
  }

  useEffect(() => {
    if (!loading && profile) router.replace(nextPath());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, profile, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const value = nickname.trim();
    if (!value) {
      setFormError("先给自己起个昵称吧");
      return;
    }
    if (!supabase) {
      setFormError(SUPABASE_CONFIG_ERROR);
      return;
    }
    if (!user) {
      setFormError("登录还没完成，请刷新页面重试");
      return;
    }

    setSaving(true);
    setFormError("");

    // 刚匿名登录时偶发拿不到会话，先确认会话再写，失败重试一次
    await supabase.auth.getSession();

    let saveError = (
      await supabase.from("profiles").upsert({ id: user.id, nickname: value })
    ).error;

    if (saveError) {
      await new Promise((resolve) => window.setTimeout(resolve, 400));
      await supabase.auth.getSession();
      saveError = (
        await supabase.from("profiles").upsert({ id: user.id, nickname: value })
      ).error;
    }

    if (saveError) {
      setFormError(`保存失败：${saveError.message}`);
      setSaving(false);
      return;
    }

    await refreshProfile();
    router.replace(nextPath());
  }

  return (
    <main className="flex min-h-dvh flex-col bg-white">
      <header className="bg-[linear-gradient(180deg,#D9F5A6_0%,#FFFFFF_100%)] px-6 pb-6 pt-10">
        <h1 className="text-[24px] font-bold tracking-[-0.01em] text-[#17251A]">
          完善资料
        </h1>
        <p className="mt-2 text-[13px] leading-5 text-[#5B6573]">
          起个昵称，方便同学在集市里认出你
        </p>
      </header>

      <form className="flex flex-1 flex-col px-6" onSubmit={handleSubmit}>
        <div className="flex flex-col items-center pt-4">
          <div className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#EAF7E6] text-[30px] font-semibold text-[#2F6B34]">
            {nickname.trim() ? (
              nickname.trim().slice(0, 1).toUpperCase()
            ) : (
              <UserRound size={32} strokeWidth={1.6} aria-hidden="true" />
            )}
          </div>
        </div>

        <label className="mt-8 block text-[13px] font-medium text-[#5B6573]">
          昵称
        </label>
        <input
          value={nickname}
          onChange={(event) => setNickname(event.target.value)}
          maxLength={12}
          placeholder="例如：小友"
          aria-label="昵称"
          className="mt-2 h-12 w-full rounded-2xl bg-[#F5F6F3] px-4 text-[16px] text-[#1F2937] outline-none placeholder:text-[#A3AAA3]"
        />
        <p className="mt-2 text-[12px] text-[#A6AEA6]">
          最多 12 个字，之后可以在「我的 → 个人资料」里修改
        </p>

        <div className="mt-4 flex items-start gap-2 rounded-2xl bg-[#F7FBF3] p-3">
          <ShieldCheck
            size={16}
            className="mt-0.5 shrink-0 text-[#2F6B34]"
            aria-hidden="true"
          />
          <p className="text-[12px] leading-5 text-[#5B6573]">
            当前为匿名登录，不会采集学号和手机号；档案只用于展示昵称和认证标签。
          </p>
        </div>

        {loading ? (
          <p className="mt-4 text-[13px] text-[#8A928A]">正在准备账号…</p>
        ) : null}

        {error ? (
          <p className="mt-4 text-[13px] leading-5 text-[#C2554A]">{error}</p>
        ) : null}

        {formError ? (
          <p className="mt-4 text-[13px] text-price" role="alert">
            {formError}
          </p>
        ) : null}

        <div className="mt-auto pt-8">
          <button
            type="submit"
            disabled={saving || loading}
            className="h-12 w-full rounded-[14px] bg-[#3DCF7E] text-[16px] font-semibold text-white active:opacity-90 disabled:opacity-60"
          >
            {saving ? "保存中…" : "完成，开始逛集市"}
          </button>
        </div>
      </form>
    </main>
  );
}
