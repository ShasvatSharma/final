import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { resolveAuthContext } from "@/lib/server/auth-context";
import { LoginClient } from "@/components/LoginClient";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const ctx = await resolveAuthContext();
  if (ctx) {
    redirect("/");
  }

  return <LoginClient supabaseConfigured={isSupabaseConfigured()} />;
}
