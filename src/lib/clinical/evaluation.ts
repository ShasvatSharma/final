import { MealSlot, OGTT_CUTOFFS } from "./constants";

export interface OgttInput {
  fastingMgDl: number;
  oneHourMgDl: number;
  twoHourMgDl: number;
}

export interface OgttMetricBreakdown {
  key: "fasting" | "one_hour" | "two_hour";
  label: string;
  valueMgDl: number;
  cutoffMgDl: number;
  status: "normal" | "elevated";
  differenceFromCutoff: number;
}

export interface OgttEvaluationResult {
  isGdmFlagged: boolean;
  flaggedCount: number;
  metrics: OgttMetricBreakdown[];
  headline: string;
  guidance: string;
  nextStep: "mnt_guidance" | "routine_care";
}

/**
 * Evaluates hospital 75g OGTT results (mg/dL) against IADPSG/WHO cutoffs:
 * - Fasting >= 92 mg/dL
 * - 1-Hour >= 180 mg/dL
 * - 2-Hour >= 153 mg/dL
 * Any single value >= its cutoff flags GDM care pathway and unlocks 2-week MNT guidance.
 */
export function evaluateOgttScreening(input: OgttInput): OgttEvaluationResult {
  const rawMetrics: Array<{
    key: OgttMetricBreakdown["key"];
    label: string;
    valueMgDl: number;
    cutoffMgDl: number;
  }> = [
    {
      key: "fasting",
      label: "Fasting (F)",
      valueMgDl: input.fastingMgDl,
      cutoffMgDl: OGTT_CUTOFFS.fasting,
    },
    {
      key: "one_hour",
      label: "1-Hour Post-Load (1 hr)",
      valueMgDl: input.oneHourMgDl,
      cutoffMgDl: OGTT_CUTOFFS.oneHour,
    },
    {
      key: "two_hour",
      label: "2-Hour Post-Load (2 hr)",
      valueMgDl: input.twoHourMgDl,
      cutoffMgDl: OGTT_CUTOFFS.twoHour,
    },
  ];

  const metrics: OgttMetricBreakdown[] = rawMetrics.map((m) => {
    const isElevated = m.valueMgDl >= m.cutoffMgDl;
    return {
      ...m,
      status: isElevated ? "elevated" : "normal",
      differenceFromCutoff: Number((m.valueMgDl - m.cutoffMgDl).toFixed(1)),
    };
  });

  const flaggedMetrics = metrics.filter((m) => m.status === "elevated");
  const isGdmFlagged = flaggedMetrics.length > 0;

  if (isGdmFlagged) {
    const flaggedNames = flaggedMetrics.map((m) => m.label).join(", ");
    return {
      isGdmFlagged: true,
      flaggedCount: flaggedMetrics.length,
      metrics,
      headline: "2-Week Medical Nutrition Therapy (MNT) Recommended",
      guidance: `${flaggedNames} met or exceeded the screening threshold. This is very common and manageable—starting gentle, structured meal habits and home blood sugar charting for the next 2 weeks is the best first step.`,
      nextStep: "mnt_guidance",
    };
  }

  return {
    isGdmFlagged: false,
    flaggedCount: 0,
    metrics,
    headline: "All OGTT Readings Within Normal Screening Range",
    guidance:
      "Every reading is below the standard screening cutoff. Continue your routine antenatal follow-ups with your obstetric care team, and feel free to keep healthy balanced meals in mind.",
    nextStep: "routine_care",
  };
}

// ============================================================================
// Home Blood Glucose Charting Evaluation
// ============================================================================

export interface GlucoseReadingInput {
  id?: string;
  loggedDate: string; // YYYY-MM-DD
  mealSlot: MealSlot;
  valueMgDl: number;
  notes?: string | null;
}

export interface ChartingRuleConfig {
  /** Fasting target is strictly less than this value (< 95 mg/dL). */
  fastingTargetMgDl: number;
  /** 2-hour post-meal target is strictly less than this value (< 120 mg/dL). */
  postMealTargetMgDl: number;
  /** Numerator of the configurable 6/8 post-meal criteria. */
  postMealCriteriaNumerator: number;
  /** Denominator of the configurable 6/8 post-meal criteria. */
  postMealCriteriaDenominator: number;
  /**
   * Controls how the 6/8 post-meal rule is interpreted:
   * - 'min_pass_ratio': Continue MNT requires >= 6/8 (75%) of post-meal readings < 120 mg/dL
   *   (equivalently, breaching occurs when < 75% pass).
   * - 'min_breach_ratio': Consult Doctor triggers when >= 6/8 (75%) of post-meal readings >= 120 mg/dL.
   */
  postMealRuleMode: "min_pass_ratio" | "min_breach_ratio";
  /**
   * Controls how fasting breaches and post-meal breaches combine to trigger Consult Doctor:
   * - 'OR': Consult doctor if fasting breaches OR post-meal breaches (strict, protective default).
   * - 'AND': Consult doctor only when BOTH fasting breaches AND post-meal breaches.
   */
  combineOperator: "OR" | "AND";
}

export const DEFAULT_CHARTING_CONFIG: ChartingRuleConfig = {
  fastingTargetMgDl: 95,
  postMealTargetMgDl: 120,
  postMealCriteriaNumerator: 6,
  postMealCriteriaDenominator: 8,
  postMealRuleMode: "min_pass_ratio",
  combineOperator: "OR",
};

export interface ChartingMetrics {
  totalReadings: number;
  distinctDays: number;
  fastingCount: number;
  fastingPassCount: number;
  fastingFailCount: number;
  fastingAverageMgDl: number | null;
  fastingMaxMgDl: number | null;
  postMealCount: number;
  postMealUnder120Count: number;
  postMealOver120Count: number;
  postMealAverageMgDl: number | null;
  postMealMaxMgDl: number | null;
  bySlot: Record<
    MealSlot,
    {
      count: number;
      passCount: number;
      failCount: number;
      averageMgDl: number | null;
    }
  >;
}

export type EvaluationStatus = "continue_mnt" | "consult_doctor";

export interface ChartingDecisionDetails {
  status: EvaluationStatus;
  fastingBreached: boolean;
  postMealBreached: boolean;
  postMealPassRatio: number | null;
  postMealBreachRatio: number | null;
  requiredRatio: number;
  combineOperator: ChartingRuleConfig["combineOperator"];
  ruleSummary: string;
}

export interface HomeChartingEvaluationResult {
  status: EvaluationStatus;
  hasSufficientData: boolean;
  metrics: ChartingMetrics;
  decision: ChartingDecisionDetails;
  headline: string;
  explanation: string;
  actionItems: string[];
  dailyBreakdown: Array<{
    date: string;
    readingsCount: number;
    fasting: number | null;
    postBreakfast: number | null;
    postLunch: number | null;
    postDinner: number | null;
    allInTarget: boolean;
  }>;
}

/**
 * Isolated decision rule evaluator for Home Glucose Charting.
 *
 * TODO(clinical-signoff): Confirm final edge-case clinical rules with obstetric/endocrinology team:
 * 1. Exact 6/8 rule semantics: whether 6/8 refers to >= 6 of 8 post-meal readings < 120 mg/dL to pass,
 *    or >= 6 of 8 total/post-meal readings >= 120 mg/dL to escalate, and handling when < 8 readings are logged.
 * 2. Exact AND/OR combination between fasting (>= 95 mg/dL) and post-meal (>= 120 mg/dL) breaches
 *    (currently defaults to 'OR' so either fasting >= 95 or post-meal threshold breach prompts doctor review).
 */
export function evaluateConsultDoctorRule(
  metrics: ChartingMetrics,
  config: ChartingRuleConfig = DEFAULT_CHARTING_CONFIG
): ChartingDecisionDetails {
  const requiredRatio =
    config.postMealCriteriaNumerator / config.postMealCriteriaDenominator;

  // Rule block 1: Fasting target (< 95 mg/dL). Any reading >= 95 breaches fasting target.
  const fastingBreached =
    metrics.fastingCount > 0 && metrics.fastingFailCount > 0;

  // Rule block 2: Post-meal target (< 120 mg/dL) using isolated 6/8 configurable ratio.
  const postMealPassRatio =
    metrics.postMealCount > 0
      ? metrics.postMealUnder120Count / metrics.postMealCount
      : null;
  const postMealBreachRatio =
    metrics.postMealCount > 0
      ? metrics.postMealOver120Count / metrics.postMealCount
      : null;

  let postMealBreached = false;
  if (metrics.postMealCount > 0 && postMealPassRatio !== null && postMealBreachRatio !== null) {
    if (config.postMealRuleMode === "min_pass_ratio") {
      // To continue MNT, at least 6/8 (75%) of post-meal readings must be < 120 mg/dL.
      postMealBreached = postMealPassRatio < requiredRatio;
    } else {
      // Escalate when >= 6/8 (75%) of post-meal readings are >= 120 mg/dL.
      postMealBreached = postMealBreachRatio >= requiredRatio;
    }
  }

  // Rule block 3: Isolated AND/OR combination between fasting and post-meal criteria.
  const shouldConsultDoctor =
    config.combineOperator === "AND"
      ? fastingBreached && postMealBreached
      : fastingBreached || postMealBreached;

  const status: EvaluationStatus = shouldConsultDoctor
    ? "consult_doctor"
    : "continue_mnt";

  const ruleSummary =
    config.postMealRuleMode === "min_pass_ratio"
      ? `Fasting < ${config.fastingTargetMgDl} mg/dL AND at least ${config.postMealCriteriaNumerator}/${config.postMealCriteriaDenominator} (${Math.round(requiredRatio * 100)}%) post-meal readings < ${config.postMealTargetMgDl} mg/dL (combined via ${config.combineOperator} escalation).`
      : `Escalate when fasting >= ${config.fastingTargetMgDl} mg/dL ${config.combineOperator} >= ${config.postMealCriteriaNumerator}/${config.postMealCriteriaDenominator} post-meal readings >= ${config.postMealTargetMgDl} mg/dL.`;

  return {
    status,
    fastingBreached,
    postMealBreached,
    postMealPassRatio,
    postMealBreachRatio,
    requiredRatio,
    combineOperator: config.combineOperator,
    ruleSummary,
  };
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Computes full summary metrics, daily breakdown, and deterministic clinical guidance
 * from a user's logged home blood glucose readings.
 */
export function evaluateHomeCharting(
  readings: GlucoseReadingInput[],
  config: ChartingRuleConfig = DEFAULT_CHARTING_CONFIG
): HomeChartingEvaluationResult {
  const bySlot: ChartingMetrics["bySlot"] = {
    fasting: { count: 0, passCount: 0, failCount: 0, averageMgDl: null },
    post_breakfast: { count: 0, passCount: 0, failCount: 0, averageMgDl: null },
    post_lunch: { count: 0, passCount: 0, failCount: 0, averageMgDl: null },
    post_dinner: { count: 0, passCount: 0, failCount: 0, averageMgDl: null },
  };

  const slotSums: Record<MealSlot, number> = {
    fasting: 0,
    post_breakfast: 0,
    post_lunch: 0,
    post_dinner: 0,
  };

  const fastingValues: number[] = [];
  const postMealValues: number[] = [];
  let fastingPassCount = 0;
  let fastingFailCount = 0;
  let postMealUnder120Count = 0;
  let postMealOver120Count = 0;

  const dayMap = new Map<
    string,
    {
      date: string;
      readingsCount: number;
      fasting: number | null;
      postBreakfast: number | null;
      postLunch: number | null;
      postDinner: number | null;
      allInTarget: boolean;
    }
  >();

  for (const reading of readings) {
    const val = reading.valueMgDl;
    const isFasting = reading.mealSlot === "fasting";
    const target = isFasting
      ? config.fastingTargetMgDl
      : config.postMealTargetMgDl;
    const passed = val < target;

    bySlot[reading.mealSlot].count += 1;
    slotSums[reading.mealSlot] += val;
    if (passed) {
      bySlot[reading.mealSlot].passCount += 1;
    } else {
      bySlot[reading.mealSlot].failCount += 1;
    }

    if (isFasting) {
      fastingValues.push(val);
      if (passed) fastingPassCount += 1;
      else fastingFailCount += 1;
    } else {
      postMealValues.push(val);
      if (passed) postMealUnder120Count += 1;
      else postMealOver120Count += 1;
    }

    const existingDay = dayMap.get(reading.loggedDate) ?? {
      date: reading.loggedDate,
      readingsCount: 0,
      fasting: null,
      postBreakfast: null,
      postLunch: null,
      postDinner: null,
      allInTarget: true,
    };

    existingDay.readingsCount += 1;
    if (!passed) existingDay.allInTarget = false;
    if (reading.mealSlot === "fasting") existingDay.fasting = val;
    if (reading.mealSlot === "post_breakfast") existingDay.postBreakfast = val;
    if (reading.mealSlot === "post_lunch") existingDay.postLunch = val;
    if (reading.mealSlot === "post_dinner") existingDay.postDinner = val;
    dayMap.set(reading.loggedDate, existingDay);
  }

  for (const slot of Object.keys(bySlot) as MealSlot[]) {
    if (bySlot[slot].count > 0) {
      bySlot[slot].averageMgDl = roundOneDecimal(
        slotSums[slot] / bySlot[slot].count
      );
    }
  }

  const dailyBreakdown = Array.from(dayMap.values()).sort((a, b) =>
    b.date.localeCompare(a.date)
  );

  const metrics: ChartingMetrics = {
    totalReadings: readings.length,
    distinctDays: dailyBreakdown.length,
    fastingCount: fastingValues.length,
    fastingPassCount,
    fastingFailCount,
    fastingAverageMgDl:
      fastingValues.length > 0
        ? roundOneDecimal(
            fastingValues.reduce((sum, n) => sum + n, 0) / fastingValues.length
          )
        : null,
    fastingMaxMgDl:
      fastingValues.length > 0 ? Math.max(...fastingValues) : null,
    postMealCount: postMealValues.length,
    postMealUnder120Count,
    postMealOver120Count,
    postMealAverageMgDl:
      postMealValues.length > 0
        ? roundOneDecimal(
            postMealValues.reduce((sum, n) => sum + n, 0) / postMealValues.length
          )
        : null,
    postMealMaxMgDl:
      postMealValues.length > 0 ? Math.max(...postMealValues) : null,
    bySlot,
  };

  const decision = evaluateConsultDoctorRule(metrics, config);
  const hasSufficientData = readings.length >= 4;

  if (readings.length === 0) {
    return {
      status: "continue_mnt",
      hasSufficientData: false,
      metrics,
      decision,
      headline: "Log Readings to Begin Evaluation",
      explanation:
        "Add your fasting and 2-hour post-meal blood sugar readings across your charting days to generate a personalized summary.",
      actionItems: [
        "Aim for 4 readings per charting day (Fasting, Post-Breakfast, Post-Lunch, Post-Dinner), ideally twice a week.",
        "Follow the 9 Medical Nutrition Therapy (MNT) meal & hydration guidelines daily.",
      ],
      dailyBreakdown,
    };
  }

  if (decision.status === "consult_doctor") {
    const reasons: string[] = [];
    if (decision.fastingBreached) {
      reasons.push(
        `${metrics.fastingFailCount} of ${metrics.fastingCount} fasting reading${metrics.fastingCount === 1 ? "" : "s"} reached ${config.fastingTargetMgDl} mg/dL or higher`
      );
    }
    if (decision.postMealBreached) {
      reasons.push(
        `${metrics.postMealOver120Count} of ${metrics.postMealCount} 2-hour post-meal reading${metrics.postMealCount === 1 ? "" : "s"} reached ${config.postMealTargetMgDl} mg/dL or higher`
      );
    }

    return {
      status: "consult_doctor",
      hasSufficientData,
      metrics,
      decision,
      headline: "Please Schedule a Doctor Consultation",
      explanation: `Your logged chart shows ${reasons.join(" and ")}. Sharing this summary with your obstetrician or diabetes care team will help them tailor your next steps safely.`,
      actionItems: [
        "Bring or share the readable reading summary below with your doctor at your earliest appointment.",
        "Continue following your 9 MNT nutrition guidelines in the meantime—do not skip meals or abruptly restrict food.",
        "Keep logging your readings so your care team can see patterns across meals and days.",
      ],
      dailyBreakdown,
    };
  }

  return {
    status: "continue_mnt",
    hasSufficientData,
    metrics,
    decision,
    headline: "Readings On Track — Continue Dietary Management (MNT)",
    explanation: hasSufficientData
      ? "Your fasting and 2-hour post-meal readings are responding well to your nutrition plan. Keep following your MNT habits and regular charting schedule."
      : "Your readings so far are within target range. Continue logging across additional meals and days (ideally 4 readings/day twice a week) and maintain your MNT plan.",
    actionItems: [
      "Continue the 9 MNT guidelines: balanced small meals, protein with every major meal, and steady hydration.",
      "Log 4 readings/day twice a week (or as advised by your doctor) to monitor progress through your 2-week plan.",
      "Share this reassuring progress summary at your next routine prenatal visit.",
    ],
    dailyBreakdown,
  };
}
