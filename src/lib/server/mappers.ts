import type { MealSlot } from "@/lib/clinical/constants";
import type {
  EvaluationStatus,
  HomeChartingEvaluationResult,
} from "@/lib/clinical/evaluation";
import type {
  ChartingEvaluationRecord,
  DietPlan,
  GlucoseReading,
  OgttScreening,
  Profile,
} from "@/types/database";

export interface ProfileRow {
  id: string;
  full_name: string | null;
  diet_target_weeks: number;
  created_at: string;
  updated_at: string;
}

export interface OgttScreeningRow {
  id: string;
  user_id: string;
  fasting_mg_dl: number;
  one_hour_mg_dl: number;
  two_hour_mg_dl: number;
  is_gdm_flagged: boolean;
  notes: string | null;
  recorded_at: string;
  created_at: string;
}

export interface DietPlanRow {
  id: string;
  user_id: string;
  screening_id: string | null;
  guidelines_version: string;
  target_weeks: number;
  checked_guidelines: number[] | null;
  started_at: string;
  completed_at: string | null;
  created_at: string;
}

export interface GlucoseReadingRow {
  id: string;
  user_id: string;
  logged_date: string;
  meal_slot: MealSlot;
  value_mg_dl: number;
  notes: string | null;
  recorded_at: string;
  created_at: string;
}

export interface ChartingEvaluationRow {
  id: string;
  user_id: string;
  status: EvaluationStatus;
  fasting_count: number;
  fasting_pass_count: number;
  post_meal_count: number;
  post_meal_under_120_count: number;
  post_meal_over_120_count: number;
  summary_json: HomeChartingEvaluationResult;
  evaluated_at: string;
  created_at: string;
}

export function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    fullName: row.full_name ?? "",
    dietTargetWeeks: Number(row.diet_target_weeks ?? 2),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapScreening(row: OgttScreeningRow): OgttScreening {
  return {
    id: row.id,
    userId: row.user_id,
    fastingMgDl: Number(row.fasting_mg_dl),
    oneHourMgDl: Number(row.one_hour_mg_dl),
    twoHourMgDl: Number(row.two_hour_mg_dl),
    isGdmFlagged: Boolean(row.is_gdm_flagged),
    notes: row.notes,
    recordedAt: row.recorded_at,
    createdAt: row.created_at,
  };
}

export function mapDietPlan(row: DietPlanRow): DietPlan {
  return {
    id: row.id,
    userId: row.user_id,
    screeningId: row.screening_id,
    guidelinesVersion: row.guidelines_version,
    targetWeeks: Number(row.target_weeks),
    checkedGuidelines: Array.isArray(row.checked_guidelines)
      ? row.checked_guidelines.map(Number)
      : [],
    startedAt: row.started_at,
    completedAt: row.completed_at,
    createdAt: row.created_at,
  };
}

export function mapReading(row: GlucoseReadingRow): GlucoseReading {
  return {
    id: row.id,
    userId: row.user_id,
    loggedDate: row.logged_date,
    mealSlot: row.meal_slot,
    valueMgDl: Number(row.value_mg_dl),
    notes: row.notes,
    recordedAt: row.recorded_at,
    createdAt: row.created_at,
  };
}

export function mapEvaluation(
  row: ChartingEvaluationRow
): ChartingEvaluationRecord {
  return {
    id: row.id,
    userId: row.user_id,
    status: row.status,
    fastingCount: Number(row.fasting_count),
    fastingPassCount: Number(row.fasting_pass_count),
    postMealCount: Number(row.post_meal_count),
    postMealUnder120Count: Number(row.post_meal_under_120_count),
    postMealOver120Count: Number(row.post_meal_over_120_count),
    summaryJson: row.summary_json,
    evaluatedAt: row.evaluated_at,
    createdAt: row.created_at,
  };
}
