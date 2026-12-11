import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { resolveAuthContext } from "@/lib/server/auth-context";
import { getWorkspaceSnapshot } from "@/lib/server/repository";

export async function GET() {
  const supabaseConfigured = isSupabaseConfigured();
  const ctx = await resolveAuthContext();

  if (!ctx) {
    return NextResponse.json({
      authenticated: false,
      supabaseConfigured,
      snapshot: null,
    });
  }

  try {
    const snapshot = await getWorkspaceSnapshot(ctx);
    return NextResponse.json({
      authenticated: true,
      supabaseConfigured,
      snapshot,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load workspace.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
