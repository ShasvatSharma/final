"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ClipboardPlus,
  Database,
  HeartPulse,
  Leaf,
  LogOut,
  Mail,
  Stethoscope,
  Trash2,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  AppWorkspaceSnapshot,
  ChartingEvaluationRecord,
  DietPlan,
  GlucoseReading,
  OgttScreening,
} from "@/types/database";
import { HomeChartingView } from "./HomeChartingView";
import { MntGuidanceView } from "./MntGuidanceView";
import { OgttScreeningView } from "./OgttScreeningView";

type ActiveStep = "screening" | "mnt" | "charting";

interface GdmCompanionAppProps {
  initialAuthenticated: boolean;
  initialSupabaseConfigured: boolean;
  initialSnapshot: AppWorkspaceSnapshot | null;
}

function chooseInitialStep(snapshot: AppWorkspaceSnapshot | null): ActiveStep {
  if (!snapshot) return "screening";
  const latestScreening = snapshot.screenings[0];
  if (!latestScreening) return "screening";
  if (latestScreening.isGdmFlagged && snapshot.dietPlans.length === 0) {
    return "mnt";
  }
  if (snapshot.dietPlans.length > 0 || snapshot.readings.length > 0) {
    return "charting";
  }
  return "screening";
}

export function GdmCompanionApp({
  initialSupabaseConfigured,
  initialSnapshot,
}: GdmCompanionAppProps) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<AppWorkspaceSnapshot | null>(
    initialSnapshot
  );
  const [activeStep, setActiveStep] = useState<ActiveStep>(() =>
    chooseInitialStep(initialSnapshot)
  );
  const [busyAction, setBusyAction] = useState(false);

  const refreshWorkspace = useCallback(async () => {
    const res = await fetch("/api/workspace", { cache: "no-store" });
    const data = await res.json();
    if (data.authenticated && data.snapshot) {
      setSnapshot(data.snapshot);
      setActiveStep(chooseInitialStep(data.snapshot));
    } else {
      router.push("/login");
      router.refresh();
    }
  }, [router]);

  async function handleSignOut() {
    setBusyAction(true);
    try {
      await fetch("/api/auth/login", { method: "DELETE" });
      if (initialSupabaseConfigured) {
        try {
          const supabase = createSupabaseBrowserClient();
          await supabase.auth.signOut();
        } catch {
          // Ignore if signed in via local session
        }
      }
      router.push("/login");
      router.refresh();
    } finally {
      setBusyAction(false);
    }
  }

  async function handleClearLocalRecords() {
    setBusyAction(true);
    try {
      const res = await fetch("/api/auth/login", { method: "PATCH" });
      if (res.ok) {
        await refreshWorkspace();
      }
    } finally {
      setBusyAction(false);
    }
  }

  if (!snapshot) {
    return null;
  }

  const latestScreening = snapshot.screenings[0] ?? null;
  const activePlan = snapshot.dietPlans[0] ?? null;
  const mntUnlocked = Boolean(latestScreening?.isGdmFlagged || activePlan);

  function handleScreeningSaved(record: OgttScreening) {
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            screenings: [record, ...prev.screenings],
          }
        : prev
    );
  }

  function handlePlanUpdated(plan: DietPlan) {
    setSnapshot((prev) => {
      if (!prev) return prev;
      const exists = prev.dietPlans.some((p) => p.id === plan.id);
      return {
        ...prev,
        dietPlans: exists
          ? prev.dietPlans.map((p) => (p.id === plan.id ? plan : p))
          : [plan, ...prev.dietPlans],
      };
    });
  }

  function handleReadingCreated(reading: GlucoseReading) {
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            readings: [reading, ...prev.readings],
          }
        : prev
    );
  }

  function handleReadingUpdated(reading: GlucoseReading) {
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            readings: prev.readings.map((r) =>
              r.id === reading.id ? reading : r
            ),
          }
        : prev
    );
  }

  function handleReadingDeleted(id: string) {
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            readings: prev.readings.filter((r) => r.id !== id),
          }
        : prev
    );
  }

  function handleEvaluationCreated(evaluation: ChartingEvaluationRecord) {
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            evaluations: [evaluation, ...prev.evaluations],
          }
        : prev
    );
  }

  const navSteps: Array<{
    id: ActiveStep;
    stepNum: string;
    title: string;
    subtitle: string;
    icon: typeof ClipboardPlus;
    badge?: string;
  }> = [
    {
      id: "screening",
      stepNum: "1",
      title: "OGTT Screening",
      subtitle: "Hospital F / 1h / 2h check",
      icon: ClipboardPlus,
      badge: latestScreening
        ? latestScreening.isGdmFlagged
          ? "MNT Triggered"
          : "Normal"
        : undefined,
    },
    {
      id: "mnt",
      stepNum: "2",
      title: "2-Week MNT Diet",
      subtitle: "℞ 9 nutrition guidelines",
      icon: Leaf,
      badge: activePlan
        ? "Active Plan"
        : mntUnlocked
        ? "Unlocked"
        : "Optional",
    },
    {
      id: "charting",
      stepNum: "3",
      title: "Home Sugar Chart",
      subtitle: "SMBG log & doctor summary",
      icon: Activity,
      badge:
        snapshot.readings.length > 0
          ? `${snapshot.readings.length} logged`
          : undefined,
    },
  ];

  return (
    <div className="min-h-screen bg-[#faf7f2] pb-16">
      {/* Top Header */}
      <header className="no-print border-b border-[#e6dfd3] bg-white/90 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#2b6b5c] text-white shadow-xs">
              <Stethoscope className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="font-display text-lg font-semibold text-[#1e292b] sm:text-xl">
                  BloomSugar
                </h1>
                <HeartPulse className="h-4 w-4 text-[#1f6e7a]" />
              </div>
              <p className="text-xs text-[#526165]">
                Patient:{" "}
                <span className="font-medium text-[#1e292b]">
                  {snapshot.user.fullName || snapshot.user.email}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                snapshot.mode === "supabase"
                  ? "border-[#cbe2d7] bg-[#eff6f3] text-[#1f5347]"
                  : "border-[#c8e2e6] bg-[#eef7f8] text-[#185963]"
              }`}
            >
              {snapshot.mode === "supabase" ? (
                <>
                  <Database className="h-3.5 w-3.5" />
                  <span>{snapshot.user.fullName || snapshot.user.email} · Cloud RLS</span>
                </>
              ) : (
                <>
                  <Mail className="h-3.5 w-3.5" />
                  <span>{snapshot.user.fullName || snapshot.user.email}</span>
                </>
              )}
            </span>

            {snapshot.mode === "local" &&
              (snapshot.screenings.length > 0 ||
                snapshot.readings.length > 0 ||
                snapshot.dietPlans.length > 0) && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={handleClearLocalRecords}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#dcd4c6] bg-white px-2.5 py-1.5 text-xs font-medium text-[#526165] transition hover:bg-[#fdf6ea] hover:text-[#935616]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear Records</span>
                </button>
              )}

            <button
              type="button"
              disabled={busyAction}
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dcd4c6] bg-white px-3 py-1.5 text-xs font-medium text-[#1e292b] transition hover:bg-[#faf7f2]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Stepper Navigation */}
      <nav
        aria-label="Care Journey Steps"
        className="no-print mx-auto mt-6 max-w-6xl px-4 sm:px-6"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {navSteps.map((step) => {
            const Icon = step.icon;
            const isActive = activeStep === step.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setActiveStep(step.id)}
                className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition sm:p-4 ${
                  isActive
                    ? "border-[#2b6b5c] bg-white shadow-sm ring-2 ring-[#2b6b5c]/15"
                    : "border-[#e6dfd3] bg-white/75 hover:border-[#b8d4c7] hover:bg-white"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                      isActive
                        ? "bg-[#2b6b5c] text-white"
                        : "bg-[#f3efe7] text-[#526165]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#526165]">
                      Step {step.stepNum}
                    </p>
                    <p className="text-sm font-semibold text-[#1e292b]">
                      {step.title}
                    </p>
                    <p className="text-[11px] text-[#526165]">
                      {step.subtitle}
                    </p>
                  </div>
                </div>
                {step.badge && (
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      step.badge === "MNT Triggered" || step.badge === "Unlocked"
                        ? "bg-[#fdf6ea] text-[#935616]"
                        : "bg-[#eff6f3] text-[#1f5347]"
                    }`}
                  >
                    {step.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Step Content */}
      <main className="mx-auto mt-6 max-w-6xl px-4 sm:px-6">
        {activeStep === "screening" && (
          <OgttScreeningView
            screenings={snapshot.screenings}
            onScreeningSaved={(record) => handleScreeningSaved(record)}
            onGoToMntGuidance={() => setActiveStep("mnt")}
            onGoToCharting={() => setActiveStep("charting")}
          />
        )}

        {activeStep === "mnt" && (
          <MntGuidanceView
            latestScreening={latestScreening}
            activePlan={activePlan}
            onPlanUpdated={handlePlanUpdated}
            onStartDietAndCharting={() => setActiveStep("charting")}
          />
        )}

        {activeStep === "charting" && (
          <HomeChartingView
            patientName={snapshot.user.fullName || snapshot.user.email}
            patientEmail={snapshot.user.email}
            readings={snapshot.readings}
            evaluations={snapshot.evaluations}
            onReadingCreated={handleReadingCreated}
            onReadingUpdated={handleReadingUpdated}
            onReadingDeleted={handleReadingDeleted}
            onEvaluationCreated={handleEvaluationCreated}
            onReviewMnt={() => setActiveStep("mnt")}
          />
        )}
      </main>

      {/* Gentle Clinical Disclaimer Footer */}
      <footer className="mx-auto mt-12 max-w-6xl px-4 text-center text-xs leading-relaxed text-[#526165] sm:px-6">
        <p>
          BloomSugar supports daily pregnancy nutrition habits and blood glucose
          charting. Screening cutoffs (FBG &ge; 92, 1h &ge; 180, 2h &ge; 153
          mg/dL) and home targets (FBG &lt; 95, 2h PP &lt; 120 mg/dL) do not
          replace individualized medical advice from your obstetric care team.
        </p>
      </footer>
    </div>
  );
}
