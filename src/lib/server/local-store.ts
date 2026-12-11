import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import type {
  ChartingEvaluationRecord,
  DietPlan,
  GlucoseReading,
  OgttScreening,
  Profile,
} from "@/types/database";

export interface LocalUserWorkspace {
  profile: Profile;
  screenings: OgttScreening[];
  dietPlans: DietPlan[];
  readings: GlucoseReading[];
  evaluations: ChartingEvaluationRecord[];
}

type LocalStoreMap = Record<string, LocalUserWorkspace>;

const LOCAL_STORE_PATH = path.join(
  os.tmpdir(),
  "gdm-care-companion-user-workspaces-v1.json"
);

const globalForLocal = globalThis as unknown as {
  __gdmLocalWorkspaces?: LocalStoreMap;
};

export function normalizeLoginName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function userIdForName(name: string): string {
  const hash = crypto
    .createHash("sha256")
    .update(normalizeLoginName(name))
    .digest("hex");
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    `4${hash.slice(13, 16)}`,
    `8${hash.slice(17, 20)}`,
    hash.slice(20, 32),
  ].join("-");
}

function loadAllWorkspaces(): LocalStoreMap {
  if (globalForLocal.__gdmLocalWorkspaces) {
    return globalForLocal.__gdmLocalWorkspaces;
  }

  try {
    if (fs.existsSync(LOCAL_STORE_PATH)) {
      const raw = fs.readFileSync(LOCAL_STORE_PATH, "utf-8");
      const parsed = JSON.parse(raw) as LocalStoreMap;
      if (parsed && typeof parsed === "object") {
        globalForLocal.__gdmLocalWorkspaces = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall back to empty store
  }

  const empty: LocalStoreMap = {};
  globalForLocal.__gdmLocalWorkspaces = empty;
  return empty;
}

function persistAllWorkspaces(store: LocalStoreMap): void {
  globalForLocal.__gdmLocalWorkspaces = store;
  try {
    fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(store, null, 2), "utf-8");
  } catch {
    // Keep in-memory copy if tmp dir cannot be written
  }
}

export function createEmptyWorkspace(
  userId: string,
  fullName: string
): LocalUserWorkspace {
  const now = new Date().toISOString();
  return {
    profile: {
      id: userId,
      fullName,
      dietTargetWeeks: 2,
      createdAt: now,
      updatedAt: now,
    },
    screenings: [],
    dietPlans: [],
    readings: [],
    evaluations: [],
  };
}

export function getLocalWorkspace(
  userId: string,
  fullName = ""
): LocalUserWorkspace {
  const store = loadAllWorkspaces();
  if (!store[userId]) {
    store[userId] = createEmptyWorkspace(userId, fullName);
    persistAllWorkspaces(store);
  } else if (fullName && !store[userId].profile.fullName) {
    store[userId].profile.fullName = fullName;
    store[userId].profile.updatedAt = new Date().toISOString();
    persistAllWorkspaces(store);
  }
  return store[userId];
}

export function saveLocalWorkspace(
  userId: string,
  workspace: LocalUserWorkspace
): void {
  const store = loadAllWorkspaces();
  store[userId] = workspace;
  persistAllWorkspaces(store);
}

export function clearLocalWorkspace(
  userId: string,
  fullName: string
): LocalUserWorkspace {
  const fresh = createEmptyWorkspace(userId, fullName);
  saveLocalWorkspace(userId, fresh);
  return fresh;
}
