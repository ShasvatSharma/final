"use client";

import { useState } from "react";
import {
  ArrowRight,
  Check,
  CalendarDays,
  Sparkles,
  Stethoscope,
  UtensilsCrossed,
  Droplets,
  HeartPulse,
} from "lucide-react";
import { MNT_GUIDELINES, type MntGuideline } from "@/lib/clinical/constants";
import type { DietPlan, OgttScreening } from "@/types/database";
import { StatusBadge } from "./ui/StatusBadge";

interface MntGuidanceViewProps {
  latestScreening: OgttScreening | null;
  activePlan: DietPlan | null;
  onPlanUpdated: (plan: DietPlan) => void;
  onStartDietAndCharting: () => void;
}

function CategoryIcon({ category }: { category: MntGuideline["category"] }) {
  if (category === "Meal Rhythm") {
    return <UtensilsCrossed className="h-3 w-3 text-[#2b6b5c]" />;
  }
  if (category === "Hydration & Choices") {
    return <Droplets className="h-3 w-3 text-[#1f6e7a]" />;
  }
  return <HeartPulse className="h-3 w-3 text-[#2b6b5c]" />;
}

export function MntGuidanceView({
  latestScreening,
  activePlan,
  onPlanUpdated,
  onStartDietAndCharting,
}: MntGuidanceViewProps) {
  const [checkedIds, setCheckedIds] = useState<number[]>(
    activePlan?.checkedGuidelines ?? []
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isFlagged = latestScreening?.isGdmFlagged ?? false;

  const daysElapsed = activePlan
    ? Math.max(
        1,
        Math.min(
          14,
          Math.floor(
            (Date.now() - new Date(activePlan.startedAt).getTime()) /
              (1000 * 60 * 60 * 24)
          ) + 1
        )
      )
    : null;

  async function toggleGuideline(id: number) {
    const next = checkedIds.includes(id)
      ? checkedIds.filter((item) => item !== id)
      : [...checkedIds, id].sort((a, b) => a - b);

    setCheckedIds(next);

    if (activePlan) {
      try {
        const res = await fetch("/api/diet-plan", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: activePlan.id,
            checkedGuidelines: next,
          }),
        });
        const data = await res.json();
        if (res.ok && data.plan) {
          onPlanUpdated(data.plan);
        }
      } catch {
        // Keep optimistic UI state
      }
    }
  }

  async function handleStartPlan() {
    setError(null);
    setSaving(true);
    try {
      if (activePlan) {
        onStartDietAndCharting();
        return;
      }

      const res = await fetch("/api/diet-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          screeningId: latestScreening?.id ?? null,
          targetWeeks: 2,
          checkedGuidelines: checkedIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to activate 2-week diet plan.");
      }
      onPlanUpdated(data.plan);
      onStartDietAndCharting();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to start MNT plan."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-3xl border border-[#cbe2d7] bg-gradient-to-br from-[#eff6f3] via-white to-[#eef7f8] p-6 shadow-xs sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-[#b8d4c7] bg-white px-2.5 py-0.5 text-xs font-bold text-[#1f5347]">
                <Stethoscope className="h-3.5 w-3.5" />
                <span>℞ MNT Protocol</span>
              </span>
              <StatusBadge
                variant={isFlagged ? "elevated" : "info"}
                label={
                  isFlagged
                    ? "Recommended After OGTT Screening"
                    : "Preventive Nutrition Guide"
                }
              />
              {activePlan && daysElapsed !== null && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#cbe2d7] bg-white px-3 py-1 text-xs font-semibold text-[#1f5347]">
                  <CalendarDays className="h-3.5 w-3.5" />
                  <span>Day {daysElapsed} of 14 · Active 2-Week Plan</span>
                </span>
              )}
            </div>

            <h2 className="font-display text-2xl font-semibold text-[#1e292b] sm:text-3xl">
              2-Week Medical Nutrition Therapy (MNT) Guide
            </h2>
            <p className="text-sm leading-relaxed text-[#526165]">
              Medical Nutrition Therapy focuses on nourishing you and your baby
              with balanced, well-timed meals—never starvation. Check off the 9
              daily habits as you review or practice them, then start your home
              blood sugar chart.
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
            <button
              type="button"
              disabled={saving}
              onClick={handleStartPlan}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2b6b5c] px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#1f5347] disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {saving
                  ? "Starting Plan..."
                  : activePlan
                  ? "Continue to Diet & Charting"
                  : "Start Diet & Charting"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <span className="text-center text-xs text-[#526165] sm:text-right">
              {checkedIds.length} of {MNT_GUIDELINES.length} guidelines reviewed
            </span>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-[#dcebe4]">
          <div
            className="h-full rounded-full bg-[#2b6b5c] transition-all duration-300"
            style={{
              width: `${(checkedIds.length / MNT_GUIDELINES.length) * 100}%`,
            }}
          />
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-[#efd3a3] bg-[#fdf6ea] px-4 py-2.5 text-xs font-medium text-[#935616]">
            {error}
          </div>
        )}
      </section>

      {/* 9 MNT Guideline Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MNT_GUIDELINES.map((item) => {
          const isChecked = checkedIds.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => toggleGuideline(item.id)}
              aria-pressed={isChecked}
              className={`group flex flex-col justify-between rounded-2xl border p-5 text-left transition ${
                isChecked
                  ? "border-[#2b6b5c] bg-[#eff6f3]/75 shadow-xs"
                  : "border-[#e6dfd3] bg-white hover:border-[#b8d4c7] hover:bg-[#faf7f2]/50"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f3efe7] px-2.5 py-0.5 text-[11px] font-semibold text-[#526165]">
                    <CategoryIcon category={item.category} />
                    <span>
                      #{item.id} · {item.category}
                    </span>
                  </span>
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full border transition ${
                      isChecked
                        ? "border-[#2b6b5c] bg-[#2b6b5c] text-white"
                        : "border-[#cfc6b6] bg-white text-transparent group-hover:border-[#2b6b5c]"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </span>
                </div>

                <h3 className="mt-3 text-base leading-snug font-semibold text-[#1e292b]">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#526165]">
                  {item.tip}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Bottom CTA Bar */}
      <div className="flex flex-col items-center justify-between gap-4 rounded-3xl border border-[#e6dfd3] bg-white p-5 sm:flex-row sm:px-7">
        <div>
          <p className="text-sm font-semibold text-[#1e292b]">
            Ready to record your home blood sugar readings?
          </p>
          <p className="text-xs text-[#526165]">
            Ideally aim for 4 readings a day twice a week (or log daily as
            needed)—partial days are always welcome.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleStartPlan}
          className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1f6e7a] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#17555f] sm:w-auto"
        >
          <span>Start Diet &amp; Charting</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
