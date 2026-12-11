import { NextResponse } from "next/server";
import type { z } from "zod";
import { resolveAuthContext, type AuthContext } from "./auth-context";

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    {
      error: message,
      ...(details !== undefined ? { details } : {}),
    },
    { status }
  );
}

export async function withAuth(
  handler: (ctx: AuthContext) => Promise<NextResponse>
): Promise<NextResponse> {
  const ctx = await resolveAuthContext();
  if (!ctx) {
    return jsonError("Authentication required.", 401);
  }
  try {
    return await handler(ctx);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "An unexpected server error occurred.";
    return jsonError(message, 500);
  }
}

export async function parseValidatedBody<T extends z.ZodTypeAny>(
  request: Request,
  schema: T
): Promise<
  { success: true; data: z.infer<T> } | { success: false; response: NextResponse }
> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return {
      success: false,
      response: jsonError("Invalid JSON request body.", 400),
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      success: false,
      response: jsonError(
        firstIssue?.message ?? "Validation failed.",
        400,
        parsed.error.flatten().fieldErrors
      ),
    };
  }

  return { success: true, data: parsed.data };
}
