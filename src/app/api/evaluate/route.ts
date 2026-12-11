import { NextResponse } from "next/server";
import { jsonError, withAuth } from "@/lib/server/http";
import { evaluateAndSaveCharting } from "@/lib/server/repository";

export async function POST() {
  return withAuth(async (ctx) => {
    try {
      const evaluation = await evaluateAndSaveCharting(ctx);
      return NextResponse.json({ evaluation }, { status: 201 });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to evaluate readings.";
      const status = message.includes("log at least one") ? 400 : 500;
      return jsonError(message, status);
    }
  });
}
