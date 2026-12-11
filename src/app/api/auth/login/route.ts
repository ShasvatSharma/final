import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  LOCAL_USER_COOKIE,
  resolveAuthContext,
} from "@/lib/server/auth-context";
import {
  clearLocalWorkspace,
  getLocalWorkspace,
  normalizeLoginName,
  userIdForName,
} from "@/lib/server/local-store";
import { jsonError, parseValidatedBody } from "@/lib/server/http";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const nameLoginSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Please enter a name or ID to continue.")
    .max(100, "Name must be 100 characters or fewer."),
});

function buildSyntheticCredentials(normalizedName: string, secret: string) {
  const slug = crypto
    .createHash("sha256")
    .update(normalizedName)
    .digest("hex")
    .slice(0, 24);
  const password =
    crypto
      .createHmac("sha256", secret)
      .update(normalizedName)
      .digest("hex")
      .slice(0, 32) + "Aa1!";

  return {
    email: `u.${slug}@bloomsugar.app`,
    password,
  };
}

export async function POST(request: Request) {
  const parsed = await parseValidatedBody(request, nameLoginSchema);
  if (!parsed.success) return parsed.response;

  const displayName = parsed.data.name.trim();
  const normalizedName = normalizeLoginName(displayName);
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (isSupabaseConfigured() && serviceRoleKey) {
    try {
      const supabase = await createSupabaseServerClient();
      const { email, password } = buildSyntheticCredentials(
        normalizedName,
        serviceRoleKey
      );

      // 1. Existing user returning with the same name -> sign directly into their saved Supabase data
      const { data: existingSignIn, error: signInErr } =
        await supabase.auth.signInWithPassword({ email, password });

      if (!signInErr && existingSignIn.user) {
        return NextResponse.json({
          ok: true,
          mode: "supabase",
          name: displayName,
        });
      }

      // 2. First time seeing this name -> create confirmed Supabase Auth user, then sign in
      const adminClient = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        serviceRoleKey,
        {
          auth: { autoRefreshToken: false, persistSession: false },
        }
      );

      const { error: createErr } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: displayName,
          login_name: normalizedName,
        },
      });

      if (createErr) {
        return jsonError(createErr.message, 500);
      }

      const { error: secondSignInErr } =
        await supabase.auth.signInWithPassword({ email, password });

      if (secondSignInErr) {
        return jsonError(secondSignInErr.message, 500);
      }

      return NextResponse.json({
        ok: true,
        mode: "supabase",
        name: displayName,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to sign in with Supabase.";
      return jsonError(message, 500);
    }
  }

  // Fallback local storage keyed by normalized name when Supabase isn't configured
  const userId = userIdForName(normalizedName);
  getLocalWorkspace(userId, displayName);

  const payload = Buffer.from(
    JSON.stringify({ name: displayName }),
    "utf-8"
  ).toString("base64url");

  const response = NextResponse.json({
    ok: true,
    mode: "local",
    name: displayName,
  });
  response.cookies.set(LOCAL_USER_COOKIE, payload, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}

export async function PATCH() {
  const ctx = await resolveAuthContext();
  if (!ctx || ctx.mode !== "local") {
    return jsonError("Local session not active.", 401);
  }
  clearLocalWorkspace(ctx.userId, ctx.fullName);
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut();
    } catch {
      // Safe fallback
    }
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(LOCAL_USER_COOKIE);
  return response;
}
