"use client";

import { useState } from "react";
import {
  ArrowRight,
  ClipboardPlus,
  CalendarClock,
  Sparkles,
  Leaf,
  CheckCircle2,
  Droplet,
  Stethoscope,
  HeartPulse,
} from "lucide-react";
import { GLUCOSE_BOUNDS_MG_DL, OGTT_CUTOFFS } from "@/lib/clinical/constants";
import {
  evaluateOgttScreening,
  type OgttEvaluationResult,
} from "@/lib/clinical/evaluation";
import type { OgttScreening } from "@/types/database";
import { InfoTooltip } from "./ui/InfoTooltip";
import { StatusBadge } from "./ui/StatusBadge";

interface OgttScreeningViewProps {
  screenings: OgttScreening[];
  onScreeningSaved: (
    record: OgttScreening,
    evaluation: OgttEvaluationResult
  ) => void;
  onGoToMntGuidance: () => void;
  onGoToCharting: () => void;
}

function validateField(raw: string, label: string): string | null {
  if (!raw.trim()) return `${label} is required.`;
  const num = Number(raw);
  if (!Number.isFinite(num)) return `${label} must be a valid number.`;
  if (num <= 0) return `${label} must be greater than 0 mg/dL.`;
  if (num < GLUCOSE_BOUNDS_MG_DL.min || num > GLUCOSE_BOUNDS_MG_DL.max) {
    return `${label} must be between ${GLUCOSE_BOUNDS_MG_DL.min} and ${GLUCOSE_BOUNDS_MG_DL.max} mg/dL.`;
  }
  return null;
}

export function OgttScreeningView({
  screenings,
  onScreeningSaved,
  onGoToMntGuidance,
  onGoToCharting,
}: OgttScreeningViewProps) {
  const latest = screenings[0] ?? null;

  const [fasting, setFasting] = useState(
    latest ? String(latest.fastingMgDl) : ""
  );
  const [oneHour, setOneHour] = useState(
    latest ? String(latest.oneHourMgDl) : ""
  );
  const [twoHour, setTwoHour] = useState(
    latest ? String(latest.twoHourMgDl) : ""
  );
  const [notes, setNotes] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [justSubmittedId, setJustSubmittedId] = useState<string | null>(null);

  const fastingErr = touched.fasting
    ? validateField(fasting, "Fasting (F)")
    : null;
  const oneHourErr = touched.oneHour
    ? validateField(oneHour, "1-Hour (1 hr)")
    : null;
  const twoHourErr = touched.twoHour
    ? validateField(twoHour, "2-Hour (2 hr)")
    : null;

  const latestEvaluation = latest
    ? evaluateOgttScreening({
        fastingMgDl: latest.fastingMgDl,
        oneHourMgDl: latest.oneHourMgDl,
        twoHourMgDl: latest.twoHourMgDl,
      })
    : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTouched({ fasting: true, oneHour: true, twoHour: true });
    setServerError(null);

    const fErr = validateField(fasting, "Fasting (F)");
    const oErr = validateField(oneHour, "1-Hour (1 hr)");
    const tErr = validateField(twoHour, "2-Hour (2 hr)");
    if (fErr || oErr || tErr) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/ogtt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fastingMgDl: Number(fasting),
          oneHourMgDl: Number(oneHour),
          twoHourMgDl: Number(twoHour),
          notes: notes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to save OGTT screening.");
      }
      setJustSubmittedId(data.record.id);
      setNotes("");
      onScreeningSaved(data.record, data.evaluation);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "Failed to save OGTT results."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: OGTT Entry Form */}
        <section className="rounded-3xl border border-[#e6dfd3] bg-white p-5 shadow-xs sm:p-7 lg:col-span-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#2b6b5c] uppercase">
                <Stethoscope className="h-3.5 w-3.5" />
                <span>Page 1 · Hospital 75g OGTT Screening</span>
              </p>
              <h2 className="font-display mt-1 text-2xl font-semibold text-[#1e292b]">
                Enter Your Lab OGTT Results
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#526165]">
                Record the three plasma glucose values from your hospital report
                in <span className="font-medium text-[#1e292b]">mg/dL</span>.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#c8e2e6] bg-[#eef7f8] px-2.5 py-1 text-[11px] font-semibold text-[#185963]">
              <HeartPulse className="h-3.5 w-3.5" />
              <span>IADPSG / WHO Cutoffs</span>
            </span>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* Fasting (F) */}
            <div className="rounded-2xl border border-[#ebe4d8] bg-[#faf7f2]/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="ogtt-fasting"
                  className="flex items-center gap-1.5 text-sm font-semibold text-[#1e292b]"
                >
                  <Droplet className="h-4 w-4 text-[#2b6b5c]" />
                  <span>Fasting (F / FPG)</span>
                  <InfoTooltip
                    label="Fasting Plasma Glucose (F)"
                    content="Taken before drinking the glucose solution after 8–10 hours of overnight fasting. Standard screening cutoff is < 92 mg/dL."
                  />
                </label>
                <span className="text-xs font-medium text-[#526165]">
                  Cutoff: &ge; {OGTT_CUTOFFS.fasting} mg/dL
                </span>
              </div>
              <div className="relative mt-2">
                <input
                  id="ogtt-fasting"
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  value={fasting}
                  onBlur={() => setTouched((t) => ({ ...t, fasting: true }))}
                  onChange={(e) => setFasting(e.target.value)}
                  placeholder="Enter fasting value"
                  className={`tabular-nums w-full rounded-xl border bg-white py-2.5 pr-16 pl-3.5 text-base font-medium text-[#1e292b] focus:outline-none focus:ring-2 ${
                    fastingErr
                      ? "border-[#c47a2c] focus:ring-[#c47a2c]/25"
                      : "border-[#dcd4c6] focus:border-[#2b6b5c] focus:ring-[#2b6b5c]/20"
                  }`}
                />
                <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-xs font-semibold text-[#526165]">
                  mg/dL
                </span>
              </div>
              {fastingErr && (
                <p className="mt-1.5 text-xs font-medium text-[#935616]">
                  {fastingErr}
                </p>
              )}
            </div>

            {/* 1-Hour Post-Load */}
            <div className="rounded-2xl border border-[#ebe4d8] bg-[#faf7f2]/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="ogtt-1hr"
                  className="flex items-center gap-1.5 text-sm font-semibold text-[#1e292b]"
                >
                  <Droplet className="h-4 w-4 text-[#1f6e7a]" />
                  <span>1-Hour Post-Load (1 hr)</span>
                  <InfoTooltip
                    label="1-Hour Post-Load Glucose"
                    content="Measured exactly 1 hour after finishing the 75g glucose drink at the clinic. Standard screening cutoff is < 180 mg/dL."
                  />
                </label>
                <span className="text-xs font-medium text-[#526165]">
                  Cutoff: &ge; {OGTT_CUTOFFS.oneHour} mg/dL
                </span>
              </div>
              <div className="relative mt-2">
                <input
                  id="ogtt-1hr"
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  value={oneHour}
                  onBlur={() => setTouched((t) => ({ ...t, oneHour: true }))}
                  onChange={(e) => setOneHour(e.target.value)}
                  placeholder="Enter 1-hour value"
                  className={`tabular-nums w-full rounded-xl border bg-white py-2.5 pr-16 pl-3.5 text-base font-medium text-[#1e292b] focus:outline-none focus:ring-2 ${
                    oneHourErr
                      ? "border-[#c47a2c] focus:ring-[#c47a2c]/25"
                      : "border-[#dcd4c6] focus:border-[#2b6b5c] focus:ring-[#2b6b5c]/20"
                  }`}
                />
                <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-xs font-semibold text-[#526165]">
                  mg/dL
                </span>
              </div>
              {oneHourErr && (
                <p className="mt-1.5 text-xs font-medium text-[#935616]">
                  {oneHourErr}
                </p>
              )}
            </div>

            {/* 2-Hour Post-Load */}
            <div className="rounded-2xl border border-[#ebe4d8] bg-[#faf7f2]/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="ogtt-2hr"
                  className="flex items-center gap-1.5 text-sm font-semibold text-[#1e292b]"
                >
                  <Droplet className="h-4 w-4 text-[#1f6e7a]" />
                  <span>2-Hour Post-Load (2 hr)</span>
                  <InfoTooltip
                    label="2-Hour Post-Load Glucose"
                    content="Measured 2 hours after the 75g glucose drink to see how smoothly your body clears sugar. Standard screening cutoff is < 153 mg/dL."
                  />
                </label>
                <span className="text-xs font-medium text-[#526165]">
                  Cutoff: &ge; {OGTT_CUTOFFS.twoHour} mg/dL
                </span>
              </div>
              <div className="relative mt-2">
                <input
                  id="ogtt-2hr"
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  value={twoHour}
                  onBlur={() => setTouched((t) => ({ ...t, twoHour: true }))}
                  onChange={(e) => setTwoHour(e.target.value)}
                  placeholder="Enter 2-hour value"
                  className={`tabular-nums w-full rounded-xl border bg-white py-2.5 pr-16 pl-3.5 text-base font-medium text-[#1e292b] focus:outline-none focus:ring-2 ${
                    twoHourErr
                      ? "border-[#c47a2c] focus:ring-[#c47a2c]/25"
                      : "border-[#dcd4c6] focus:border-[#2b6b5c] focus:ring-[#2b6b5c]/20"
                  }`}
                />
                <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-xs font-semibold text-[#526165]">
                  mg/dL
                </span>
              </div>
              {twoHourErr && (
                <p className="mt-1.5 text-xs font-medium text-[#935616]">
                  {twoHourErr}
                </p>
              )}
            </div>

            {/* Optional Notes */}
            <div>
              <label
                htmlFor="ogtt-notes"
                className="mb-1.5 block text-xs font-medium text-[#526165]"
              >
                Optional Clinical / Lab Notes
              </label>
              <input
                id="ogtt-notes"
                type="text"
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Gestational week, clinic/lab name"
                className="w-full rounded-xl border border-[#dcd4c6] bg-white px-3.5 py-2.5 text-sm text-[#1e292b] focus:border-[#2b6b5c] focus:outline-none focus:ring-2 focus:ring-[#2b6b5c]/20"
              />
            </div>

            {serverError && (
              <div className="rounded-xl border border-[#efd3a3] bg-[#fdf6ea] px-4 py-3 text-xs font-medium text-[#935616]">
                {serverError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2b6b5c] px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#1f5347] disabled:opacity-60"
            >
              <ClipboardPlus className="h-4 w-4" />
              <span>
                {submitting
                  ? "Evaluating & Saving..."
                  : "Evaluate & Save OGTT Screening"}
              </span>
            </button>
          </form>
        </section>

        {/* Right: Screening Evaluation Summary & MNT Unlock */}
        <section className="space-y-5 lg:col-span-6">
          {latest && latestEvaluation ? (
            <div className="rounded-3xl border border-[#e6dfd3] bg-white p-5 shadow-xs sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#526165] uppercase">
                  <HeartPulse className="h-3.5 w-3.5 text-[#1f6e7a]" />
                  <span>Clinical Screening Summary</span>
                </span>
                <StatusBadge
                  variant={latestEvaluation.isGdmFlagged ? "elevated" : "normal"}
                  label={
                    latestEvaluation.isGdmFlagged
                      ? `${latestEvaluation.flaggedCount} Value${
                          latestEvaluation.flaggedCount > 1 ? "s" : ""
                        } Elevated`
                      : "All Values Normal"
                  }
                />
              </div>

              {justSubmittedId === latest.id && (
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#eff6f3] px-2.5 py-1 text-xs font-medium text-[#1f5347]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Screening saved securely</span>
                </div>
              )}

              <h3 className="font-display mt-3 text-xl font-semibold text-[#1e292b]">
                {latestEvaluation.headline}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#526165]">
                {latestEvaluation.guidance}
              </p>

              {/* Breakdown Cards */}
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {latestEvaluation.metrics.map((metric) => {
                  const isElevated = metric.status === "elevated";
                  return (
                    <div
                      key={metric.key}
                      className={`rounded-2xl border p-3.5 ${
                        isElevated
                          ? "border-[#efd3a3] bg-[#fdf6ea]/80"
                          : "border-[#cbe2d7] bg-[#eff6f3]/70"
                      }`}
                    >
                      <p className="text-xs font-medium text-[#526165]">
                        {metric.label}
                      </p>
                      <p className="tabular-nums mt-1 text-2xl font-bold text-[#1e292b]">
                        {metric.valueMgDl}{" "}
                        <span className="text-xs font-normal text-[#526165]">
                          mg/dL
                        </span>
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[11px]">
                        <span className="text-[#526165]">
                          Ref &lt; {metric.cutoffMgDl}
                        </span>
                        <span
                          className={`font-semibold ${
                            isElevated ? "text-[#935616]" : "text-[#1f5347]"
                          }`}
                        >
                          {isElevated
                            ? `↑ +${metric.differenceFromCutoff}`
                            : "✓ Normal"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Dynamic Next Step Callout */}
              {latestEvaluation.isGdmFlagged ? (
                <div className="mt-6 rounded-2xl border border-[#b8d4c7] bg-gradient-to-br from-[#eff6f3] to-[#e6f1ee] p-5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2b6b5c] text-white">
                      <Leaf className="h-5 w-5" />
                    </div>
                    <div className="flex-1">
                      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1f5347] uppercase">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Unlocked: ℞ 2-Week MNT Protocol</span>
                      </p>
                      <h4 className="mt-1 text-base font-semibold text-[#1e292b]">
                        Your 9 Daily Medical Nutrition Therapy Guidelines Are Ready
                      </h4>
                      <p className="mt-1 text-xs leading-relaxed text-[#3d5750]">
                        Small, steady meal adjustments make a remarkable
                        difference. Review the 9 nutrition guidelines and begin
                        your 2-week home sugar chart.
                      </p>
                      <button
                        type="button"
                        onClick={onGoToMntGuidance}
                        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#2b6b5c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1f5347]"
                      >
                        <span>Review 9 MNT Guidelines</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-6 rounded-2xl border border-[#c8e2e6] bg-[#eef7f8] p-4">
                  <p className="text-sm font-semibold text-[#185963]">
                    Routine Antenatal Follow-Up
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#3e646a]">
                    Your OGTT values are all below diagnostic cutoffs. You can
                    still browse our pregnancy nutrition guidelines or log
                    home readings anytime.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={onGoToMntGuidance}
                      className="rounded-xl border border-[#a9d0d6] bg-white px-3.5 py-2 text-xs font-semibold text-[#185963] transition hover:bg-[#f5fbfc]"
                    >
                      Browse MNT Nutrition Tips
                    </button>
                    <button
                      type="button"
                      onClick={onGoToCharting}
                      className="rounded-xl bg-[#1f6e7a] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#17555f]"
                    >
                      Open Home Sugar Log
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-[#d8cfc0] bg-white/75 p-7 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eff6f3] text-[#2b6b5c]">
                <Stethoscope className="h-6 w-6" />
              </div>
              <h3 className="font-display mt-3 text-lg font-semibold text-[#1e292b]">
                Ready for Your Lab OGTT Results
              </h3>
              <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-[#526165]">
                Enter your Fasting, 1-hour, and 2-hour blood glucose values on
                the left to evaluate against standard cutoffs and unlock your
                care plan.
              </p>
              <div className="mx-auto mt-4 inline-flex flex-wrap items-center justify-center gap-2 rounded-xl border border-[#e6dfd3] bg-[#faf7f2] px-3.5 py-2 text-xs text-[#526165]">
                <span>Ref Cutoffs:</span>
                <strong className="text-[#1e292b]">F &lt; 92</strong>
                <span>·</span>
                <strong className="text-[#1e292b]">1h &lt; 180</strong>
                <span>·</span>
                <strong className="text-[#1e292b]">2h &lt; 153 mg/dL</strong>
              </div>
            </div>
          )}

          {/* Previous Screening History */}
          {screenings.length > 0 && (
            <div className="rounded-3xl border border-[#e6dfd3] bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1e292b]">
                <CalendarClock className="h-4 w-4 text-[#1f6e7a]" />
                <span>Saved Screening History ({screenings.length})</span>
              </div>
              <div className="mt-3 space-y-2.5">
                {screenings.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#ebe4d8] bg-[#faf7f2]/60 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#1e292b]">
                        {new Date(item.recordedAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </p>
                      {item.notes && (
                        <p className="mt-0.5 text-[#526165]">{item.notes}</p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="tabular-nums text-[#1e292b]">
                        F: <strong>{item.fastingMgDl}</strong> · 1h:{" "}
                        <strong>{item.oneHourMgDl}</strong> · 2h:{" "}
                        <strong>{item.twoHourMgDl}</strong> mg/dL
                      </span>
                      <StatusBadge
                        compact
                        variant={item.isGdmFlagged ? "elevated" : "normal"}
                        label={item.isGdmFlagged ? "MNT Recommended" : "Normal"}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
