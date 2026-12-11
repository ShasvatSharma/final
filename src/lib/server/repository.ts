import crypto from "node:crypto";
import { MNT_GUIDELINES_VERSION, type MealSlot } from "@/lib/clinical/constants";
import {
  evaluateHomeCharting,
  evaluateOgttScreening,
} from "@/lib/clinical/evaluation";
import type {
  AppWorkspaceSnapshot,
  ChartingEvaluationRecord,
  DietPlan,
  GlucoseReading,
  OgttScreening,
  Profile,
} from "@/types/database";
import type { AuthContext } from "./auth-context";
import {
  getLocalWorkspace,
  saveLocalWorkspace,
} from "./local-store";
import {
  mapDietPlan,
  mapEvaluation,
  mapProfile,
  mapReading,
  mapScreening,
  type ChartingEvaluationRow,
  type DietPlanRow,
  type GlucoseReadingRow,
  type OgttScreeningRow,
  type ProfileRow,
} from "./mappers";

export async function getWorkspaceSnapshot(
  ctx: AuthContext
): Promise<AppWorkspaceSnapshot> {
  if (ctx.mode === "local") {
    const db = getLocalWorkspace(ctx.userId, ctx.fullName);
    return {
      mode: "local",
      user: {
        id: ctx.userId,
        email: ctx.email,
        fullName: db.profile.fullName || ctx.fullName,
      },
      profile: db.profile,
      screenings: [...db.screenings].sort((a, b) =>
        b.recordedAt.localeCompare(a.recordedAt)
      ),
      dietPlans: [...db.dietPlans].sort((a, b) =>
        b.startedAt.localeCompare(a.startedAt)
      ),
      readings: [...db.readings].sort((a, b) => {
        const dateCmp = b.loggedDate.localeCompare(a.loggedDate);
        return dateCmp !== 0 ? dateCmp : b.recordedAt.localeCompare(a.recordedAt);
      }),
      evaluations: [...db.evaluations].sort((a, b) =>
        b.evaluatedAt.localeCompare(a.evaluatedAt)
      ),
    };
  }

  const { supabase, userId } = ctx;

  let { data: profileData } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (!profileData) {
    const { data: insertedProfile, error: insertError } = await supabase
      .from("profiles")
      .insert({
        id: userId,
        full_name: ctx.fullName || "",
        diet_target_weeks: 2,
      })
      .select("*")
      .single();

    if (insertError) throw new Error(insertError.message);
    profileData = insertedProfile;
  }

  const [screeningsRes, plansRes, readingsRes, evalsRes] = await Promise.all([
    supabase
      .from("ogtt_screenings")
      .select("*")
      .eq("user_id", userId)
      .order("recorded_at", { ascending: false }),
    supabase
      .from("diet_plans")
      .select("*")
      .eq("user_id", userId)
      .order("started_at", { ascending: false }),
    supabase
      .from("glucose_readings")
      .select("*")
      .eq("user_id", userId)
      .order("logged_date", { ascending: false })
      .order("recorded_at", { ascending: false }),
    supabase
      .from("charting_evaluations")
      .select("*")
      .eq("user_id", userId)
      .order("evaluated_at", { ascending: false }),
  ]);

  if (screeningsRes.error) throw new Error(screeningsRes.error.message);
  if (plansRes.error) throw new Error(plansRes.error.message);
  if (readingsRes.error) throw new Error(readingsRes.error.message);
  if (evalsRes.error) throw new Error(evalsRes.error.message);

  const profile = mapProfile(profileData as ProfileRow);

  return {
    mode: "supabase",
    user: {
      id: userId,
      email: ctx.email,
      fullName: profile.fullName || ctx.fullName,
    },
    profile,
    screenings: (screeningsRes.data as OgttScreeningRow[]).map(mapScreening),
    dietPlans: (plansRes.data as DietPlanRow[]).map(mapDietPlan),
    readings: (readingsRes.data as GlucoseReadingRow[]).map(mapReading),
    evaluations: (evalsRes.data as ChartingEvaluationRow[]).map(mapEvaluation),
  };
}

export async function createOgttScreeningRecord(
  ctx: AuthContext,
  input: {
    fastingMgDl: number;
    oneHourMgDl: number;
    twoHourMgDl: number;
    notes: string | null;
    recordedAt?: string;
  }
) {
  const evaluation = evaluateOgttScreening({
    fastingMgDl: input.fastingMgDl,
    oneHourMgDl: input.oneHourMgDl,
    twoHourMgDl: input.twoHourMgDl,
  });

  const recordedAt = input.recordedAt ?? new Date().toISOString();

  if (ctx.mode === "local") {
    const db = getLocalWorkspace(ctx.userId, ctx.fullName);
    const record: OgttScreening = {
      id: crypto.randomUUID(),
      userId: ctx.userId,
      fastingMgDl: input.fastingMgDl,
      oneHourMgDl: input.oneHourMgDl,
      twoHourMgDl: input.twoHourMgDl,
      isGdmFlagged: evaluation.isGdmFlagged,
      notes: input.notes,
      recordedAt,
      createdAt: new Date().toISOString(),
    };
    db.screenings.unshift(record);
    saveLocalWorkspace(ctx.userId, db);
    return { record, evaluation };
  }

  const { data, error } = await ctx.supabase
    .from("ogtt_screenings")
    .insert({
      user_id: ctx.userId,
      fasting_mg_dl: input.fastingMgDl,
      one_hour_mg_dl: input.oneHourMgDl,
      two_hour_mg_dl: input.twoHourMgDl,
      is_gdm_flagged: evaluation.isGdmFlagged,
      notes: input.notes,
      recorded_at: recordedAt,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  return {
    record: mapScreening(data as OgttScreeningRow),
    evaluation,
  };
}

export async function createOrActivateDietPlan(
  ctx: AuthContext,
  input: {
    screeningId?: string | null;
    targetWeeks: number;
    checkedGuidelines: number[];
  }
): Promise<DietPlan> {
  if (ctx.mode === "local") {
    const db = getLocalWorkspace(ctx.userId, ctx.fullName);
    const now = new Date().toISOString();
    const plan: DietPlan = {
      id: crypto.randomUUID(),
      userId: ctx.userId,
      screeningId: input.screeningId ?? null,
      guidelinesVersion: MNT_GUIDELINES_VERSION,
      targetWeeks: input.targetWeeks,
      checkedGuidelines: input.checkedGuidelines,
      startedAt: now,
      completedAt: null,
      createdAt: now,
    };
    db.dietPlans.unshift(plan);
    saveLocalWorkspace(ctx.userId, db);
    return plan;
  }

  const { data, error } = await ctx.supabase
    .from("diet_plans")
    .insert({
      user_id: ctx.userId,
      screening_id: input.screeningId ?? null,
      guidelines_version: MNT_GUIDELINES_VERSION,
      target_weeks: input.targetWeeks,
      checked_guidelines: input.checkedGuidelines,
      started_at: new Date().toISOString(),
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return mapDietPlan(data as DietPlanRow);
}

export async function updateDietPlanRecord(
  ctx: AuthContext,
  input: {
    id: string;
    checkedGuidelines?: number[];
    completedAt?: string | null;
  }
): Promise<DietPlan | null> {
  if (ctx.mode === "local") {
    const db = getLocalWorkspace(ctx.userId, ctx.fullName);
    const target = db.dietPlans.find(
      (p) => p.id === input.id && p.userId === ctx.userId
    );
    if (!target) return null;
    if (input.checkedGuidelines !== undefined) {
      target.checkedGuidelines = input.checkedGuidelines;
    }
    if (input.completedAt !== undefined) {
      target.completedAt = input.completedAt;
    }
    saveLocalWorkspace(ctx.userId, db);
    return target;
  }

  const patch: Record<string, unknown> = {};
  if (input.checkedGuidelines !== undefined) {
    patch.checked_guidelines = input.checkedGuidelines;
  }
  if (input.completedAt !== undefined) {
    patch.completed_at = input.completedAt;
  }

  const { data, error } = await ctx.supabase
    .from("diet_plans")
    .update(patch)
    .eq("id", input.id)
    .eq("user_id", ctx.userId)
    .select("*")
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ? mapDietPlan(data as DietPlanRow) : null;
}

export async function listGlucoseReadings(
  ctx: AuthContext
): Promise<GlucoseReading[]> {
  if (ctx.mode === "local") {
    const db = getLocalWorkspace(ctx.userId, ctx.fullName);
    return [...db.readings].sort((a, b) => {
      const dateCmp = b.loggedDate.localeCompare(a.loggedDate);
      return dateCmp !== 0 ? dateCmp : b.recordedAt.localeCompare(a.recordedAt);
    });
  }

  const { data, error } = await ctx.supabase
    .from("glucose_readings")
    .select("*")
    .eq("user_id", ctx.userId)
    .order("logged_date", { ascending: false })
    .order("recorded_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data as GlucoseReadingRow[]).map(mapReading);
}

export async function createGlucoseReadingRecord(
  ctx: AuthContext,
  input: {
    loggedDate: string;
    mealSlot: MealSlot;
    valueMgDl: number;
    notes: string | null;
    recordedAt?: string;
  }
): Promise<GlucoseReading> {
  const recordedAt = input.recordedAt ?? new Date().toISOString();

  if (ctx.mode === "local") {
    const db = getLocalWorkspace(ctx.userId, ctx.fullName);
    const reading: GlucoseReading = {
      id: crypto.randomUUID(),
      userId: ctx.userId,
      loggedDate: input.loggedDate,
      mealSlot: input.mealSlot,
      valueMgDl: input.valueMgDl,
      notes: input.notes,
      recordedAt,
      createdAt: new Date().toISOString(),
    };
    db.readings.unshift(reading);
    saveLocalWorkspace(ctx.userId, db);
    return reading;
  }

  const { data, error } = await ctx.supabase
    .from("glucose_readings")
    .insert({
      user_id: ctx.userId,
      logged_date: input.loggedDate,
      meal_slot: input.mealSlot,
      value_mg_dl: input.valueMgDl,
      notes: input.notes,
      recorded_at: recordedAt,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return mapReading(data as GlucoseReadingRow);
}

export async function updateGlucoseReadingRecord(
  ctx: AuthContext,
  id: string,
  patch: {
    loggedDate?: string;
    mealSlot?: MealSlot;
    valueMgDl?: number;
    notes?: string | null;
  }
): Promise<GlucoseReading | null> {
  if (ctx.mode === "local") {
    const db = getLocalWorkspace(ctx.userId, ctx.fullName);
    const existing = db.readings.find(
      (r) => r.id === id && r.userId === ctx.userId
    );
    if (!existing) return null;
    if (patch.loggedDate !== undefined) existing.loggedDate = patch.loggedDate;
    if (patch.mealSlot !== undefined) existing.mealSlot = patch.mealSlot;
    if (patch.valueMgDl !== undefined) existing.valueMgDl = patch.valueMgDl;
    if (patch.notes !== undefined) existing.notes = patch.notes;
    saveLocalWorkspace(ctx.userId, db);
    return existing;
  }

  const dbPatch: Record<string, unknown> = {};
  if (patch.loggedDate !== undefined) dbPatch.logged_date = patch.loggedDate;
  if (patch.mealSlot !== undefined) dbPatch.meal_slot = patch.mealSlot;
  if (patch.valueMgDl !== undefined) dbPatch.value_mg_dl = patch.valueMgDl;
  if (patch.notes !== undefined) dbPatch.notes = patch.notes;

  const { data, error } = await ctx.supabase
    .from("glucose_readings")
    .update(dbPatch)
    .eq("id", id)
    .eq("user_id", ctx.userId)
    .select("*")
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ? mapReading(data as GlucoseReadingRow) : null;
}

export async function deleteGlucoseReadingRecord(
  ctx: AuthContext,
  id: string
): Promise<boolean> {
  if (ctx.mode === "local") {
    const db = getLocalWorkspace(ctx.userId, ctx.fullName);
    const before = db.readings.length;
    db.readings = db.readings.filter(
      (r) => !(r.id === id && r.userId === ctx.userId)
    );
    if (db.readings.length === before) return false;
    saveLocalWorkspace(ctx.userId, db);
    return true;
  }

  const { data, error } = await ctx.supabase
    .from("glucose_readings")
    .delete()
    .eq("id", id)
    .eq("user_id", ctx.userId)
    .select("id");

  if (error) throw new Error(error.message);
  return Array.isArray(data) && data.length > 0;
}

export async function evaluateAndSaveCharting(
  ctx: AuthContext
): Promise<ChartingEvaluationRecord> {
  const readings = await listGlucoseReadings(ctx);
  if (readings.length === 0) {
    throw new Error("Please log at least one glucose reading before evaluating.");
  }

  const evaluation = evaluateHomeCharting(
    readings.map((r) => ({
      id: r.id,
      loggedDate: r.loggedDate,
      mealSlot: r.mealSlot,
      valueMgDl: r.valueMgDl,
      notes: r.notes,
    }))
  );

  const now = new Date().toISOString();

  if (ctx.mode === "local") {
    const db = getLocalWorkspace(ctx.userId, ctx.fullName);
    const record: ChartingEvaluationRecord = {
      id: crypto.randomUUID(),
      userId: ctx.userId,
      status: evaluation.status,
      fastingCount: evaluation.metrics.fastingCount,
      fastingPassCount: evaluation.metrics.fastingPassCount,
      postMealCount: evaluation.metrics.postMealCount,
      postMealUnder120Count: evaluation.metrics.postMealUnder120Count,
      postMealOver120Count: evaluation.metrics.postMealOver120Count,
      summaryJson: evaluation,
      evaluatedAt: now,
      createdAt: now,
    };
    db.evaluations.unshift(record);
    saveLocalWorkspace(ctx.userId, db);
    return record;
  }

  const { data, error } = await ctx.supabase
    .from("charting_evaluations")
    .insert({
      user_id: ctx.userId,
      status: evaluation.status,
      fasting_count: evaluation.metrics.fastingCount,
      fasting_pass_count: evaluation.metrics.fastingPassCount,
      post_meal_count: evaluation.metrics.postMealCount,
      post_meal_under_120_count: evaluation.metrics.postMealUnder120Count,
      post_meal_over_120_count: evaluation.metrics.postMealOver120Count,
      summary_json: evaluation,
      evaluated_at: now,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return mapEvaluation(data as ChartingEvaluationRow);
}

export async function updateProfileRecord(
  ctx: AuthContext,
  input: { fullName: string; dietTargetWeeks?: number }
): Promise<Profile> {
  if (ctx.mode === "local") {
    const db = getLocalWorkspace(ctx.userId, ctx.fullName);
    db.profile.fullName = input.fullName;
    if (input.dietTargetWeeks !== undefined) {
      db.profile.dietTargetWeeks = input.dietTargetWeeks;
    }
    db.profile.updatedAt = new Date().toISOString();
    saveLocalWorkspace(ctx.userId, db);
    return db.profile;
  }

  const patch: Record<string, unknown> = {
    full_name: input.fullName,
  };
  if (input.dietTargetWeeks !== undefined) {
    patch.diet_target_weeks = input.dietTargetWeeks;
  }

  const { data, error } = await ctx.supabase
    .from("profiles")
    .update(patch)
    .eq("id", ctx.userId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return mapProfile(data as ProfileRow);
}
