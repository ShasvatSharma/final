# BloomSugar — GDM Screening, MNT Guidance & Home Glucose Companion

A full-stack Next.js (App Router, TypeScript, Tailwind CSS) and Supabase (PostgreSQL, Auth, Row-Level Security) clinical companion tailored for pregnant users managing **Gestational Diabetes Mellitus (GDM)** screening, **2-week Medical Nutrition Therapy (MNT)**, and **Home Blood Glucose Charting**.

---

## Core Features

1. **OGTT Screening (Page 1)**
   - Enter Hospital 75g OGTT values in `mg/dL`: **Fasting (`F`)**, **1-Hour (`1 hr`)**, and **2-Hour (`2 hr`)**.
   - Helpful tooltips explaining each reading, physiological bounds validation (`20–600 mg/dL`), and instant cutoff evaluation:
     - `Fasting >= 92 mg/dL`
     - `1-Hour >= 180 mg/dL`
     - `2-Hour >= 153 mg/dL`
   - Any reading `>=` cutoff flags `is_gdm_flagged = true` and unlocks the 2-Week MNT Diet Guidance flow.

2. **2-Week Medical Nutrition Therapy (MNT) Guidance**
   - Displays all **9 clinical MNT guidelines** with practical tips and interactive progress checkboxes persisted to `diet_plans`.
   - **"Start Diet & Charting"** action activates the 2-week plan and transitions to home sugar logging.

3. **Home Blood Glucose Charting (Page 2) & Evaluation**
   - Low-friction logging for **Fasting (`F`)**, **Post-Breakfast (2 hr)**, **Post-Lunch (2 hr)**, and **Post-Dinner (2 hr)** in `mg/dL`.
   - Supports flexible logging (twice weekly 4/day, partial 2–3/day logs, or multi-day charting).
   - Interactive SVG trend chart with `< 95 mg/dL` (Fasting) and `< 120 mg/dL` (2-hr Post-Meal) target reference lines, daily 4-slot matrix cards, date/slot filters, and inline edit/delete.
   - **"Evaluate My Readings"** computes and saves a `charting_evaluations` snapshot via `evaluateHomeCharting()`, producing either:
     - **Continue Dietary Management (MNT)**
     - **Doctor Consultation Prompt** with a readable, copyable, and printable summary of fasting and 2-hour post-meal readings.

4. **Configurable Clinical Evaluation Logic**
   - `src/lib/clinical/evaluation.ts` isolates `DEFAULT_CHARTING_CONFIG` and `evaluateConsultDoctorRule()` with a clear `TODO(clinical-signoff)` marker around the `6/8` post-meal criteria and `AND`/`OR` escalation condition so edge-case rules can be updated in one place without modifying UI or database layers.

---

## Project Structure

```text
├── .env.example
├── supabase/
│   ├── migrations/0001_initial_schema.sql   # 5 tables, triggers, indexes, strict RLS
│   └── seed.sql                             # Sample patient + OGTT + MNT + 8 readings
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── demo/route.ts                # Interactive demo session toggle
│   │   │   ├── diet-plan/route.ts           # Create/update 2-week MNT plan
│   │   │   ├── evaluate/route.ts            # Evaluate readings & persist summary
│   │   │   ├── ogtt/route.ts                # Validate, evaluate & save OGTT
│   │   │   ├── profile/route.ts             # Update profile metadata
│   │   │   ├── readings/route.ts            # List & create glucose readings
│   │   │   ├── readings/[id]/route.ts       # Edit & delete owned readings
│   │   │   └── workspace/route.ts           # Fetch authenticated workspace snapshot
│   │   ├── auth/callback/route.ts           # Supabase Magic Link PKCE callback
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── ui/InfoTooltip.tsx
│   │   ├── ui/StatusBadge.tsx
│   │   ├── AuthGate.tsx
│   │   ├── GdmCompanionApp.tsx
│   │   ├── GlucoseTrendChart.tsx
│   │   ├── HomeChartingView.tsx
│   │   ├── MntGuidanceView.tsx
│   │   └── OgttScreeningView.tsx
│   ├── lib/
│   │   ├── clinical/
│   │   │   ├── __tests__/evaluation.test.ts
│   │   │   ├── __tests__/validation.test.ts
│   │   │   ├── constants.ts                 # Cutoffs, meal slots, 9 MNT guidelines
│   │   │   ├── evaluation.ts                # Deterministic OGTT & home charting logic
│   │   │   └── validation.ts                # Zod server/client validation schemas
│   │   ├── server/
│   │   │   ├── auth-context.ts
│   │   │   ├── demo-store.ts
│   │   │   ├── http.ts
│   │   │   ├── mappers.ts
│   │   │   └── repository.ts
│   │   └── supabase/
│   │       ├── client.ts
│   │       ├── config.ts
│   │       ├── middleware.ts
│   │       └── server.ts
│   ├── middleware.ts
│   └── types/database.ts
```

---

## Setup & Run Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Connect Your Supabase Project (Optional for Demo, Required for Cloud Persistence)
1. Create a project at [supabase.com](https://supabase.com).
2. Copy `.env.example` to `.env.local` and fill in your credentials from **Project Settings -> API**:
   ```bash
   cp .env.example .env.local
   ```
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```
3. In your Supabase **SQL Editor**, run:
   - `supabase/migrations/0001_initial_schema.sql` (creates `profiles`, `ogtt_screenings`, `diet_plans`, `glucose_readings`, `charting_evaluations`, triggers, and `auth.uid()` RLS policies).
   - *(Optional)* After creating your first user in **Authentication -> Users** (or signing up in the app), run `supabase/seed.sql` to populate sample OGTT, diet plan, and 8 blood glucose readings for that account.
4. In **Authentication -> URL Configuration**, add `http://localhost:3000/auth/callback` to Redirect URLs if using Magic Link sign-in.

> **Instant Local Preview:** Even before setting `.env.local`, you can launch the app and click **"Try with Sample Data"** or **"Start Fresh"** to test every step end-to-end using the built-in Interactive Demo Mode.

### 3. Run Locally & Verify Tests
```bash
# Run unit tests (OGTT cutoffs, 6/8 & AND/OR charting rules, Zod validation)
npm test

# Typecheck
npm run typecheck

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.
