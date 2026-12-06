"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Camera } from "lucide-react";

import PageHeader from "@/components/layout/PageHeader";
import { useAuth } from "@/lib/auth";
import { BUILDINGS } from "@/lib/constants";
import {
  AVATARS_BUCKET,
  PROFILES_TABLE,
  SUPABASE_CONFIG_ERROR,
  supabase,
} from "@/lib/supabase";

const MAX_AVATAR_SIZE = 5 * 1024 * 1024;

export default function ProfileEditPage() {
  const { user, profile, loading, refreshProfile } = useAuth();

  const [nickname, setNickname] = useState("");
  const [building, setBuilding] = useState(BUILDINGS[0]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState("");
  const [formError, setFormError] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!profile) return;
    setNickname(profile.nickname);
    setBuilding(profile.dorm_building ?? BUILDINGS[0]);
  }, [profile]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function handleAvatarPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const client = supabase;
    if (!client) {
      setFormError(SUPABASE_CONFIG_ERROR);
      return;
    }
    if (!user) {
      setFormError("登录还没完成，请刷新页面重试");
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      setFormError("头像不能超过 5MB");
      return;
    }

    setUploading(true);
    setFormError("");

    const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${user.id}-${Date.now()}.${extension}`;

    const { error: uploadError } = await client.storage
      .from(AVATARS_BUCKET)
      .upload(path, file, {
        cacheControl: "3600",
        upsert: true,
        contentType: file.type,
      });

    if (uploadError) {
      setFormError(`头像上传失败：${uploadError.message}`);
      setUploading(false);
      return;
    }

    const { data } = client.storage.from(AVATARS_BUCKET).getPublicUrl(path);

    const { data: updated, error: updateError } = await client
      .from(PROFILES_TABLE)
      .update({ avatar_url: data.publicUrl })
      .eq("id", user.id)
      .select("id");

    if (updateError || !updated || updated.length === 0) {
      setFormError(
        updateError
          ? `保存头像失败：${updateError.message}`
          : "保存头像失败：没有权限更新当前档案",
      );
      setUploading(false);
      return;
    }

    await refreshProfile();
    setUploading(false);
    setToast("头像已更新");
  }

  async function handleSave() {
    const value = nickname.trim();
    if (!value) {
      setFormError("昵称不能为空");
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

    const { data: updated, error } = await supabase
      .from(PROFILES_TABLE)
      .update({ nickname: value, dorm_building: building })
      .eq("id", user.id)
      .select("id");

    if (error || !updated || updated.length === 0) {
      setFormError(
        error ? `保存失败：${error.message}` : "保存失败：没有权限更新当前档案",
      );
      setSaving(false);
      return;
    }

    await refreshProfile();
    setSaving(false);
    setSaved(true);
    setToast("资料已保存");
  }

  return (
    <main className="min-h-dvh bg-[#F4F5F1] pb-10">
      <PageHeader title="个人资料" />

      <div className="px-4 pt-4">
        <section className="rounded-2xl bg-white px-4 py-6 shadow-[0_2px_10px_rgba(31,41,55,0.04)]">
          <div className="flex flex-col items-center">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt="头像"
                className="h-[72px] w-[72px] rounded-full object-cover"
              />
            ) : (
              <div className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-[#EAF7E6] text-[28px] font-semibold text-[#2F6B34]">
                {loading ? (
                  <span className="h-6 w-6 animate-pulse rounded-full bg-white" />
                ) : (
                  nickname.trim().slice(0, 1).toUpperCase() || "?"
                )}
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(event) => void handleAvatarPick(event)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="mt-3 flex items-center gap-1.5 rounded-full bg-[#F5F6F3] px-3 py-1.5 text-[13px] text-[#5B6573] disabled:opacity-60"
            >
              <Camera size={14} aria-hidden="true" />
              {uploading ? "上传中…" : "更换头像"}
            </button>
          </div>
        </section>

        <section className="mt-3 overflow-hidden rounded-2xl bg-white shadow-[0_2px_10px_rgba(31,41,55,0.04)]">
          <div className="flex items-center gap-3 border-b border-[#F0F2EE] px-4 py-4">
            <span className="w-16 shrink-0 text-[15px] text-[#5B6573]">
              昵称
            </span>
            <input
              value={nickname}
              onChange={(event) => {
                setNickname(event.target.value);
                setSaved(false);
              }}
              maxLength={12}
              aria-label="昵称"
              placeholder="输入昵称"
              className="min-w-0 flex-1 bg-transparent text-[15px] text-[#1F2937] outline-none placeholder:text-[#A3AAA3]"
            />
          </div>

          <div className="px-4 py-4">
            <p className="text-[15px] text-[#5B6573]">所在楼栋</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {BUILDINGS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setBuilding(item);
                    setSaved(false);
                  }}
                  aria-pressed={building === item}
                  className={`h-9 rounded-full px-4 text-[14px] ${
                    building === item
                      ? "bg-[#3DCF7E] font-semibold text-white"
                      : "bg-[#F5F6F3] text-[#5B6573]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </section>

        {formError ? (
          <p className="mt-4 text-[13px] text-price" role="alert">
            {formError}
          </p>
        ) : null}

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving || loading || saved}
          className={`mt-6 h-12 w-full rounded-[14px] text-[16px] font-semibold transition-colors ${
            saved
              ? "bg-[#EAF7E6] text-[#2F6B34]"
              : "bg-[#3DCF7E] text-white active:opacity-90 disabled:opacity-60"
          }`}
        >
          {saving ? "保存中…" : saved ? "已保存" : "保存"}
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
