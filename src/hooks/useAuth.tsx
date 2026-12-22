"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import type { CornerRole } from "@/lib/corner";

export interface Profile {
  id: string;
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  phone: string | null;
  location: string | null;
  created_at: string;
  updated_at: string;
}

type Me = { user: { id: string; email: string }; profile: Profile; is_admin: boolean; is_media: boolean; corner_role: CornerRole | null };
type Outcome = Promise<{ error: Error | null }>;

interface AuthContextType {
  user: Me["user"] | null;
  profile: Profile | null;
  isLoading: boolean;
  isAdmin: boolean;
  /** On the media team, or an admin. */
  isMedia: boolean;
  /** Set for the super admin and the admins of Billionaire's Corner. */
  cornerRole: CornerRole | null;
  signIn: (email: string, password: string) => Outcome;
  signUp: (email: string, password: string, displayName: string, phone: string) => Outcome;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<Pick<Profile, "display_name" | "bio" | "phone" | "location" | "avatar_url">>) => Outcome;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    const { data, error } = await api.get<Me | null>("me");
    // A dropped connection shouldn't look like being signed out.
    if (!error) setMe(data);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo<AuthContextType>(() => ({
    user: me?.user ?? null,
    profile: me?.profile ?? null,
    isAdmin: me?.is_admin ?? false,
    isMedia: me?.is_media ?? false,
    cornerRole: me?.corner_role ?? null,
    isLoading,
    refresh,
    signIn: async (email, password) => {
      const { error } = await api.post("auth/signin", { email, password });
      if (!error) await refresh();
      return { error };
    },
    signUp: async (email, password, displayName, phone) => {
      const { error } = await api.post("auth/signup", { email, password, display_name: displayName, phone });
      if (!error) await refresh();
      return { error };
    },
    signOut: async () => {
      await api.post("auth/signout");
      setMe(null);
    },
    updateProfile: async (updates) => {
      const { data, error } = await api.patch<Me>("me", updates);
      if (data) setMe(data);
      return { error };
    },
  }), [me, isLoading, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
