"use client";

import { useState } from "react";
import {
  HeartPulse,
  Stethoscope,
  User,
  ArrowRight,
  ShieldCheck,
  ClipboardPlus,
} from "lucide-react";

interface AuthGateProps {
  supabaseConfigured: boolean;
  onAuthenticated: () => Promise<void> | void;
}

export function AuthGate({ onAuthenticated }: AuthGateProps) {
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmed = name.trim();
    if (!trimmed) {
      setError("Please enter any name or ID to continue.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to continue.");
      }
      await onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#faf7f2] px-4 py-12 sm:py-20">
      <div className="mx-auto max-w-4xl">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          {/* Calm Clinical Welcome Column */}
          <div className="space-y-5 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#cbe2d7] bg-[#eff6f3] px-3.5 py-1.5 text-xs font-medium text-[#1f5347]">
              <Stethoscope className="h-4 w-4" />
              <span>BloomSugar · GDM Care Companion</span>
            </div>

            <h1 className="font-display text-3xl leading-tight font-semibold tracking-tight text-[#1e292b] sm:text-4xl">
              Simple, reassuring blood sugar care for you &amp; your doctor.
            </h1>

            <p className="text-base leading-relaxed text-[#526165]">
              Enter any name to begin your 75g OGTT screening, 2-week MNT
              nutrition plan, and home glucose chart. Enter the same name
              anytime to return right back to your saved data.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#e6dfd3] bg-white p-4 shadow-xs">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-[#1f5347]">
                  <ClipboardPlus className="h-4 w-4 text-[#2b6b5c]" />
                  <span>OGTT Screening</span>
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#526165]">
                  Checks Fasting (&lt; 92), 1-hr (&lt; 180), and 2-hr (&lt; 153)
                  mg/dL cutoffs.
                </p>
              </div>
              <div className="rounded-2xl border border-[#e6dfd3] bg-white p-4 shadow-xs">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-[#1f5347]">
                  <HeartPulse className="h-4 w-4 text-[#1f6e7a]" />
                  <span>Doctor-Ready Chart</span>
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#526165]">
                  Tracks FBG (&lt; 95) &amp; 2h PP (&lt; 120) with printable
                  clinical summaries.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#526165]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#2b6b5c]" />
              <span>
                Each name keeps its own separate, empty-by-default database
                record.
              </span>
            </div>
          </div>

          {/* Simple Name Login Card */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-[#e6dfd3] bg-white p-6 shadow-sm sm:p-8">
              <div className="flex items-center gap-3 border-b border-[#f0eae0] pb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#eff6f3] text-[#2b6b5c]">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#1e292b]">
                    Patient / User Login
                  </h2>
                  <p className="text-xs text-[#526165]">
                    Enter a new name or reuse your existing name
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="login-name"
                    className="mb-1.5 block text-xs font-semibold text-[#1e292b]"
                  >
                    Your Name or ID
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#526165]" />
                    <input
                      id="login-name"
                      type="text"
                      required
                      autoFocus
                      maxLength={100}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Type any name (e.g. Ananya, Admin, Priya)"
                      className="w-full rounded-xl border border-[#dcd4c6] bg-white py-3 pr-3.5 pl-10 text-sm text-[#1e292b] focus:border-[#2b6b5c] focus:outline-none focus:ring-2 focus:ring-[#2b6b5c]/20"
                    />
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#526165]">
                    New name = fresh workspace. Same name = opens all your
                    previously saved screenings, diet progress &amp; readings.
                  </p>
                </div>

                {error && (
                  <div className="rounded-xl border border-[#efd3a3] bg-[#fdf6ea] px-3.5 py-2.5 text-xs font-medium text-[#935616]">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2b6b5c] px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#1f5347] disabled:opacity-60"
                >
                  <span>{loading ? "Loading Your Chart..." : "Continue"}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
