import { NextResponse } from "next/server";
import {
  dietPlanCreateSchema,
  dietPlanUpdateSchema,
} from "@/lib/clinical/validation";
import { jsonError, parseValidatedBody, withAuth } from "@/lib/server/http";
import {
  createOrActivateDietPlan,
  updateDietPlanRecord,
} from "@/lib/server/repository";

export async function POST(request: Request) {
  return withAuth(async (ctx) => {
    const parsed = await parseValidatedBody(request, dietPlanCreateSchema);
    if (!parsed.success) return parsed.response;

    const plan = await createOrActivateDietPlan(ctx, {
      screeningId: parsed.data.screeningId ?? null,
      targetWeeks: parsed.data.targetWeeks,
      checkedGuidelines: parsed.data.checkedGuidelines,
    });

    return NextResponse.json({ plan }, { status: 201 });
  });
}

export async function PATCH(request: Request) {
  return withAuth(async (ctx) => {
    const parsed = await parseValidatedBody(request, dietPlanUpdateSchema);
    if (!parsed.success) return parsed.response;

    const plan = await updateDietPlanRecord(ctx, parsed.data);
    if (!plan) {
      return jsonError("Diet plan not found.", 404);
    }

    return NextResponse.json({ plan });
  });
}
