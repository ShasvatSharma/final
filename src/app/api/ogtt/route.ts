import { NextResponse } from "next/server";
import { ogttCreateSchema } from "@/lib/clinical/validation";
import { parseValidatedBody, withAuth } from "@/lib/server/http";
import { createOgttScreeningRecord } from "@/lib/server/repository";

export async function POST(request: Request) {
  return withAuth(async (ctx) => {
    const parsed = await parseValidatedBody(request, ogttCreateSchema);
    if (!parsed.success) return parsed.response;

    const result = await createOgttScreeningRecord(ctx, {
      fastingMgDl: parsed.data.fastingMgDl,
      oneHourMgDl: parsed.data.oneHourMgDl,
      twoHourMgDl: parsed.data.twoHourMgDl,
      notes: parsed.data.notes ?? null,
      recordedAt: parsed.data.recordedAt,
    });

    return NextResponse.json(result, { status: 201 });
  });
}
