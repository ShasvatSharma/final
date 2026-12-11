import { describe, expect, it } from "vitest";
import {
  DEFAULT_CHARTING_CONFIG,
  evaluateConsultDoctorRule,
  evaluateHomeCharting,
  evaluateOgttScreening,
  type ChartingMetrics,
  type GlucoseReadingInput,
} from "../evaluation";

describe("evaluateOgttScreening", () => {
  it("passes when all three OGTT values are strictly below cutoffs", () => {
    const result = evaluateOgttScreening({
      fastingMgDl: 91,
      oneHourMgDl: 179,
      twoHourMgDl: 152,
    });

    expect(result.isGdmFlagged).toBe(false);
    expect(result.flaggedCount).toBe(0);
    expect(result.nextStep).toBe("routine_care");
    expect(result.metrics.every((m) => m.status === "normal")).toBe(true);
  });

  it("flags GDM when fasting meets exact cutoff (>= 92)", () => {
    const result = evaluateOgttScreening({
      fastingMgDl: 92,
      oneHourMgDl: 150,
      twoHourMgDl: 120,
    });

    expect(result.isGdmFlagged).toBe(true);
    expect(result.flaggedCount).toBe(1);
    expect(result.nextStep).toBe("mnt_guidance");
    expect(result.metrics[0].status).toBe("elevated");
    expect(result.metrics[1].status).toBe("normal");
  });

  it("flags GDM when 1-hour meets exact cutoff (>= 180)", () => {
    const result = evaluateOgttScreening({
      fastingMgDl: 85,
      oneHourMgDl: 180,
      twoHourMgDl: 140,
    });

    expect(result.isGdmFlagged).toBe(true);
    expect(result.flaggedCount).toBe(1);
    expect(result.metrics[1].status).toBe("elevated");
  });

  it("flags GDM when 2-hour meets exact cutoff (>= 153)", () => {
    const result = evaluateOgttScreening({
      fastingMgDl: 88,
      oneHourMgDl: 165,
      twoHourMgDl: 153,
    });

    expect(result.isGdmFlagged).toBe(true);
    expect(result.flaggedCount).toBe(1);
    expect(result.metrics[2].status).toBe("elevated");
  });

  it("counts multiple elevated readings accurately", () => {
    const result = evaluateOgttScreening({
      fastingMgDl: 98,
      oneHourMgDl: 192,
      twoHourMgDl: 168,
    });

    expect(result.isGdmFlagged).toBe(true);
    expect(result.flaggedCount).toBe(3);
  });
});

describe("evaluateHomeCharting", () => {
  const passingTwoDays: GlucoseReadingInput[] = [
    { loggedDate: "2026-12-01", mealSlot: "fasting", valueMgDl: 89 },
    { loggedDate: "2026-12-01", mealSlot: "post_breakfast", valueMgDl: 112 },
    { loggedDate: "2026-12-01", mealSlot: "post_lunch", valueMgDl: 118 },
    { loggedDate: "2026-12-01", mealSlot: "post_dinner", valueMgDl: 115 },
    { loggedDate: "2026-12-04", mealSlot: "fasting", valueMgDl: 94 }, // boundary < 95
    { loggedDate: "2026-12-04", mealSlot: "post_breakfast", valueMgDl: 119 }, // boundary < 120
    { loggedDate: "2026-12-04", mealSlot: "post_lunch", valueMgDl: 110 },
    { loggedDate: "2026-12-04", mealSlot: "post_dinner", valueMgDl: 116 },
  ];

  it("returns continue_mnt when all fasting < 95 and all post-meal < 120", () => {
    const result = evaluateHomeCharting(passingTwoDays);

    expect(result.status).toBe("continue_mnt");
    expect(result.hasSufficientData).toBe(true);
    expect(result.metrics.fastingCount).toBe(2);
    expect(result.metrics.fastingPassCount).toBe(2);
    expect(result.metrics.postMealCount).toBe(6);
    expect(result.metrics.postMealUnder120Count).toBe(6);
    expect(result.metrics.postMealOver120Count).toBe(0);
    expect(result.dailyBreakdown).toHaveLength(2);
  });

  it("treats exact boundary 95 fasting and 120 post-meal as threshold breaches", () => {
    const boundaryFasting: GlucoseReadingInput[] = [
      { loggedDate: "2026-12-01", mealSlot: "fasting", valueMgDl: 95 },
      { loggedDate: "2026-12-01", mealSlot: "post_breakfast", valueMgDl: 110 },
      { loggedDate: "2026-12-01", mealSlot: "post_lunch", valueMgDl: 112 },
      { loggedDate: "2026-12-01", mealSlot: "post_dinner", valueMgDl: 114 },
    ];
    const res = evaluateHomeCharting(boundaryFasting);
    expect(res.status).toBe("consult_doctor");
    expect(res.decision.fastingBreached).toBe(true);
    expect(res.metrics.fastingPassCount).toBe(0);

    const boundaryPostMeal: GlucoseReadingInput[] = [
      { loggedDate: "2026-12-01", mealSlot: "fasting", valueMgDl: 88 },
      { loggedDate: "2026-12-01", mealSlot: "post_breakfast", valueMgDl: 120 },
      { loggedDate: "2026-12-01", mealSlot: "post_lunch", valueMgDl: 122 },
      { loggedDate: "2026-12-01", mealSlot: "post_dinner", valueMgDl: 115 },
    ];
    const resPost = evaluateHomeCharting(boundaryPostMeal);
    expect(resPost.metrics.postMealUnder120Count).toBe(1);
    expect(resPost.metrics.postMealOver120Count).toBe(2);
    expect(resPost.status).toBe("consult_doctor");
  });

  it("handles 6/8 post-meal pass boundary in min_pass_ratio mode", () => {
    // 8 post-meal readings: 6 under 120 (75% = 6/8) + 2 over 120 -> passes min_pass_ratio
    const sixOfEightPassing: GlucoseReadingInput[] = [
      { loggedDate: "2026-12-01", mealSlot: "fasting", valueMgDl: 89 },
      { loggedDate: "2026-12-01", mealSlot: "post_breakfast", valueMgDl: 115 },
      { loggedDate: "2026-12-01", mealSlot: "post_lunch", valueMgDl: 124 },
      { loggedDate: "2026-12-01", mealSlot: "post_dinner", valueMgDl: 118 },
      { loggedDate: "2026-12-02", mealSlot: "post_breakfast", valueMgDl: 114 },
      { loggedDate: "2026-12-02", mealSlot: "post_lunch", valueMgDl: 116 },
      { loggedDate: "2026-12-02", mealSlot: "post_dinner", valueMgDl: 126 },
      { loggedDate: "2026-12-03", mealSlot: "post_breakfast", valueMgDl: 110 },
      { loggedDate: "2026-12-03", mealSlot: "post_lunch", valueMgDl: 112 },
    ];
    const passRes = evaluateHomeCharting(sixOfEightPassing);
    expect(passRes.metrics.postMealUnder120Count).toBe(6);
    expect(passRes.metrics.postMealOver120Count).toBe(2);
    expect(passRes.decision.postMealBreached).toBe(false);
    expect(passRes.status).toBe("continue_mnt");

    // 5 of 8 under 120 (62.5% < 75%) -> consult_doctor
    const fiveOfEightPassing = [...sixOfEightPassing];
    fiveOfEightPassing[1] = {
      loggedDate: "2026-12-01",
      mealSlot: "post_breakfast",
      valueMgDl: 128,
    };
    const failRes = evaluateHomeCharting(fiveOfEightPassing);
    expect(failRes.metrics.postMealUnder120Count).toBe(5);
    expect(failRes.decision.postMealBreached).toBe(true);
    expect(failRes.status).toBe("consult_doctor");
  });

  it("handles empty readings safely without flagging doctor consult", () => {
    const emptyRes = evaluateHomeCharting([]);
    expect(emptyRes.status).toBe("continue_mnt");
    expect(emptyRes.hasSufficientData).toBe(false);
    expect(emptyRes.metrics.totalReadings).toBe(0);
  });
});

describe("evaluateConsultDoctorRule (configurable 6/8 & AND/OR)", () => {
  const baseMetrics: ChartingMetrics = {
    totalReadings: 10,
    distinctDays: 3,
    fastingCount: 2,
    fastingPassCount: 1, // 1 breached (>= 95)
    fastingFailCount: 1,
    fastingAverageMgDl: 93,
    fastingMaxMgDl: 97,
    postMealCount: 8,
    postMealUnder120Count: 2,
    postMealOver120Count: 6, // 6/8 over 120
    postMealAverageMgDl: 123,
    postMealMaxMgDl: 134,
    bySlot: {
      fasting: { count: 2, passCount: 1, failCount: 1, averageMgDl: 93 },
      post_breakfast: { count: 3, passCount: 1, failCount: 2, averageMgDl: 121 },
      post_lunch: { count: 3, passCount: 1, failCount: 2, averageMgDl: 124 },
      post_dinner: { count: 2, passCount: 0, failCount: 2, averageMgDl: 125 },
    },
  };

  it("supports min_breach_ratio (6/8 over 120) with OR vs AND", () => {
    const onlyFastingFail: ChartingMetrics = {
      ...baseMetrics,
      postMealUnder120Count: 6,
      postMealOver120Count: 2, // 2/8 over 120 (below 6/8 breach)
    };

    const orDecision = evaluateConsultDoctorRule(onlyFastingFail, {
      ...DEFAULT_CHARTING_CONFIG,
      postMealRuleMode: "min_breach_ratio",
      combineOperator: "OR",
    });
    expect(orDecision.fastingBreached).toBe(true);
    expect(orDecision.postMealBreached).toBe(false);
    expect(orDecision.status).toBe("consult_doctor");

    const andDecision = evaluateConsultDoctorRule(onlyFastingFail, {
      ...DEFAULT_CHARTING_CONFIG,
      postMealRuleMode: "min_breach_ratio",
      combineOperator: "AND",
    });
    expect(andDecision.status).toBe("continue_mnt");

    const bothBreachedDecision = evaluateConsultDoctorRule(baseMetrics, {
      ...DEFAULT_CHARTING_CONFIG,
      postMealRuleMode: "min_breach_ratio",
      combineOperator: "AND",
    });
    expect(bothBreachedDecision.fastingBreached).toBe(true);
    expect(bothBreachedDecision.postMealBreached).toBe(true);
    expect(bothBreachedDecision.status).toBe("consult_doctor");
  });
});
