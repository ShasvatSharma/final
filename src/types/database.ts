import type { MealSlot } from "@/lib/clinical/constants";
import type {
  EvaluationStatus,
  HomeChartingEvaluationResult,
} from "@/lib/clinical/evaluation";

export interface Profile {
  id: string;
  fullName: string;
  dietTargetWeeks: number;
  createdAt: string;
  updatedAt: string;
}

export interface OgttScreening {
  id: string;
  userId: string;
  fastingMgDl: number;
  oneHourMgDl: number;
  twoHourMgDl: number;
  isGdmFlagged: boolean;
  notes: string | null;
  recordedAt: string;
  createdAt: string;
}

export interface DietPlan {
  id: string;
  userId: string;
  screeningId: string | null;
  guidelinesVersion: string;
  targetWeeks: number;
  checkedGuidelines: number[];
  startedAt: string;
  completedAt: string | null;
  createdAt: string;
}

export interface GlucoseReading {
  id: string;
  userId: string;
  loggedDate: string;
  mealSlot: MealSlot;
  valueMgDl: number;
  notes: string | null;
  recordedAt: string;
  createdAt: string;
}

export interface ChartingEvaluationRecord {
  id: string;
  userId: string;
  status: EvaluationStatus;
  fastingCount: number;
  fastingPassCount: number;
  postMealCount: number;
  postMealUnder120Count: number;
  postMealOver120Count: number;
  summaryJson: HomeChartingEvaluationResult;
  evaluatedAt: string;
  createdAt: string;
}

export interface AppWorkspaceSnapshot {
  mode: "supabase" | "local";
  user: {
    id: string;
    email: string;
    fullName: string;
  };
  profile: Profile;
  screenings: OgttScreening[];
  dietPlans: DietPlan[];
  readings: GlucoseReading[];
  evaluations: ChartingEvaluationRecord[];
}
