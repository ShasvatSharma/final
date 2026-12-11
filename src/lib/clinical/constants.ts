export const GLUCOSE_BOUNDS_MG_DL = {
  min: 20,
  max: 600,
} as const;

export const OGTT_CUTOFFS = {
  fasting: 92,
  oneHour: 180,
  twoHour: 153,
} as const;

export const MEAL_SLOT_VALUES = [
  "fasting",
  "post_breakfast",
  "post_lunch",
  "post_dinner",
] as const;

export type MealSlot = (typeof MEAL_SLOT_VALUES)[number];

export interface MealSlotMeta {
  value: MealSlot;
  label: string;
  shortLabel: string;
  targetMgDl: number;
  targetLabel: string;
  helper: string;
}

export const MEAL_SLOTS: Record<MealSlot, MealSlotMeta> = {
  fasting: {
    value: "fasting",
    label: "Fasting (F)",
    shortLabel: "Fasting",
    targetMgDl: 95,
    targetLabel: "< 95 mg/dL",
    helper: "Measured first thing in the morning after 8–10 hours overnight fast (water is fine).",
  },
  post_breakfast: {
    value: "post_breakfast",
    label: "Post-Breakfast (2 hr)",
    shortLabel: "Post-Breakfast",
    targetMgDl: 120,
    targetLabel: "< 120 mg/dL",
    helper: "Measured 2 hours after the first bite of breakfast.",
  },
  post_lunch: {
    value: "post_lunch",
    label: "Post-Lunch (2 hr)",
    shortLabel: "Post-Lunch",
    targetMgDl: 120,
    targetLabel: "< 120 mg/dL",
    helper: "Measured 2 hours after the first bite of lunch.",
  },
  post_dinner: {
    value: "post_dinner",
    label: "Post-Dinner (2 hr)",
    shortLabel: "Post-Dinner",
    targetMgDl: 120,
    targetLabel: "< 120 mg/dL",
    helper: "Measured 2 hours after the first bite of dinner.",
  },
};

export interface MntGuideline {
  id: number;
  title: string;
  category: "Meal Rhythm" | "Carbohydrate Balance" | "Hydration & Choices";
  tip: string;
}

export const MNT_GUIDELINES_VERSION = "mnt-v1";

export const MNT_GUIDELINES: MntGuideline[] = [
  {
    id: 1,
    title: "Eat 3 major meals + 2–3 small snacks daily.",
    category: "Meal Rhythm",
    tip: "Steady, smaller nourishment helps keep blood sugar smooth without sharp spikes or dips.",
  },
  {
    id: 2,
    title: "Avoid long gaps between meals.",
    category: "Meal Rhythm",
    tip: "Try to eat every 2.5–3.5 hours during waking hours, including a light bedtime snack if advised.",
  },
  {
    id: 3,
    title: "Never skip breakfast.",
    category: "Meal Rhythm",
    tip: "A balanced morning meal helps steady morning hormones and prevents mid-day glucose swings.",
  },
  {
    id: 4,
    title: "Divide carbohydrates throughout the day rather than eating a large amount at once.",
    category: "Carbohydrate Balance",
    tip: "Spreading carbs evenly across meals and snacks makes post-meal readings much easier to keep in target.",
  },
  {
    id: 5,
    title: "Prefer complex carbohydrates and high-fibre foods.",
    category: "Carbohydrate Balance",
    tip: "Choose whole grains, millets, oats, lentils, legumes, and non-starchy vegetables for slower glucose release.",
  },
  {
    id: 6,
    title: "Include protein with every major meal.",
    category: "Carbohydrate Balance",
    tip: "Pair carbs with eggs, paneer, Greek yogurt, lentils, tofu, fish, or lean poultry to soften glucose rises.",
  },
  {
    id: 7,
    title: "Avoid sugar, honey, jaggery, sweets, fruit juices and sweetened beverages.",
    category: "Hydration & Choices",
    tip: "Liquid and simple sugars absorb very quickly and cause steep post-meal spikes.",
  },
  {
    id: 8,
    title: "Prefer whole fruits rather than fruit juices.",
    category: "Hydration & Choices",
    tip: "Whole fruits retain natural fibre, slowing absorption—enjoy one modest portion at a snack time.",
  },
  {
    id: 9,
    title: "Drink 2–3 litres of water daily, unless medically restricted.",
    category: "Hydration & Choices",
    tip: "Gentle hydration throughout the day supports healthy circulation and metabolism during pregnancy.",
  },
];
