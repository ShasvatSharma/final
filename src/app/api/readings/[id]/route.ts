import { NextResponse } from "next/server";
import { readingUpdateSchema } from "@/lib/clinical/validation";
import { jsonError, parseValidatedBody, withAuth } from "@/lib/server/http";
import {
  deleteGlucoseReadingRecord,
  updateGlucoseReadingRecord,
} from "@/lib/server/repository";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) {
    return jsonError("Missing reading id.", 400);
  }

  return withAuth(async (ctx) => {
    const parsed = await parseValidatedBody(request, readingUpdateSchema);
    if (!parsed.success) return parsed.response;

    const updated = await updateGlucoseReadingRecord(ctx, id, parsed.data);
    if (!updated) {
      return jsonError("Glucose reading not found or access denied.", 404);
    }

    return NextResponse.json({ reading: updated });
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) {
    return jsonError("Missing reading id.", 400);
  }

  return withAuth(async (ctx) => {
    const deleted = await deleteGlucoseReadingRecord(ctx, id);
    if (!deleted) {
      return jsonError("Glucose reading not found or access denied.", 404);
    }

    return NextResponse.json({ ok: true, id });
  });
}
