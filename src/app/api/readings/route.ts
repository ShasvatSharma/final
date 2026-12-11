import { NextResponse } from "next/server";
import {
  readingCreateSchema,
} from "@/lib/clinical/validation";
import { parseValidatedBody, withAuth } from "@/lib/server/http";
import {
  createGlucoseReadingRecord,
  listGlucoseReadings,
} from "@/lib/server/repository";

export async function GET() {
  return withAuth(async (ctx) => {
    const readings = await listGlucoseReadings(ctx);
    return NextResponse.json({ readings });
  });
}

export async function POST(request: Request) {
  return withAuth(async (ctx) => {
    const parsed = await parseValidatedBody(request, readingCreateSchema);
    if (!parsed.success) return parsed.response;

    const reading = await createGlucoseReadingRecord(ctx, {
      loggedDate: parsed.data.loggedDate,
      mealSlot: parsed.data.mealSlot,
      valueMgDl: parsed.data.valueMgDl,
      notes: parsed.data.notes ?? null,
      recordedAt: parsed.data.recordedAt,
    });

    return NextResponse.json({ reading }, { status: 201 });
  });
}
