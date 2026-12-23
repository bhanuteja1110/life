import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type {
  ActivityEntry,
  AppDataState,
  DailySnapshot,
  DateKey,
  Habit,
  HabitLog,
  MeditationSession,
  PersonalTask,
  ReminderItem,
  RoutineItem,
  RoutineLog,
  SleepEntry,
  UserSettings,
  WaterEntry,
} from "@/types";
import { createDefaultSettings } from "./constants";
import { compareTimeHHMM, isHabitScheduledForDate, isRoutineScheduledForDate } from "./date";

export const DB_NAME = "cadence-life-tracker-db";
export const DB_VERSION = 1;

interface CadenceDBSchema extends DBSchema {
  settings: {
    key: "profile";
    value: UserSettings;
  };
  routines: {
    key: string;
    value: RoutineItem;
  };
  routineLogs: {
    key: string;
    value: RoutineLog;
    indexes: {
      "by-date": DateKey;
      "by-routine": string;
    };
  };
  dailySnapshots: {
    key: DateKey;
    value: DailySnapshot;
  };
  waterLogs: {
    key: string;
    value: WaterEntry;
    indexes: {
      "by-date": DateKey;
    };
  };
  activities: {
    key: string;
    value: ActivityEntry;
    indexes: {
      "by-date": DateKey;
    };
  };
  meditations: {
    key: string;
    value: MeditationSession;
    indexes: {
      "by-date": DateKey;
    };
  };
  sleepLogs: {
    key: string;
    value: SleepEntry;
    indexes: {
      "by-date": DateKey;
    };
  };
  tasks: {
    key: string;
    value: PersonalTask;
    indexes: {
      "by-date": DateKey;
    };
  };
  habits: {
    key: string;
    value: Habit;
  };
  habitLogs: {
    key: string;
    value: HabitLog;
    indexes: {
      "by-date": DateKey;
      "by-habit": string;
    };
  };
  reminders: {
    key: string;
    value: ReminderItem;
  };
}

let dbPromise: Promise<IDBPDatabase<CadenceDBSchema>> | null = null;

export function getDB(): Promise<IDBPDatabase<CadenceDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<CadenceDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("routines")) {
          db.createObjectStore("routines", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("routineLogs")) {
          const store = db.createObjectStore("routineLogs", { keyPath: "id" });
          store.createIndex("by-date", "dateKey");
          store.createIndex("by-routine", "routineId");
        }
        if (!db.objectStoreNames.contains("dailySnapshots")) {
          db.createObjectStore("dailySnapshots", { keyPath: "dateKey" });
        }
        if (!db.objectStoreNames.contains("waterLogs")) {
          const store = db.createObjectStore("waterLogs", { keyPath: "id" });
          store.createIndex("by-date", "dateKey");
        }
        if (!db.objectStoreNames.contains("activities")) {
          const store = db.createObjectStore("activities", { keyPath: "id" });
          store.createIndex("by-date", "dateKey");
        }
        if (!db.objectStoreNames.contains("meditations")) {
          const store = db.createObjectStore("meditations", { keyPath: "id" });
          store.createIndex("by-date", "dateKey");
        }
        if (!db.objectStoreNames.contains("sleepLogs")) {
          const store = db.createObjectStore("sleepLogs", { keyPath: "id" });
          store.createIndex("by-date", "dateKey");
        }
        if (!db.objectStoreNames.contains("tasks")) {
          const store = db.createObjectStore("tasks", { keyPath: "id" });
          store.createIndex("by-date", "dateKey");
        }
        if (!db.objectStoreNames.contains("habits")) {
          db.createObjectStore("habits", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("habitLogs")) {
          const store = db.createObjectStore("habitLogs", { keyPath: "id" });
          store.createIndex("by-date", "dateKey");
          store.createIndex("by-habit", "habitId");
        }
        if (!db.objectStoreNames.contains("reminders")) {
          db.createObjectStore("reminders", { keyPath: "id" });
        }
      },
    });
  }
  return dbPromise;
}

export async function closeDB(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise;
    db.close();
    dbPromise = null;
  }
}

export function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function loadFullState(): Promise<AppDataState> {
  const db = await getDB();
  const [
    savedSettings,
    routines,
    routineLogs,
    dailySnapshots,
    waterLogs,
    activities,
    meditations,
    sleepLogs,
    tasks,
    habits,
    habitLogs,
    reminders,
  ] = await Promise.all([
    db.get("settings", "profile"),
    db.getAll("routines"),
    db.getAll("routineLogs"),
    db.getAll("dailySnapshots"),
    db.getAll("waterLogs"),
    db.getAll("activities"),
    db.getAll("meditations"),
    db.getAll("sleepLogs"),
    db.getAll("tasks"),
    db.getAll("habits"),
    db.getAll("habitLogs"),
    db.getAll("reminders"),
  ]);

  let settings = savedSettings;
  if (!settings) {
    settings = createDefaultSettings();
    await db.put("settings", settings);
  }

  return {
    settings,
    routines: routines.sort((a, b) => a.order - b.order || compareTimeHHMM(a.startTime, b.startTime)),
    routineLogs,
    dailySnapshots,
    waterLogs,
    activities,
    meditations,
    sleepLogs,
    tasks,
    habits,
    habitLogs,
    reminders,
  };
}

export async function saveSettings(settings: UserSettings): Promise<UserSettings> {
  const db = await getDB();
  const updated: UserSettings = {
    ...settings,
    id: "profile",
    updatedAt: new Date().toISOString(),
  };
  await db.put("settings", updated);
  return updated;
}

export async function putRoutine(routine: RoutineItem): Promise<RoutineItem> {
  const db = await getDB();
  await db.put("routines", routine);
  return routine;
}

export async function putRoutinesBatch(routines: RoutineItem[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction("routines", "readwrite");
  await Promise.all(routines.map((r) => tx.store.put(r)));
  await tx.done;
}

export async function deleteRoutine(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("routines", id);
}

export async function putRoutineLog(log: RoutineLog): Promise<RoutineLog> {
  const db = await getDB();
  await db.put("routineLogs", log);
  return log;
}

export async function deleteRoutineLog(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("routineLogs", id);
}

/**
 * Syncs the DailySnapshot for today (and only today — past date snapshots are strictly immutable).
 */
export async function syncTodaySnapshot(
  todayKey: DateKey,
  routines: RoutineItem[],
  habits: Habit[],
  waterGoalMl: number
): Promise<DailySnapshot> {
  const db = await getDB();
  const plannedRoutines = routines
    .filter((r) => isRoutineScheduledForDate(r, todayKey))
    .sort((a, b) => compareTimeHHMM(a.startTime, b.startTime) || a.order - b.order)
    .map((r) => ({
      routineId: r.id,
      title: r.title,
      category: r.category,
      startTime: r.startTime,
      durationMinutes: r.durationMinutes,
      order: r.order,
    }));

  const plannedHabits = habits
    .filter((h) => isHabitScheduledForDate(h, todayKey))
    .map((h) => ({
      habitId: h.id,
      title: h.title,
      frequency: h.frequency,
    }));

  const snapshot: DailySnapshot = {
    dateKey: todayKey,
    plannedRoutines,
    plannedHabits,
    waterGoalMl,
    capturedAt: new Date().toISOString(),
  };

  await db.put("dailySnapshots", snapshot);
  return snapshot;
}

export async function putWaterEntry(entry: WaterEntry): Promise<WaterEntry> {
  const db = await getDB();
  await db.put("waterLogs", entry);
  return entry;
}

export async function deleteWaterEntry(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("waterLogs", id);
}

export async function putActivity(entry: ActivityEntry): Promise<ActivityEntry> {
  const db = await getDB();
  await db.put("activities", entry);
  return entry;
}

export async function deleteActivity(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("activities", id);
}

export async function putMeditation(session: MeditationSession): Promise<MeditationSession> {
  const db = await getDB();
  await db.put("meditations", session);
  return session;
}

export async function deleteMeditation(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("meditations", id);
}

export async function putSleepEntry(entry: SleepEntry): Promise<SleepEntry> {
  const db = await getDB();
  await db.put("sleepLogs", entry);
  return entry;
}

export async function deleteSleepEntry(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("sleepLogs", id);
}

export async function putTask(task: PersonalTask): Promise<PersonalTask> {
  const db = await getDB();
  await db.put("tasks", task);
  return task;
}

export async function deleteTask(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("tasks", id);
}

export async function putHabit(habit: Habit): Promise<Habit> {
  const db = await getDB();
  await db.put("habits", habit);
  return habit;
}

export async function putHabitsBatch(habits: Habit[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction("habits", "readwrite");
  await Promise.all(habits.map((h) => tx.store.put(h)));
  await tx.done;
}

export async function deleteHabit(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("habits", id);
}

export async function putHabitLog(log: HabitLog): Promise<HabitLog> {
  const db = await getDB();
  await db.put("habitLogs", log);
  return log;
}

export async function deleteHabitLog(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("habitLogs", id);
}

export async function putReminder(reminder: ReminderItem): Promise<ReminderItem> {
  const db = await getDB();
  await db.put("reminders", reminder);
  return reminder;
}

export async function deleteReminder(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("reminders", id);
}

export async function replaceFullState(state: AppDataState): Promise<void> {
  const db = await getDB();
  const storeNames = [
    "settings",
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

  const tx = db.transaction(storeNames, "readwrite");
  await Promise.all(storeNames.map((name) => tx.objectStore(name).clear()));

  await tx.objectStore("settings").put({ ...state.settings, id: "profile" });
  await Promise.all([
    ...state.routines.map((x) => tx.objectStore("routines").put(x)),
    ...state.routineLogs.map((x) => tx.objectStore("routineLogs").put(x)),
    ...state.dailySnapshots.map((x) => tx.objectStore("dailySnapshots").put(x)),
    ...state.waterLogs.map((x) => tx.objectStore("waterLogs").put(x)),
    ...state.activities.map((x) => tx.objectStore("activities").put(x)),
    ...state.meditations.map((x) => tx.objectStore("meditations").put(x)),
    ...state.sleepLogs.map((x) => tx.objectStore("sleepLogs").put(x)),
    ...state.tasks.map((x) => tx.objectStore("tasks").put(x)),
    ...state.habits.map((x) => tx.objectStore("habits").put(x)),
    ...state.habitLogs.map((x) => tx.objectStore("habitLogs").put(x)),
    ...state.reminders.map((x) => tx.objectStore("reminders").put(x)),
  ]);

  await tx.done;
}

export async function clearAllUserData(): Promise<AppDataState> {
  const freshSettings = {
    ...createDefaultSettings(),
    onboardingCompleted: true,
  };
  const freshState: AppDataState = {
    settings: freshSettings,
    routines: [],
    routineLogs: [],
    dailySnapshots: [],
    waterLogs: [],
    activities: [],
    meditations: [],
    sleepLogs: [],
    tasks: [],
    habits: [],
    habitLogs: [],
    reminders: [],
  };
  await replaceFullState(freshState);
  return freshState;
}
