"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  Calendar,
  Check,
  Clock,
  Copy,
  Droplet,
  Edit3,
  FileSpreadsheet,
  HeartPulse,
  Plus,
  Printer,
  Stethoscope,
  Trash2,
  X,
} from "lucide-react";
import {
  GLUCOSE_BOUNDS_MG_DL,
  MEAL_SLOTS,
  MEAL_SLOT_VALUES,
  type MealSlot,
} from "@/lib/clinical/constants";
import { evaluateHomeCharting } from "@/lib/clinical/evaluation";
import type {
  ChartingEvaluationRecord,
  GlucoseReading,
} from "@/types/database";
import { GlucoseTrendChart } from "./GlucoseTrendChart";
import { InfoTooltip } from "./ui/InfoTooltip";
import { StatusBadge } from "./ui/StatusBadge";

interface HomeChartingViewProps {
  patientName: string;
  patientEmail: string;
  readings: GlucoseReading[];
  evaluations: ChartingEvaluationRecord[];
  onReadingCreated: (reading: GlucoseReading) => void;
  onReadingUpdated: (reading: GlucoseReading) => void;
  onReadingDeleted: (id: string) => void;
  onEvaluationCreated: (evaluation: ChartingEvaluationRecord) => void;
  onReviewMnt: () => void;
}

const CLINICAL_CODES: Record<MealSlot, string> = {
  fasting: "FBG",
  post_breakfast: "2h PP-B",
  post_lunch: "2h PP-L",
  post_dinner: "2h PP-D",
};

function localTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function localYesterdayIso(): string {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function HomeChartingView({
  patientName,
  patientEmail,
  readings,
  evaluations,
  onReadingCreated,
  onReadingUpdated,
  onReadingDeleted,
  onEvaluationCreated,
  onReviewMnt,
}: HomeChartingViewProps) {
  const todayIso = localTodayIso();
  const yesterdayIso = localYesterdayIso();

  // Log form state
  const [loggedDate, setLoggedDate] = useState(todayIso);
  const [mealSlot, setMealSlot] = useState<MealSlot>("fasting");
  const [valueInput, setValueInput] = useState("");
  const [notesInput, setNotesInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [savingReading, setSavingReading] = useState(false);

  // Filters
  const [dateFilter, setDateFilter] = useState<string>("all");
  const [slotFilter, setSlotFilter] = useState<MealSlot | "all">("all");

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editSlot, setEditSlot] = useState<MealSlot>("fasting");
  const [editValue, setEditValue] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  // Evaluation state
  const [evaluating, setEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const livePreview = useMemo(
    () =>
      evaluateHomeCharting(
        readings.map((r) => ({
          id: r.id,
          loggedDate: r.loggedDate,
          mealSlot: r.mealSlot,
          valueMgDl: r.valueMgDl,
          notes: r.notes,
        }))
      ),
    [readings]
  );

  const latestEvaluation = evaluations[0] ?? null;

  const uniqueDates = useMemo(() => {
    const set = new Set(readings.map((r) => r.loggedDate));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [readings]);

  const filteredReadings = useMemo(() => {
    return readings.filter((r) => {
      if (dateFilter !== "all" && r.loggedDate !== dateFilter) return false;
      if (slotFilter !== "all" && r.mealSlot !== slotFilter) return false;
      return true;
    });
  }, [readings, dateFilter, slotFilter]);

  const filteredDailyGroups = useMemo(() => {
    return livePreview.dailyBreakdown.filter((day) =>
      dateFilter === "all" ? true : day.date === dateFilter
    );
  }, [livePreview.dailyBreakdown, dateFilter]);

  async function handleAddReading(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const numeric = Number(valueInput);
    if (!valueInput.trim() || !Number.isFinite(numeric)) {
      setFormError("Please enter a valid glucose number in mg/dL.");
      return;
    }
    if (
      numeric < GLUCOSE_BOUNDS_MG_DL.min ||
      numeric > GLUCOSE_BOUNDS_MG_DL.max
    ) {
      setFormError(
        `Reading must be between ${GLUCOSE_BOUNDS_MG_DL.min} and ${GLUCOSE_BOUNDS_MG_DL.max} mg/dL.`
      );
      return;
    }

    setSavingReading(true);
    try {
      const res = await fetch("/api/readings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          loggedDate,
          mealSlot,
          valueMgDl: numeric,
          notes: notesInput.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not save reading.");
      }
      onReadingCreated(data.reading);
      setValueInput("");
      setNotesInput("");

      const idx = MEAL_SLOT_VALUES.indexOf(mealSlot);
      if (idx >= 0 && idx < MEAL_SLOT_VALUES.length - 1) {
        setMealSlot(MEAL_SLOT_VALUES[idx + 1]);
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save reading."
      );
    } finally {
      setSavingReading(false);
    }
  }

  function startEdit(reading: GlucoseReading) {
    setEditingId(reading.id);
    setEditDate(reading.loggedDate);
    setEditSlot(reading.mealSlot);
    setEditValue(String(reading.valueMgDl));
    setEditNotes(reading.notes ?? "");
  }

  async function saveEdit(id: string) {
    const numeric = Number(editValue);
    if (
      !Number.isFinite(numeric) ||
      numeric < GLUCOSE_BOUNDS_MG_DL.min ||
      numeric > GLUCOSE_BOUNDS_MG_DL.max
    ) {
      return;
    }

    setEditSaving(true);
    try {
      const res = await fetch(`/api/readings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          loggedDate: editDate,
          mealSlot: editSlot,
          valueMgDl: numeric,
          notes: editNotes.trim() || null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.reading) {
        onReadingUpdated(data.reading);
        setEditingId(null);
      }
    } finally {
      setEditSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/readings/${id}`, { method: "DELETE" });
    if (res.ok) {
      onReadingDeleted(id);
    }
  }

  async function handleEvaluate() {
    setEvalError(null);
    setEvaluating(true);
    try {
      const res = await fetch("/api/evaluate", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to evaluate readings.");
      }
      onEvaluationCreated(data.evaluation);
    } catch (err) {
      setEvalError(
        err instanceof Error ? err.message : "Failed to run evaluation."
      );
    } finally {
      setEvaluating(false);
    }
  }

  function buildDoctorSummaryText(evalRecord: ChartingEvaluationRecord): string {
    const summary = evalRecord.summaryJson;
    const lines = [
      `GDM CLINICAL BLOOD GLUCOSE REPORT (SMBG)`,
      `Patient: ${patientName || "Patient"}${
        patientEmail && !patientEmail.endsWith("@bloomsugar.app")
          ? ` (${patientEmail})`
          : ""
      }`,
      `Evaluated: ${new Date(evalRecord.evaluatedAt).toLocaleString()}`,
      `Clinical Recommendation: ${
        evalRecord.status === "consult_doctor"
          ? "CONSULT DOCTOR FOR REVIEW"
          : "CONTINUE DIETARY MANAGEMENT (MNT)"
      }`,
      ``,
      `Target Criteria: FBG < 95 mg/dL | 2h PP < 120 mg/dL`,
      `Fasting (FBG): ${evalRecord.fastingPassCount}/${evalRecord.fastingCount} in target${
        summary.metrics.fastingAverageMgDl !== null
          ? ` | Avg: ${summary.metrics.fastingAverageMgDl} mg/dL | Peak: ${summary.metrics.fastingMaxMgDl} mg/dL`
          : ""
      }`,
      `2-Hr Post-Meal (PP): ${evalRecord.postMealUnder120Count}/${evalRecord.postMealCount} < 120 mg/dL, ${evalRecord.postMealOver120Count} >= 120 mg/dL${
        summary.metrics.postMealAverageMgDl !== null
          ? ` | Avg: ${summary.metrics.postMealAverageMgDl} mg/dL | Peak: ${summary.metrics.postMealMaxMgDl} mg/dL`
          : ""
      }`,
      ``,
      `Daily Log (mg/dL) [↑ = Above Target]:`,
      ...summary.dailyBreakdown.map((d) => {
        const fmt = (v: number | null, limit: number) =>
          v === null ? "—" : `${v}${v >= limit ? "↑" : "✓"}`;
        return `- ${d.date} | FBG: ${fmt(d.fasting, 95)} | 2h PP-B: ${fmt(
          d.postBreakfast,
          120
        )} | 2h PP-L: ${fmt(d.postLunch, 120)} | 2h PP-D: ${fmt(
          d.postDinner,
          120
        )}`;
      }),
    ];
    return lines.join("\n");
  }

  async function handleCopySummary(evalRecord: ChartingEvaluationRecord) {
    try {
      await navigator.clipboard.writeText(buildDoctorSummaryText(evalRecord));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      // Clipboard fallback ignored
    }
  }

  const selectedSlotMeta = MEAL_SLOTS[mealSlot];

  return (
    <div className="space-y-6">
      {/* Top Grid: Quick Log Form + Trend Chart & Live Snapshot */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Log Reading Form */}
        <section className="no-print rounded-3xl border border-[#e6dfd3] bg-white p-5 shadow-xs sm:p-6 lg:col-span-5">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#2b6b5c] uppercase">
              <Droplet className="h-3.5 w-3.5" />
              <span>Page 2 · Home SMBG Charting</span>
            </p>
            <h2 className="font-display mt-1 text-2xl font-semibold text-[#1e292b]">
              Log Blood Glucose Reading
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#526165]">
              Ideally log 4 readings/day twice a week—or record partial days
              (2–3 readings) and multiple days as you go.
            </p>
          </div>

          <form onSubmit={handleAddReading} className="mt-5 space-y-4">
            {/* Date Picker + Quick Chips */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="reading-date"
                  className="text-xs font-semibold text-[#1e292b]"
                >
                  Date
                </label>
                <div className="flex gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setLoggedDate(todayIso)}
                    className={`rounded-full px-2.5 py-0.5 font-medium transition ${
                      loggedDate === todayIso
                        ? "bg-[#2b6b5c] text-white"
                        : "bg-[#f3efe7] text-[#526165] hover:bg-[#e6dfd3]"
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setLoggedDate(yesterdayIso)}
                    className={`rounded-full px-2.5 py-0.5 font-medium transition ${
                      loggedDate === yesterdayIso
                        ? "bg-[#2b6b5c] text-white"
                        : "bg-[#f3efe7] text-[#526165] hover:bg-[#e6dfd3]"
                    }`}
                  >
                    Yesterday
                  </button>
                </div>
              </div>
              <div className="relative mt-1.5">
                <Calendar className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#526165]" />
                <input
                  id="reading-date"
                  type="date"
                  required
                  value={loggedDate}
                  onChange={(e) => setLoggedDate(e.target.value)}
                  className="w-full rounded-xl border border-[#dcd4c6] bg-white py-2.5 pr-3 pl-9 text-sm text-[#1e292b] focus:border-[#2b6b5c] focus:outline-none focus:ring-2 focus:ring-[#2b6b5c]/20"
                />
              </div>
            </div>

            {/* Meal Slot Selector */}
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1e292b]">
                  <Clock className="h-3.5 w-3.5 text-[#1f6e7a]" />
                  <span>Meal Time Slot</span>
                </span>
                <span className="text-[11px] font-medium text-[#1f6e7a]">
                  Target: {selectedSlotMeta.targetLabel}
                </span>
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {MEAL_SLOT_VALUES.map((slotKey) => {
                  const meta = MEAL_SLOTS[slotKey];
                  const active = mealSlot === slotKey;
                  return (
                    <button
                      key={slotKey}
                      type="button"
                      onClick={() => setMealSlot(slotKey)}
                      className={`rounded-xl border px-3 py-2 text-left transition ${
                        active
                          ? "border-[#2b6b5c] bg-[#eff6f3] text-[#1f5347] shadow-2xs"
                          : "border-[#e6dfd3] bg-[#faf7f2]/60 text-[#526165] hover:border-[#b8d4c7]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-xs font-semibold">{meta.shortLabel}</p>
                        <span className="rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-bold">
                          {CLINICAL_CODES[slotKey]}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] opacity-80">
                        {meta.targetLabel}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Value mg/dL */}
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="reading-value"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#1e292b]"
                >
                  <Droplet className="h-3.5 w-3.5 text-[#2b6b5c]" />
                  <span>Blood Glucose Reading</span>
                  <InfoTooltip
                    label={selectedSlotMeta.label}
                    content={selectedSlotMeta.helper}
                  />
                </label>
                <span className="text-[11px] text-[#526165]">
                  {selectedSlotMeta.targetLabel}
                </span>
              </div>
              <div className="relative mt-1.5">
                <input
                  id="reading-value"
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  required
                  value={valueInput}
                  onChange={(e) => setValueInput(e.target.value)}
                  placeholder="Enter reading"
                  className="tabular-nums w-full rounded-xl border border-[#dcd4c6] bg-white py-2.5 pr-16 pl-3.5 text-base font-medium text-[#1e292b] focus:border-[#2b6b5c] focus:outline-none focus:ring-2 focus:ring-[#2b6b5c]/20"
                />
                <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-xs font-semibold text-[#526165]">
                  mg/dL
                </span>
              </div>
            </div>

            {/* Meal / Context Notes */}
            <div>
              <label
                htmlFor="reading-notes"
                className="mb-1 block text-xs font-medium text-[#526165]"
              >
                Meal / Clinical Context Note (optional)
              </label>
              <input
                id="reading-notes"
                type="text"
                maxLength={500}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="e.g. Meal eaten, walk, or symptoms"
                className="w-full rounded-xl border border-[#dcd4c6] bg-white px-3.5 py-2 text-sm text-[#1e292b] focus:border-[#2b6b5c] focus:outline-none focus:ring-2 focus:ring-[#2b6b5c]/20"
              />
            </div>

            {formError && (
              <div className="rounded-xl border border-[#efd3a3] bg-[#fdf6ea] px-3.5 py-2.5 text-xs font-medium text-[#935616]">
                {formError}
              </div>
            )}

            <button
              type="submit"
              disabled={savingReading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2b6b5c] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#1f5347] disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              <span>{savingReading ? "Saving..." : "Add Reading"}</span>
            </button>
          </form>
        </section>

        {/* Right: Quick Stats + Visual Trend Chart + Evaluate CTA */}
        <section className="space-y-5 lg:col-span-7">
          {/* Quick Snapshot Metrics */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-[#e6dfd3] bg-white p-4">
              <p className="flex items-center gap-1 text-[11px] font-medium text-[#526165]">
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#526165]" />
                <span>Total Logged</span>
              </p>
              <p className="tabular-nums mt-1 text-2xl font-bold text-[#1e292b]">
                {livePreview.metrics.totalReadings}
              </p>
              <p className="mt-0.5 text-[11px] text-[#526165]">
                across {livePreview.metrics.distinctDays} day
                {livePreview.metrics.distinctDays === 1 ? "" : "s"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#cbe2d7] bg-[#eff6f3]/65 p-4">
              <p className="flex items-center gap-1 text-[11px] font-medium text-[#1f5347]">
                <Droplet className="h-3.5 w-3.5" />
                <span>FBG &lt; 95</span>
              </p>
              <p className="tabular-nums mt-1 text-2xl font-bold text-[#1f5347]">
                {livePreview.metrics.fastingPassCount}/
                {livePreview.metrics.fastingCount}
              </p>
              <p className="mt-0.5 text-[11px] text-[#3d5750]">
                {livePreview.metrics.fastingAverageMgDl !== null
                  ? `Avg ${livePreview.metrics.fastingAverageMgDl} mg/dL`
                  : "No fasting yet"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#c8e2e6] bg-[#eef7f8]/70 p-4">
              <p className="flex items-center gap-1 text-[11px] font-medium text-[#185963]">
                <HeartPulse className="h-3.5 w-3.5" />
                <span>2h PP &lt; 120</span>
              </p>
              <p className="tabular-nums mt-1 text-2xl font-bold text-[#185963]">
                {livePreview.metrics.postMealUnder120Count}/
                {livePreview.metrics.postMealCount}
              </p>
              <p className="mt-0.5 text-[11px] text-[#3e646a]">
                {livePreview.metrics.postMealAverageMgDl !== null
                  ? `Avg ${livePreview.metrics.postMealAverageMgDl} mg/dL`
                  : "No post-meal yet"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#e6dfd3] bg-white p-4">
              <p className="flex items-center gap-1 text-[11px] font-medium text-[#526165]">
                <Stethoscope className="h-3.5 w-3.5 text-[#935616]" />
                <span>2h PP &ge; 120</span>
              </p>
              <p className="tabular-nums mt-1 text-2xl font-bold text-[#935616]">
                {livePreview.metrics.postMealOver120Count}
              </p>
              <p className="mt-0.5 text-[11px] text-[#526165]">
                {livePreview.metrics.postMealMaxMgDl !== null
                  ? `Peak ${livePreview.metrics.postMealMaxMgDl} mg/dL`
                  : "—"}
              </p>
            </div>
          </div>

          <GlucoseTrendChart readings={readings} />

          {/* Evaluate My Readings Action Bar */}
          <div className="no-print flex flex-col justify-between gap-4 rounded-3xl border border-[#b8d4c7] bg-gradient-to-r from-[#eff6f3] to-[#eef7f8] p-5 sm:flex-row sm:items-center">
            <div>
              <h3 className="flex items-center gap-2 text-base font-semibold text-[#1e292b]">
                <Stethoscope className="h-4 w-4 text-[#1f6e7a]" />
                <span>Ready for Clinical Chart Evaluation?</span>
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-[#3d5750]">
                Evaluate against FBG (&lt; 95 mg/dL) and 2h PP (&lt; 120 mg/dL)
                targets and generate a doctor-ready summary.
              </p>
            </div>
            <button
              type="button"
              disabled={evaluating || readings.length === 0}
              onClick={handleEvaluate}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1f6e7a] px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#17555f] disabled:opacity-50"
            >
              <Activity className="h-4 w-4" />
              <span>
                {evaluating ? "Evaluating..." : "Evaluate My Readings"}
              </span>
            </button>
          </div>

          {evalError && (
            <div className="rounded-xl border border-[#efd3a3] bg-[#fdf6ea] px-4 py-3 text-xs font-medium text-[#935616]">
              {evalError}
            </div>
          )}
        </section>
      </div>

      {/* Evaluation & Next-Step Outcome Card */}
      {latestEvaluation && (
        <section
          className={`rounded-3xl border p-6 shadow-xs sm:p-8 ${
            latestEvaluation.status === "consult_doctor"
              ? "border-[#efd3a3] bg-gradient-to-br from-[#fdf6ea] via-white to-[#faf7f2]"
              : "border-[#cbe2d7] bg-gradient-to-br from-[#eff6f3] via-white to-[#eef7f8]"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  variant={
                    latestEvaluation.status === "consult_doctor"
                      ? "elevated"
                      : "normal"
                  }
                  label={
                    latestEvaluation.status === "consult_doctor"
                      ? "Doctor Consultation Recommended"
                      : "Continue Dietary Management (MNT)"
                  }
                />
                <span className="text-xs text-[#526165]">
                  Evaluated{" "}
                  {new Date(latestEvaluation.evaluatedAt).toLocaleString(
                    undefined,
                    {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    }
                  )}
                </span>
              </div>

              <h3 className="font-display mt-3 flex items-center gap-2 text-2xl font-semibold text-[#1e292b]">
                {latestEvaluation.status === "consult_doctor" ? (
                  <Stethoscope className="h-6 w-6 shrink-0 text-[#935616]" />
                ) : (
                  <HeartPulse className="h-6 w-6 shrink-0 text-[#2b6b5c]" />
                )}
                <span>{latestEvaluation.summaryJson.headline}</span>
              </h3>

              <p className="mt-2 text-sm leading-relaxed text-[#526165]">
                {latestEvaluation.summaryJson.explanation}
              </p>

              <ul className="mt-4 space-y-2">
                {latestEvaluation.summaryJson.actionItems.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs leading-relaxed text-[#1e292b]"
                  >
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2b6b5c]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Doctor Summary Actions */}
            <div className="no-print flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleCopySummary(latestEvaluation)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#dcd4c6] bg-white px-3.5 py-2 text-xs font-semibold text-[#1e292b] transition hover:bg-[#faf7f2]"
              >
                {copiedSummary ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#2b6b5c]" />
                    <span>Copied Report</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Summary for Doctor</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#dcd4c6] bg-white px-3.5 py-2 text-xs font-semibold text-[#1e292b] transition hover:bg-[#faf7f2]"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print Report</span>
              </button>
              {latestEvaluation.status === "continue_mnt" && (
                <button
                  type="button"
                  onClick={onReviewMnt}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2b6b5c] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#1f5347]"
                >
                  <span>Review ℞ MNT Guidelines</span>
                </button>
              )}
            </div>
          </div>

          {/* Readable Clinical Summary Box for Doctor Visit */}
          <div className="mt-6 rounded-2xl border border-[#e6dfd3] bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0eae0] pb-3">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#1e292b] uppercase">
                <Stethoscope className="h-4 w-4 text-[#1f6e7a]" />
                <span>Doctor-Ready SMBG Clinical Summary</span>
              </p>
              <span className="text-xs text-[#526165]">
                Ref: FBG &lt; 95 mg/dL · 2h PP &lt; 120 mg/dL · ✓ = In Target · ↑
                = Elevated
              </span>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {MEAL_SLOT_VALUES.map((slotKey) => {
                const slotStats =
                  latestEvaluation.summaryJson.metrics.bySlot[slotKey];
                const meta = MEAL_SLOTS[slotKey];
                return (
                  <div
                    key={slotKey}
                    className="rounded-xl border border-[#ebe4d8] bg-[#faf7f2]/60 p-3"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-xs font-semibold text-[#1e292b]">
                        {meta.shortLabel}
                      </p>
                      <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#1f6e7a]">
                        {CLINICAL_CODES[slotKey]}
                      </span>
                    </div>
                    <p className="tabular-nums mt-1 text-lg font-bold text-[#1e292b]">
                      {slotStats.averageMgDl !== null
                        ? `${slotStats.averageMgDl} mg/dL avg`
                        : "—"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#526165]">
                      {slotStats.passCount}/{slotStats.count} within{" "}
                      {meta.targetLabel}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Daily Matrix + Filterable Log */}
      <section className="rounded-3xl border border-[#e6dfd3] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[#f0eae0] pb-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-semibold text-[#1e292b]">
              <FileSpreadsheet className="h-4 w-4 text-[#2b6b5c]" />
              <span>Logged Readings by Day</span>
            </h3>
            <p className="text-xs text-[#526165]">
              Filter by date or meal slot, or edit/delete any reading to correct
              typos.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-xl border border-[#dcd4c6] bg-[#faf7f2] px-3 py-1.5 text-xs font-medium text-[#1e292b] focus:border-[#2b6b5c] focus:outline-none"
            >
              <option value="all">All Dates ({uniqueDates.length})</option>
              {uniqueDates.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by meal slot"
              value={slotFilter}
              onChange={(e) =>
                setSlotFilter(e.target.value as MealSlot | "all")
              }
              className="rounded-xl border border-[#dcd4c6] bg-[#faf7f2] px-3 py-1.5 text-xs font-medium text-[#1e292b] focus:border-[#2b6b5c] focus:outline-none"
            >
              <option value="all">All Slots</option>
              {MEAL_SLOT_VALUES.map((slot) => (
                <option key={slot} value={slot}>
                  {MEAL_SLOTS[slot].label} ({CLINICAL_CODES[slot]})
                </option>
              ))}
            </select>

            {(dateFilter !== "all" || slotFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setDateFilter("all");
                  setSlotFilter("all");
                }}
                className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#1f6e7a] hover:bg-[#eef7f8]"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Daily 4-Slot Matrix */}
        {filteredDailyGroups.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredDailyGroups.map((day) => (
              <div
                key={day.date}
                className="rounded-2xl border border-[#ebe4d8] bg-[#faf7f2]/70 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#1e292b]">
                    {day.date}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#526165]">
                    {day.readingsCount}/4 slots
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-1.5 text-center text-xs">
                  {(
                    [
                      { label: "FBG", val: day.fasting, max: 95 },
                      { label: "PP-B", val: day.postBreakfast, max: 120 },
                      { label: "PP-L", val: day.postLunch, max: 120 },
                      { label: "PP-D", val: day.postDinner, max: 120 },
                    ] as const
                  ).map((cell) => {
                    const hasVal = cell.val !== null;
                    const ok = hasVal && cell.val! < cell.max;
                    return (
                      <div
                        key={cell.label}
                        className={`rounded-xl border px-1.5 py-2 ${
                          !hasVal
                            ? "border-[#e6dfd3] bg-white/60 text-[#879295]"
                            : ok
                            ? "border-[#cbe2d7] bg-[#eff6f3] text-[#1f5347]"
                            : "border-[#efd3a3] bg-[#fdf6ea] text-[#935616]"
                        }`}
                      >
                        <p className="text-[10px] font-medium">{cell.label}</p>
                        <p className="tabular-nums mt-0.5 text-sm font-bold">
                          {hasVal
                            ? `${cell.val}${ok ? "✓" : "↑"}`
                            : "—"}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Detailed Editable Table */}
        {filteredReadings.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#526165]">
            No readings logged yet. Use the form on the left to add your first
            blood glucose measurement.
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#ebe4d8] text-xs font-semibold text-[#526165]">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Meal Slot</th>
                  <th className="py-2.5 pr-4">Reading</th>
                  <th className="py-2.5 pr-4">Target Status</th>
                  <th className="py-2.5 pr-4">Notes</th>
                  <th className="no-print py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0eae0]">
                {filteredReadings.map((reading) => {
                  const meta = MEAL_SLOTS[reading.mealSlot];
                  const isPass = reading.valueMgDl < meta.targetMgDl;
                  const isEditing = editingId === reading.id;

                  if (isEditing) {
                    return (
                      <tr key={reading.id} className="bg-[#faf7f2]">
                        <td className="py-2.5 pr-2">
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="rounded-lg border border-[#dcd4c6] bg-white px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="py-2.5 pr-2">
                          <select
                            value={editSlot}
                            onChange={(e) =>
                              setEditSlot(e.target.value as MealSlot)
                            }
                            className="rounded-lg border border-[#dcd4c6] bg-white px-2 py-1 text-xs"
                          >
                            {MEAL_SLOT_VALUES.map((s) => (
                              <option key={s} value={s}>
                                {MEAL_SLOTS[s].label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 pr-2">
                          <input
                            type="number"
                            step="0.1"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            className="tabular-nums w-24 rounded-lg border border-[#dcd4c6] bg-white px-2 py-1 text-xs font-semibold"
                          />
                        </td>
                        <td className="py-2.5 pr-2 text-xs text-[#526165]">
                          Editing...
                        </td>
                        <td className="py-2.5 pr-2">
                          <input
                            type="text"
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            placeholder="Optional note"
                            className="w-full rounded-lg border border-[#dcd4c6] bg-white px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={editSaving}
                              onClick={() => saveEdit(reading.id)}
                              className="rounded-lg bg-[#2b6b5c] p-1.5 text-white hover:bg-[#1f5347]"
                              title="Save changes"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-lg border border-[#dcd4c6] bg-white p-1.5 text-[#526165] hover:bg-[#f3efe7]"
                              title="Cancel"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={reading.id} className="hover:bg-[#faf7f2]/60">
                      <td className="py-3 pr-4 font-medium text-[#1e292b]">
                        {reading.loggedDate}
                      </td>
                      <td className="py-3 pr-4 text-xs font-medium text-[#526165]">
                        <span className="mr-1.5 rounded bg-[#f3efe7] px-1.5 py-0.5 text-[10px] font-bold text-[#1e292b]">
                          {CLINICAL_CODES[reading.mealSlot]}
                        </span>
                        {meta.label}
                      </td>
                      <td className="tabular-nums py-3 pr-4 font-bold text-[#1e292b]">
                        {reading.valueMgDl}{" "}
                        <span className="text-xs font-normal text-[#526165]">
                          mg/dL
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge
                          compact
                          variant={isPass ? "normal" : "elevated"}
                          label={
                            isPass
                              ? `✓ Within (${meta.targetLabel})`
                              : `↑ Elevated (${meta.targetLabel})`
                          }
                        />
                      </td>
                      <td className="max-w-xs truncate py-3 pr-4 text-xs text-[#526165]">
                        {reading.notes ?? "—"}
                      </td>
                      <td className="no-print py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(reading)}
                            className="rounded-lg p-1.5 text-[#526165] transition hover:bg-[#f3efe7] hover:text-[#1e292b]"
                            aria-label={`Edit reading on ${reading.loggedDate}`}
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(reading.id)}
                            className="rounded-lg p-1.5 text-[#526165] transition hover:bg-[#fdf6ea] hover:text-[#935616]"
                            aria-label={`Delete reading on ${reading.loggedDate}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
