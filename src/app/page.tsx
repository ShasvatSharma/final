import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { resolveAuthContext } from "@/lib/server/auth-context";
import { getWorkspaceSnapshot } from "@/lib/server/repository";
import { GdmCompanionApp } from "@/components/GdmCompanionApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabaseConfigured = isSupabaseConfigured();
  const ctx = await resolveAuthContext();

  if (!ctx) {
    redirect("/login");
  }

  let snapshot = null;
  try {
    snapshot = await getWorkspaceSnapshot(ctx);
  } catch {
    snapshot = null;
  }

  if (!snapshot) {
    redirect("/login");
  }

  return (
    <GdmCompanionApp
      initialAuthenticated={true}
      initialSupabaseConfigured={supabaseConfigured}
      initialSnapshot={snapshot}
    />
  );
}
