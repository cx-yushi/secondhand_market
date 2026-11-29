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

      const {
        data: { session },
      } = await client.auth.getSession();

      let currentUser = session?.user ?? null;

      if (!currentUser) {
        const { data, error: signInError } =
          await client.auth.signInAnonymously();

        if (signInError) {
          if (!active) return;

          setError(
            signInError.message.toLowerCase().includes("disabled")
              ? "匿名登录未开启：请在 Supabase → Authentication → Sign In / Providers 打开 Anonymous sign-ins"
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

  // 已登录但没有昵称 → 去建档
  useEffect(() => {
    if (loading || !user) return;
    if (!profile && pathname !== "/onboarding") {
      router.replace("/onboarding");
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
