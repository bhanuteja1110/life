import type { AppDataState, BackupPayload } from "@/types";
import { createDefaultSettings } from "./constants";
import { isValidDateKey } from "./date";

export const BACKUP_SCHEMA_VERSION = 1;

export interface BackupSummary {
  exportedAt: string;
  routinesCount: number;
  routineLogsCount: number;
  habitsCount: number;
  habitLogsCount: number;
  tasksCount: number;
  waterLogsCount: number;
  activitiesCount: number;
  meditationsCount: number;
  sleepLogsCount: number;
  remindersCount: number;
  totalRecords: number;
}

export function createBackupPayload(state: AppDataState): BackupPayload {
  // Never export private per-device push auth token into portable JSON backup files
  const safeSettings = {
    ...state.settings,
    pushDeviceId: undefined,
    pushDeviceToken: undefined,
    pushEnabled: false,
    pushLastSyncedAt: undefined,
  };
  return {
    app: "cadence-life-tracker",
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      ...state,
      settings: safeSettings,
    },
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateBackupPayload(
  raw: unknown
): { valid: true; payload: BackupPayload; summary: BackupSummary } | { valid: false; errors: string[] } {
  const errors: string[] = [];

  if (!isObject(raw)) {
    return { valid: false, errors: ["Backup file must be a valid JSON object."] };
  }

  if (raw.app !== "cadence-life-tracker") {
    errors.push("Unrecognized backup format. Expected a Cadence Life Tracker backup file.");
  }

  if (raw.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    errors.push(`Unsupported backup schema version (${String(raw.schemaVersion)}).`);
  }

  if (!isObject(raw.data)) {
    errors.push("Missing data section in backup file.");
    return { valid: false, errors };
  }

  const d = raw.data;

  const requiredArrays = [
    "routines",
    "routineLogs",
    "dailySnapshots",
    "waterLogs",
    "activities",
    "meditations",
    "sleepLogs",
    "tasks",
    "habits",
    "habitLogs",
    "reminders",
  ] as const;

  for (const key of requiredArrays) {
    if (!Array.isArray(d[key])) {
      errors.push(`Missing or invalid "${key}" collection.`);
    }
  }

  if (!isObject(d.settings)) {
    errors.push("Missing or invalid settings object.");
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  // Spot-validate dateKey fields across dated collections
  const datedKeys = [
    "routineLogs",
    "dailySnapshots",
    "waterLogs",
    "activities",
    "meditations",
    "sleepLogs",
    "tasks",
    "habitLogs",
  ] as const;

  for (const key of datedKeys) {
    const arr = d[key] as unknown[];
    for (let i = 0; i < arr.length; i++) {
      const item = arr[i];
      if (!isObject(item) || typeof item.dateKey !== "string" || !isValidDateKey(item.dateKey)) {
        errors.push(`Invalid date entry found in "${key}" at item ${i + 1}.`);
        break;
      }
    }
  }

  // Validate positive numeric values for water logs
  const waterArr = d.waterLogs as Array<Record<string, unknown>>;
  for (let i = 0; i < waterArr.length; i++) {
    if (typeof waterArr[i].amountMl !== "number" || (waterArr[i].amountMl as number) <= 0) {
      errors.push(`Invalid water amount in "waterLogs" at item ${i + 1}.`);
      break;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const defaults = createDefaultSettings();
  const rawSettings = d.settings as Record<string, unknown>;
  const safeSettings = {
    ...defaults,
    ...rawSettings,
    id: "profile" as const,
    waterGoalMl:
      typeof rawSettings.waterGoalMl === "number" && rawSettings.waterGoalMl > 0
        ? rawSettings.waterGoalMl
        : defaults.waterGoalMl,
    walkingGoalMinutes:
      typeof rawSettings.walkingGoalMinutes === "number" && rawSettings.walkingGoalMinutes > 0
        ? rawSettings.walkingGoalMinutes
        : defaults.walkingGoalMinutes,
    meditationGoalMinutes:
      typeof rawSettings.meditationGoalMinutes === "number" && rawSettings.meditationGoalMinutes > 0
        ? rawSettings.meditationGoalMinutes
        : defaults.meditationGoalMinutes,
  };

  const normalizedData: AppDataState = {
    settings: safeSettings,
    routines: d.routines as AppDataState["routines"],
    routineLogs: d.routineLogs as AppDataState["routineLogs"],
    dailySnapshots: d.dailySnapshots as AppDataState["dailySnapshots"],
    waterLogs: d.waterLogs as AppDataState["waterLogs"],
    activities: d.activities as AppDataState["activities"],
    meditations: d.meditations as AppDataState["meditations"],
    sleepLogs: d.sleepLogs as AppDataState["sleepLogs"],
    tasks: d.tasks as AppDataState["tasks"],
    habits: d.habits as AppDataState["habits"],
    habitLogs: d.habitLogs as AppDataState["habitLogs"],
    reminders: d.reminders as AppDataState["reminders"],
  };

  const exportedAt = typeof raw.exportedAt === "string" ? raw.exportedAt : new Date().toISOString();

  const summary: BackupSummary = {
    exportedAt,
    routinesCount: normalizedData.routines.length,
    routineLogsCount: normalizedData.routineLogs.length,
    habitsCount: normalizedData.habits.length,
    habitLogsCount: normalizedData.habitLogs.length,
    tasksCount: normalizedData.tasks.length,
    waterLogsCount: normalizedData.waterLogs.length,
    activitiesCount: normalizedData.activities.length,
    meditationsCount: normalizedData.meditations.length,
    sleepLogsCount: normalizedData.sleepLogs.length,
    remindersCount: normalizedData.reminders.length,
    totalRecords:
      normalizedData.routines.length +
      normalizedData.routineLogs.length +
      normalizedData.habits.length +
      normalizedData.habitLogs.length +
      normalizedData.tasks.length +
      normalizedData.waterLogs.length +
      normalizedData.activities.length +
      normalizedData.meditations.length +
      normalizedData.sleepLogs.length +
      normalizedData.reminders.length,
  };

  return {
    valid: true,
    payload: {
      app: "cadence-life-tracker",
      schemaVersion: 1,
      exportedAt,
      data: normalizedData,
    },
    summary,
  };
}

function mergeByKey<T>(existing: T[], incoming: T[], getKey: (item: T) => string): T[] {
  const map = new Map<string, T>();
  for (const item of incoming) {
    map.set(getKey(item), item);
  }
  // Existing records always take precedence in merge mode to protect local edits
  for (const item of existing) {
    map.set(getKey(item), item);
  }
  return Array.from(map.values());
}

/**
 * Merges imported backup data into existing state without overwriting existing records.
 */
export function mergeBackupData(existing: AppDataState, incoming: AppDataState): AppDataState {
  return {
    settings: {
      ...incoming.settings,
      ...existing.settings,
      onboardingCompleted: existing.settings.onboardingCompleted || incoming.settings.onboardingCompleted,
    },
    routines: mergeByKey(existing.routines, incoming.routines, (x) => x.id),
    routineLogs: mergeByKey(existing.routineLogs, incoming.routineLogs, (x) => x.id),
    dailySnapshots: mergeByKey(existing.dailySnapshots, incoming.dailySnapshots, (x) => x.dateKey),
    waterLogs: mergeByKey(existing.waterLogs, incoming.waterLogs, (x) => x.id),
    activities: mergeByKey(existing.activities, incoming.activities, (x) => x.id),
    meditations: mergeByKey(existing.meditations, incoming.meditations, (x) => x.id),
    sleepLogs: mergeByKey(existing.sleepLogs, incoming.sleepLogs, (x) => x.id),
    tasks: mergeByKey(existing.tasks, incoming.tasks, (x) => x.id),
    habits: mergeByKey(existing.habits, incoming.habits, (x) => x.id),
    habitLogs: mergeByKey(existing.habitLogs, incoming.habitLogs, (x) => x.id),
    reminders: mergeByKey(existing.reminders, incoming.reminders, (x) => x.id),
  };
}
