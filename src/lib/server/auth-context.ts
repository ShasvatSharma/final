import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizeLoginName, userIdForName } from "./local-store";

export const LOCAL_USER_COOKIE = "gdm_user_session";

export interface LocalUserSessionPayload {
  name: string;
}

export type AuthContext =
  | {
      mode: "supabase";
      userId: string;
      email: string;
      fullName: string;
      supabase: SupabaseClient;
    }
  | {
      mode: "local";
      userId: string;
      email: string;
      fullName: string;
    };

export async function resolveAuthContext(): Promise<AuthContext | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      return {
        mode: "supabase",
        userId: user.id,
        email: user.email ?? "",
        fullName:
          (user.user_metadata?.full_name as string | undefined) ??
          (user.user_metadata?.name as string | undefined) ??
          "",
        supabase,
      };
    }
  }

  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(LOCAL_USER_COOKIE)?.value;
  if (rawCookie) {
    try {
      const parsed = JSON.parse(
        Buffer.from(rawCookie, "base64url").toString("utf-8")
      ) as Partial<LocalUserSessionPayload>;
      if (parsed.name && parsed.name.trim().length > 0) {
        const displayName = parsed.name.trim();
        const normalized = normalizeLoginName(displayName);
        return {
          mode: "local",
          userId: userIdForName(normalized),
          email: displayName,
          fullName: displayName,
        };
      }
    } catch {
      return null;
    }
  }

  return null;
}
