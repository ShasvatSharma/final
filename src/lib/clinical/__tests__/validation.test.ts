import { describe, expect, it } from "vitest";
import {
  dietPlanCreateSchema,
  ogttCreateSchema,
  readingCreateSchema,
  readingUpdateSchema,
} from "../validation";

describe("clinical input validation schemas", () => {
  it("accepts valid OGTT values within physiological bounds", () => {
    const parsed = ogttCreateSchema.safeParse({
      fastingMgDl: 90,
      oneHourMgDl: 175,
      twoHourMgDl: 145,
      notes: "24 weeks checkup",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects zero, negative, and unrealistically high OGTT values", () => {
    expect(
      ogttCreateSchema.safeParse({
        fastingMgDl: 0,
        oneHourMgDl: 150,
        twoHourMgDl: 130,
      }).success
    ).toBe(false);

    expect(
      ogttCreateSchema.safeParse({
        fastingMgDl: -10,
        oneHourMgDl: 150,
        twoHourMgDl: 130,
      }).success
    ).toBe(false);

    expect(
      ogttCreateSchema.safeParse({
        fastingMgDl: 90,
        oneHourMgDl: 700,
        twoHourMgDl: 130,
      }).success
    ).toBe(false);
  });

  it("validates home glucose reading meal slots and ISO dates", () => {
    expect(
      readingCreateSchema.safeParse({
        loggedDate: "2026-12-10",
        mealSlot: "post_lunch",
        valueMgDl: 118,
      }).success
    ).toBe(true);

    expect(
      readingCreateSchema.safeParse({
        loggedDate: "12/10/2026",
        mealSlot: "post_lunch",
        valueMgDl: 118,
      }).success
    ).toBe(false);

    expect(
      readingCreateSchema.safeParse({
        loggedDate: "2026-12-10",
        mealSlot: "bedtime_snack",
        valueMgDl: 118,
      }).success
    ).toBe(false);
  });

  it("requires at least one field on reading update", () => {
    expect(readingUpdateSchema.safeParse({}).success).toBe(false);
    expect(readingUpdateSchema.safeParse({ valueMgDl: 105 }).success).toBe(true);
  });

  it("validates MNT diet plan guideline IDs (1..9)", () => {
    expect(
      dietPlanCreateSchema.safeParse({
        targetWeeks: 2,
        checkedGuidelines: [1, 3, 9],
      }).success
    ).toBe(true);

    expect(
      dietPlanCreateSchema.safeParse({
        targetWeeks: 2,
        checkedGuidelines: [10],
      }).success
    ).toBe(false);
  });
});
