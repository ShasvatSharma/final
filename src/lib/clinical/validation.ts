import { z } from "zod";
import { GLUCOSE_BOUNDS_MG_DL, MEAL_SLOT_VALUES } from "./constants";

const glucoseValueSchema = z
  .number({
    required_error: "Please enter a blood glucose value.",
    invalid_type_error: "Blood glucose must be a valid number.",
  })
  .finite("Blood glucose must be a finite number.")
  .positive("Blood glucose must be greater than 0 mg/dL.")
  .min(
    GLUCOSE_BOUNDS_MG_DL.min,
    `Value looks too low (minimum physiological bound is ${GLUCOSE_BOUNDS_MG_DL.min} mg/dL).`
  )
  .max(
    GLUCOSE_BOUNDS_MG_DL.max,
    `Value looks too high (maximum physiological bound is ${GLUCOSE_BOUNDS_MG_DL.max} mg/dL).`
  );

const optionalNotesSchema = z
  .string()
  .trim()
  .max(500, "Notes must be 500 characters or fewer.")
  .nullable()
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    return val && val.length > 0 ? val : null;
  });

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.")
  .refine((val) => {
    const parsed = new Date(`${val}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime());
  }, "Please provide a valid calendar date.");

export const ogttCreateSchema = z.object({
  fastingMgDl: glucoseValueSchema,
  oneHourMgDl: glucoseValueSchema,
  twoHourMgDl: glucoseValueSchema,
  notes: optionalNotesSchema,
  recordedAt: z.string().datetime().optional(),
});

export const readingCreateSchema = z.object({
  loggedDate: isoDateSchema,
  mealSlot: z.enum(MEAL_SLOT_VALUES, {
    errorMap: () => ({
      message: "Meal slot must be fasting, post_breakfast, post_lunch, or post_dinner.",
    }),
  }),
  valueMgDl: glucoseValueSchema,
  notes: optionalNotesSchema,
  recordedAt: z.string().datetime().optional(),
});

export const readingUpdateSchema = z
  .object({
    loggedDate: isoDateSchema.optional(),
    mealSlot: z.enum(MEAL_SLOT_VALUES).optional(),
    valueMgDl: glucoseValueSchema.optional(),
    notes: optionalNotesSchema,
  })
  .refine(
    (data) =>
      data.loggedDate !== undefined ||
      data.mealSlot !== undefined ||
      data.valueMgDl !== undefined ||
      data.notes !== undefined,
    { message: "At least one field must be provided for update." }
  );

export const dietPlanCreateSchema = z.object({
  screeningId: z.string().uuid().optional().nullable(),
  targetWeeks: z.number().int().min(1).max(40).default(2),
  checkedGuidelines: z
    .array(z.number().int().min(1).max(9))
    .max(9)
    .default([]),
});

export const dietPlanUpdateSchema = z.object({
  id: z.string().min(1),
  checkedGuidelines: z.array(z.number().int().min(1).max(9)).max(9).optional(),
  completedAt: z.string().datetime().nullable().optional(),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(1, "Name cannot be empty.").max(120),
  dietTargetWeeks: z.number().int().min(1).max(40).optional(),
});
