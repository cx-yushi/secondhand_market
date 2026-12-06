"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";

import { SUPABASE_CONFIG_ERROR, supabase } from "@/lib/supabase";

export type Profile = {
  id: string;
  nickname: string;
  avatar_url: string | null;
  dorm_building: string | null;
  is_verified: boolean;
  created_at: string;
};

type AuthContextValue = {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  error: string;
  refreshProfile: () => Promise<Profile | null>;
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  loading: true,
  error: "",
  refreshProfile: async () => null,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadProfile = useCallback(async (userId: string) => {
    const client = supabase;
    if (!client) return null;

    const { data, error: profileError } = await client
      .from("profiles")
      .select("id, nickname, avatar_url, dorm_building, is_verified, created_at")
      .eq("id", userId)
      .maybeSingle();

    if (profileError) {
      setError(`读取档案失败：${profileError.message}`);
      return null;
    }

    const nextProfile = (data as Profile | null) ?? null;
    setProfile(nextProfile);
    return nextProfile;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) return null;
    return loadProfile(user.id);
  }, [loadProfile, user]);

  useEffect(() => {
    const client = supabase;

    if (!client) {
      setError(SUPABASE_CONFIG_ERROR);
      setLoading(false);
      return;
    }

    let active = true;

    async function init() {
      if (!client) return;

      let session: Awaited<
        ReturnType<typeof client.auth.getSession>
      >["data"]["session"] = null;

      try {
        const result = await client.auth.getSession();
        session = result.data.session;
      } catch (sessionError) {
        if (!active) return;
        setError(
          `读取登录状态失败：${
            sessionError instanceof Error ? sessionError.message : "未知错误"
          }（浏览器是否拦截了本地存储或第三方请求？）`,
        );
        setLoading(false);
        return;
      }

      let currentUser = session?.user ?? null;

      if (!currentUser) {
        let signInResult: Awaited<
          ReturnType<typeof client.auth.signInAnonymously>
        >;

        try {
          signInResult = await client.auth.signInAnonymously();
        } catch (thrownError) {
          if (!active) return;
          setError(
            `登录请求失败：${
              thrownError instanceof Error ? thrownError.message : "未知错误"
            }（浏览器可能拦截了发往 supabase.co 的请求）`,
          );
          setLoading(false);
          return;
        }

        const { data, error: signInError } = signInResult;

        if (signInError) {
          if (!active) return;

          const message = signInError.message.toLowerCase();
          setError(
            message.includes("disabled")
              ? "匿名登录未开启：请在 Supabase → Authentication → Sign In / Providers 打开 Anonymous sign-ins"
              : message.includes("abort") || message.includes("timeout")
                ? "连接 Supabase 超时：请检查网络（代理、防火墙或校园网可能拦截了 supabase.co）"
                : `登录失败：${signInError.message}`,
          );
          setLoading(false);
          return;
        }

        currentUser = data.user ?? null;
      }

      if (!active) return;

      setUser(currentUser);
      if (currentUser) await loadProfile(currentUser.id);
      if (active) setLoading(false);
    }

    init();

    return () => {
      active = false;
    };
  }, [loadProfile]);

  // 首页、商品详情允许未建档浏览（分享链接给同学时先能看到内容）；
  // 只有需要身份的操作页面才强制去建档，并带上返回地址。
  useEffect(() => {
    if (loading || !user) return;
    if (profile || pathname === "/onboarding") return;

    const gated =
      pathname === "/publish" ||
      pathname === "/messages" ||
      pathname === "/me" ||
      pathname.startsWith("/me/");

    if (gated) {
      router.replace(`/onboarding?next=${encodeURIComponent(pathname)}`);
    }
  }, [loading, user, profile, pathname, router]);

  return (
    <AuthContext.Provider value={{ user, profile, loading, error, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
