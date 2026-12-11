import { NextResponse } from "next/server";
import { profileUpdateSchema } from "@/lib/clinical/validation";
import { parseValidatedBody, withAuth } from "@/lib/server/http";
import { updateProfileRecord } from "@/lib/server/repository";

export async function PATCH(request: Request) {
  return withAuth(async (ctx) => {
    const parsed = await parseValidatedBody(request, profileUpdateSchema);
    if (!parsed.success) return parsed.response;

    const profile = await updateProfileRecord(ctx, parsed.data);
    return NextResponse.json({ profile });
  });
}
