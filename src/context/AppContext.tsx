"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ActivityEntry,
  AppDataState,
  DateKey,
  Habit,
  MeditationSession,
  PersonalTask,
  ReminderItem,
  RoutineItem,
  RoutineLogStatus,
  SleepEntry,
  UserSettings,
  WaterEntry,
} from "@/types";
import * as db from "@/lib/db";
import { createDefaultSettings } from "@/lib/constants";
import {
  calculateSleepDuration,
  compareTimeHHMM,
  getCurrentTimeHHMM,
  getWeekday,
  toDateKey,
} from "@/lib/date";
import { mergeBackupData } from "@/lib/backup";
import {
  buildServerReminderPayloads,
  detectLocalTimezone,
  disableDevicePush,
  generateDeviceId,
  generateDeviceToken,
  isPushBackendConfigured,
  sendTestPushToDevice,
  subscribeDeviceToPush,
  syncRemindersToPushServer,
} from "@/lib/push";

export interface ActiveInAppReminder {
  id: string;
  title: string;
  time: string;
  source: "reminder" | "routine";
}

export interface ToastMessage {
  id: string;
  text: string;
  tone?: "default" | "success" | "error";
}

interface AppContextValue {
  state: AppDataState;
  todayKey: DateKey;
  isLoading: boolean;
  isOffline: boolean;
  resolvedTheme: "light" | "dark";
  activeReminder: ActiveInAppReminder | null;
  dismissActiveReminder: () => void;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage["tone"]) => void;

  // Settings
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;

  // Routines
  addRoutine: (input: Omit<RoutineItem, "id" | "order" | "createdAt" | "updatedAt">) => Promise<RoutineItem>;
  addRoutinesBatch: (
    inputs: Array<Omit<RoutineItem, "id" | "order" | "createdAt" | "updatedAt">>
  ) => Promise<void>;
  updateRoutine: (routine: RoutineItem) => Promise<void>;
  removeRoutine: (id: string) => Promise<void>;
  reorderRoutines: (orderedIds: string[]) => Promise<void>;
  setRoutineStatus: (
    routine: { id: string; title: string; category: RoutineItem["category"]; startTime: string; durationMinutes?: number },
    dateKey: DateKey,
    status: RoutineLogStatus | "pending"
  ) => Promise<void>;

  // Water
  addWater: (amountMl: number, dateKey?: DateKey, loggedAt?: string, note?: string) => Promise<void>;
  updateWater: (entry: WaterEntry) => Promise<void>;
  removeWater: (id: string) => Promise<void>;

  // Walking & Fitness
  addActivity: (input: Omit<ActivityEntry, "id" | "createdAt">) => Promise<void>;
  updateActivity: (entry: ActivityEntry) => Promise<void>;
  removeActivity: (id: string) => Promise<void>;

  // Meditation
  addMeditation: (input: Omit<MeditationSession, "id">) => Promise<void>;
  removeMeditation: (id: string) => Promise<void>;

  // Sleep
  addSleep: (input: {
    dateKey: DateKey;
    bedtime: string;
    wakeTime: string;
    notes?: string;
  }) => Promise<void>;
  updateSleep: (entry: SleepEntry) => Promise<void>;
  removeSleep: (id: string) => Promise<void>;

  // Tasks
  addTask: (input: Omit<PersonalTask, "id" | "completed" | "createdAt">) => Promise<void>;
  updateTask: (task: PersonalTask) => Promise<void>;
  toggleTask: (taskId: string) => Promise<void>;
  removeTask: (id: string) => Promise<void>;

  // Habits
  addHabit: (input: Omit<Habit, "id" | "createdAt" | "updatedAt">) => Promise<void>;
  addHabitsBatch: (inputs: Array<Omit<Habit, "id" | "createdAt" | "updatedAt">>) => Promise<void>;
  updateHabit: (habit: Habit) => Promise<void>;
  removeHabit: (id: string) => Promise<void>;
  toggleHabitForDate: (habit: Habit, dateKey: DateKey) => Promise<void>;

  // Reminders
  addReminder: (input: Omit<ReminderItem, "id" | "createdAt">) => Promise<void>;
  addRemindersBatch: (inputs: Array<Omit<ReminderItem, "id" | "createdAt">>) => Promise<void>;
  updateReminder: (reminder: ReminderItem) => Promise<void>;
  removeReminder: (id: string) => Promise<void>;

  // Reliable Web Push (Supabase)
  enablePushNotifications: () => Promise<{
    ok: boolean;
    permission: NotificationPermission | "unsupported";
    syncedCount?: number;
    timezone?: string;
    error?: string;
  }>;
  disablePushNotifications: () => Promise<{ ok: boolean; error?: string }>;
  sendTestPush: () => Promise<{
    delivered: boolean;
    expired?: boolean;
    httpStatus?: number;
    error?: string;
  }>;
  syncPushNow: () => Promise<{ ok: boolean; expired?: boolean; error?: string }>;

  // Backup & Data management
  importBackup: (incoming: AppDataState, mode: "merge" | "replace") => Promise<void>;
  clearAllData: () => Promise<void>;
}

const initialEmptyState: AppDataState = {
  settings: createDefaultSettings(),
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

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppDataState>(initialEmptyState);
  const [isLoading, setIsLoading] = useState(true);
  const [todayKey, setTodayKey] = useState<DateKey>(() => toDateKey());
  const [isOffline, setIsOffline] = useState(false);
  const [systemDark, setSystemDark] = useState(false);
  const [activeReminder, setActiveReminder] = useState<ActiveInAppReminder | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const triggeredMinuteKeysRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage["tone"] = "default") => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    const id = String(Date.now());
    setToast({ id, text, tone });
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3200);
  }, []);

  // Load persisted data from IndexedDB on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const loaded = await db.loadFullState();
        const currentToday = toDateKey();
        // Capture today's snapshot so future edits never rewrite today once it becomes history
        const snapshot = await db.syncTodaySnapshot(
          currentToday,
          loaded.routines,
          loaded.habits,
          loaded.settings.waterGoalMl
        );
        if (!active) return;
        const nextSnapshots = [
          ...loaded.dailySnapshots.filter((s) => s.dateKey !== currentToday),
          snapshot,
        ];
        setTodayKey(currentToday);
        setState({ ...loaded, dailySnapshots: nextSnapshots });
      } catch (err) {
        console.error("Failed to hydrate IndexedDB:", err);
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Keep todayKey fresh across midnight & track online/offline status
  useEffect(() => {
    const syncNetwork = () => setIsOffline(!navigator.onLine);
    syncNetwork();
    window.addEventListener("online", syncNetwork);
    window.addEventListener("offline", syncNetwork);

    const midnightTicker = setInterval(() => {
      const next = toDateKey();
      setTodayKey((prev) => (prev !== next ? next : prev));
    }, 30_000);

    return () => {
      window.removeEventListener("online", syncNetwork);
      window.removeEventListener("offline", syncNetwork);
      clearInterval(midnightTicker);
    };
  }, []);

  // Register Service Worker for offline shell caching
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Non-fatal in dev or unsupported contexts
    });
  }, []);

  // Theme resolution & DOM synchronization
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const updateMedia = () => setSystemDark(media.matches);
    updateMedia();
    media.addEventListener("change", updateMedia);
    return () => media.removeEventListener("change", updateMedia);
  }, []);

  const resolvedTheme: "light" | "dark" =
    state.settings.theme === "system"
      ? systemDark
        ? "dark"
        : "light"
      : state.settings.theme;

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", resolvedTheme === "dark" ? "#000000" : "#F5F5F7");
    }
  }, [resolvedTheme]);

  // Helper to refresh today's snapshot whenever today's routines, habits, or water goal change
  const refreshTodaySnapshot = useCallback(
    async (routines: RoutineItem[], habits: Habit[], waterGoalMl: number) => {
      const snap = await db.syncTodaySnapshot(todayKey, routines, habits, waterGoalMl);
      setState((prev) => ({
        ...prev,
        dailySnapshots: [
          ...prev.dailySnapshots.filter((s) => s.dateKey !== todayKey),
          snap,
        ],
      }));
    },
    [todayKey]
  );

  // Foreground / in-app reminder scheduler (respects iOS PWA limitations honestly)
  useEffect(() => {
    if (isLoading) return;
    const { inAppRemindersEnabled, notificationsEnabled } = state.settings;
    if (!inAppRemindersEnabled && !notificationsEnabled) return;

    const checkReminders = () => {
      const now = new Date();
      const nowDate = toDateKey(now);
      const nowTime = getCurrentTimeHHMM(now);
      const nowWeekday = getWeekday(nowDate);

      // 1. Check dedicated reminder items
      for (const rem of state.reminders) {
        if (!rem.enabled) continue;
        if (!rem.days.includes(nowWeekday)) continue;
        if (rem.time !== nowTime) continue;

        const key = `rem_${rem.id}_${nowDate}_${nowTime}`;
        if (triggeredMinuteKeysRef.current.has(key)) continue;
        triggeredMinuteKeysRef.current.add(key);

        if (inAppRemindersEnabled) {
          setActiveReminder({
            id: rem.id,
            title: rem.title,
            time: rem.time,
            source: "reminder",
          });
        }

        if (
          notificationsEnabled &&
          !state.settings.pushEnabled &&
          typeof Notification !== "undefined" &&
          Notification.permission === "granted"
        ) {
          try {
            new Notification("Cadence Reminder", {
              body: rem.title,
              icon: "/icons/icon-192.png",
              tag: key,
            });
          } catch {
            // Safari/iOS may block direct Notification constructor in some contexts
          }
        }
      }

      // 2. Check routine-level reminders
      for (const routine of state.routines) {
        if (!routine.isActive || !routine.reminderEnabled) continue;
        const targetTime = routine.reminderTime || routine.startTime;
        if (targetTime !== nowTime) continue;

        const scheduledToday =
          routine.repeatType === "daily" ||
          (routine.repeatType === "weekdays" && nowWeekday >= 1 && nowWeekday <= 5) ||
          (routine.repeatType === "weekends" && (nowWeekday === 0 || nowWeekday === 6)) ||
          (routine.repeatType === "custom" && routine.customDays.includes(nowWeekday));

        if (!scheduledToday) continue;

        const key = `rtn_${routine.id}_${nowDate}_${nowTime}`;
        if (triggeredMinuteKeysRef.current.has(key)) continue;
        triggeredMinuteKeysRef.current.add(key);

        if (inAppRemindersEnabled) {
          setActiveReminder({
            id: routine.id,
            title: routine.title,
            time: targetTime,
            source: "routine",
          });
        }
      }
    };

    checkReminders();
    const timer = setInterval(checkReminders, 15_000);
    return () => clearInterval(timer);
  }, [isLoading, state.reminders, state.routines, state.settings]);

  const dismissActiveReminder = useCallback(() => setActiveReminder(null), []);

  // --- Mutations ---

  const updateSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      const merged: UserSettings = {
        ...state.settings,
        ...patch,
        id: "profile",
        updatedAt: new Date().toISOString(),
      };
      const saved = await db.saveSettings(merged);
      setState((prev) => ({ ...prev, settings: saved }));
      if (patch.waterGoalMl !== undefined) {
        await refreshTodaySnapshot(state.routines, state.habits, saved.waterGoalMl);
      }
    },
    [state.settings, state.routines, state.habits, refreshTodaySnapshot]
  );

  const addRoutine = useCallback(
    async (input: Omit<RoutineItem, "id" | "order" | "createdAt" | "updatedAt">) => {
      const now = new Date().toISOString();
      const maxOrder = state.routines.reduce((m, r) => Math.max(m, r.order), -1);
      const created: RoutineItem = {
        ...input,
        id: db.createId("rtn"),
        order: maxOrder + 1,
        createdAt: now,
        updatedAt: now,
      };
      await db.putRoutine(created);
      const nextRoutines = [...state.routines, created].sort(
        (a, b) => a.order - b.order || compareTimeHHMM(a.startTime, b.startTime)
      );
      setState((prev) => ({ ...prev, routines: nextRoutines }));
      await refreshTodaySnapshot(nextRoutines, state.habits, state.settings.waterGoalMl);
      return created;
    },
    [state.routines, state.habits, state.settings.waterGoalMl, refreshTodaySnapshot]
  );

  const addRoutinesBatch = useCallback(
    async (inputs: Array<Omit<RoutineItem, "id" | "order" | "createdAt" | "updatedAt">>) => {
      const now = new Date().toISOString();
      let nextOrder = state.routines.reduce((m, r) => Math.max(m, r.order), -1) + 1;
      const createdList: RoutineItem[] = inputs.map((input) => ({
        ...input,
        id: db.createId("rtn"),
        order: nextOrder++,
        createdAt: now,
        updatedAt: now,
      }));
      await db.putRoutinesBatch(createdList);
      const nextRoutines = [...state.routines, ...createdList].sort(
        (a, b) => a.order - b.order || compareTimeHHMM(a.startTime, b.startTime)
      );
      setState((prev) => ({ ...prev, routines: nextRoutines }));
      await refreshTodaySnapshot(nextRoutines, state.habits, state.settings.waterGoalMl);
    },
    [state.routines, state.habits, state.settings.waterGoalMl, refreshTodaySnapshot]
  );

  const updateRoutine = useCallback(
    async (routine: RoutineItem) => {
      const updated: RoutineItem = { ...routine, updatedAt: new Date().toISOString() };
      await db.putRoutine(updated);
      const nextRoutines = state.routines
        .map((r) => (r.id === updated.id ? updated : r))
        .sort((a, b) => a.order - b.order || compareTimeHHMM(a.startTime, b.startTime));
      setState((prev) => ({ ...prev, routines: nextRoutines }));
      await refreshTodaySnapshot(nextRoutines, state.habits, state.settings.waterGoalMl);
    },
    [state.routines, state.habits, state.settings.waterGoalMl, refreshTodaySnapshot]
  );

  const removeRoutine = useCallback(
    async (id: string) => {
      await db.deleteRoutine(id);
      const nextRoutines = state.routines.filter((r) => r.id !== id);
      setState((prev) => ({ ...prev, routines: nextRoutines }));
      await refreshTodaySnapshot(nextRoutines, state.habits, state.settings.waterGoalMl);
    },
    [state.routines, state.habits, state.settings.waterGoalMl, refreshTodaySnapshot]
  );

  const reorderRoutines = useCallback(
    async (orderedIds: string[]) => {
      const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
      const nextRoutines = state.routines
        .map((r) => ({
          ...r,
          order: orderMap.has(r.id) ? orderMap.get(r.id)! : r.order + orderedIds.length,
          updatedAt: new Date().toISOString(),
        }))
        .sort((a, b) => a.order - b.order);
      await db.putRoutinesBatch(nextRoutines);
      setState((prev) => ({ ...prev, routines: nextRoutines }));
      await refreshTodaySnapshot(nextRoutines, state.habits, state.settings.waterGoalMl);
    },
    [state.routines, state.habits, state.settings.waterGoalMl, refreshTodaySnapshot]
  );

  const setRoutineStatus = useCallback(
    async (
      routine: {
        id: string;
        title: string;
        category: RoutineItem["category"];
        startTime: string;
        durationMinutes?: number;
      },
      dateKey: DateKey,
      status: RoutineLogStatus | "pending"
    ) => {
      const logId = `${dateKey}__${routine.id}`;
      if (status === "pending") {
        await db.deleteRoutineLog(logId);
        setState((prev) => ({
          ...prev,
          routineLogs: prev.routineLogs.filter((l) => l.id !== logId),
        }));
        return;
      }

      const log = {
        id: logId,
        dateKey,
        routineId: routine.id,
        snapshotTitle: routine.title,
        snapshotCategory: routine.category,
        snapshotStartTime: routine.startTime,
        snapshotDurationMinutes: routine.durationMinutes,
        status,
        completedAt: new Date().toISOString(),
      };
      await db.putRoutineLog(log);
      setState((prev) => ({
        ...prev,
        routineLogs: [...prev.routineLogs.filter((l) => l.id !== logId), log],
      }));
    },
    []
  );

  const addWater = useCallback(
    async (amountMl: number, dateKey: DateKey = todayKey, loggedAt?: string, note?: string) => {
      const entry: WaterEntry = {
        id: db.createId("wtr"),
        dateKey,
        amountMl: Math.round(amountMl),
        loggedAt: loggedAt || getCurrentTimeHHMM(),
        note: note?.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      await db.putWaterEntry(entry);
      setState((prev) => ({ ...prev, waterLogs: [...prev.waterLogs, entry] }));
    },
    [todayKey]
  );

  const updateWater = useCallback(async (entry: WaterEntry) => {
    await db.putWaterEntry(entry);
    setState((prev) => ({
      ...prev,
      waterLogs: prev.waterLogs.map((w) => (w.id === entry.id ? entry : w)),
    }));
  }, []);

  const removeWater = useCallback(async (id: string) => {
    await db.deleteWaterEntry(id);
    setState((prev) => ({
      ...prev,
      waterLogs: prev.waterLogs.filter((w) => w.id !== id),
    }));
  }, []);

  const addActivity = useCallback(async (input: Omit<ActivityEntry, "id" | "createdAt">) => {
    const entry: ActivityEntry = {
      ...input,
      id: db.createId("act"),
      createdAt: new Date().toISOString(),
    };
    await db.putActivity(entry);
    setState((prev) => ({ ...prev, activities: [...prev.activities, entry] }));
  }, []);

  const updateActivity = useCallback(async (entry: ActivityEntry) => {
    await db.putActivity(entry);
    setState((prev) => ({
      ...prev,
      activities: prev.activities.map((a) => (a.id === entry.id ? entry : a)),
    }));
  }, []);

  const removeActivity = useCallback(async (id: string) => {
    await db.deleteActivity(id);
    setState((prev) => ({
      ...prev,
      activities: prev.activities.filter((a) => a.id !== id),
    }));
  }, []);

  const addMeditation = useCallback(async (input: Omit<MeditationSession, "id">) => {
    const session: MeditationSession = {
      ...input,
      id: db.createId("med"),
    };
    await db.putMeditation(session);
    setState((prev) => ({ ...prev, meditations: [...prev.meditations, session] }));
  }, []);

  const removeMeditation = useCallback(async (id: string) => {
    await db.deleteMeditation(id);
    setState((prev) => ({
      ...prev,
      meditations: prev.meditations.filter((m) => m.id !== id),
    }));
  }, []);

  const addSleep = useCallback(
    async (input: { dateKey: DateKey; bedtime: string; wakeTime: string; notes?: string }) => {
      const { durationMinutes, crossedMidnight } = calculateSleepDuration(
        input.bedtime,
        input.wakeTime
      );
      const entry: SleepEntry = {
        id: db.createId("slp"),
        dateKey: input.dateKey,
        bedtime: input.bedtime,
        wakeTime: input.wakeTime,
        crossedMidnight,
        durationMinutes,
        notes: input.notes?.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      await db.putSleepEntry(entry);
      setState((prev) => ({ ...prev, sleepLogs: [...prev.sleepLogs, entry] }));
    },
    []
  );

  const updateSleep = useCallback(async (entry: SleepEntry) => {
    const { durationMinutes, crossedMidnight } = calculateSleepDuration(
      entry.bedtime,
      entry.wakeTime
    );
    const normalized: SleepEntry = {
      ...entry,
      durationMinutes,
      crossedMidnight,
    };
    await db.putSleepEntry(normalized);
    setState((prev) => ({
      ...prev,
      sleepLogs: prev.sleepLogs.map((s) => (s.id === normalized.id ? normalized : s)),
    }));
  }, []);

  const removeSleep = useCallback(async (id: string) => {
    await db.deleteSleepEntry(id);
    setState((prev) => ({
      ...prev,
      sleepLogs: prev.sleepLogs.filter((s) => s.id !== id),
    }));
  }, []);

  const addTask = useCallback(
    async (input: Omit<PersonalTask, "id" | "completed" | "createdAt">) => {
      const task: PersonalTask = {
        ...input,
        id: db.createId("tsk"),
        completed: false,
        createdAt: new Date().toISOString(),
      };
      await db.putTask(task);
      setState((prev) => ({ ...prev, tasks: [...prev.tasks, task] }));
    },
    []
  );

  const updateTask = useCallback(async (task: PersonalTask) => {
    await db.putTask(task);
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === task.id ? task : t)),
    }));
  }, []);

  const toggleTask = useCallback(
    async (taskId: string) => {
      const existing = state.tasks.find((t) => t.id === taskId);
      if (!existing) return;
      const updated: PersonalTask = {
        ...existing,
        completed: !existing.completed,
        completedAt: !existing.completed ? new Date().toISOString() : undefined,
      };
      await db.putTask(updated);
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? updated : t)),
      }));
    },
    [state.tasks]
  );

  const removeTask = useCallback(async (id: string) => {
    await db.deleteTask(id);
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
  }, []);

  const addHabit = useCallback(
    async (input: Omit<Habit, "id" | "createdAt" | "updatedAt">) => {
      const now = new Date().toISOString();
      const habit: Habit = {
        ...input,
        id: db.createId("hab"),
        createdAt: now,
        updatedAt: now,
      };
      await db.putHabit(habit);
      const nextHabits = [...state.habits, habit];
      setState((prev) => ({ ...prev, habits: nextHabits }));
      await refreshTodaySnapshot(state.routines, nextHabits, state.settings.waterGoalMl);
    },
    [state.habits, state.routines, state.settings.waterGoalMl, refreshTodaySnapshot]
  );

  const addHabitsBatch = useCallback(
    async (inputs: Array<Omit<Habit, "id" | "createdAt" | "updatedAt">>) => {
      const now = new Date().toISOString();
      const createdList: Habit[] = inputs.map((input) => ({
        ...input,
        id: db.createId("hab"),
        createdAt: now,
        updatedAt: now,
      }));
      await db.putHabitsBatch(createdList);
      const nextHabits = [...state.habits, ...createdList];
      setState((prev) => ({ ...prev, habits: nextHabits }));
      await refreshTodaySnapshot(state.routines, nextHabits, state.settings.waterGoalMl);
    },
    [state.habits, state.routines, state.settings.waterGoalMl, refreshTodaySnapshot]
  );

  const updateHabit = useCallback(
    async (habit: Habit) => {
      const updated: Habit = { ...habit, updatedAt: new Date().toISOString() };
      await db.putHabit(updated);
      const nextHabits = state.habits.map((h) => (h.id === updated.id ? updated : h));
      setState((prev) => ({ ...prev, habits: nextHabits }));
      await refreshTodaySnapshot(state.routines, nextHabits, state.settings.waterGoalMl);
    },
    [state.habits, state.routines, state.settings.waterGoalMl, refreshTodaySnapshot]
  );

  const removeHabit = useCallback(
    async (id: string) => {
      await db.deleteHabit(id);
      const nextHabits = state.habits.filter((h) => h.id !== id);
      setState((prev) => ({ ...prev, habits: nextHabits }));
      await refreshTodaySnapshot(state.routines, nextHabits, state.settings.waterGoalMl);
    },
    [state.habits, state.routines, state.settings.waterGoalMl, refreshTodaySnapshot]
  );

  const toggleHabitForDate = useCallback(
    async (habit: Habit, dateKey: DateKey) => {
      const logId = `${dateKey}__${habit.id}`;
      const existing = state.habitLogs.find((l) => l.id === logId);
      if (existing && existing.completed) {
        await db.deleteHabitLog(logId);
        setState((prev) => ({
          ...prev,
          habitLogs: prev.habitLogs.filter((l) => l.id !== logId),
        }));
      } else {
        const log = {
          id: logId,
          dateKey,
          habitId: habit.id,
          snapshotTitle: habit.title,
          completed: true,
          completedAt: new Date().toISOString(),
        };
        await db.putHabitLog(log);
        setState((prev) => ({
          ...prev,
          habitLogs: [...prev.habitLogs.filter((l) => l.id !== logId), log],
        }));
      }
    },
    [state.habitLogs]
  );

  const addReminder = useCallback(async (input: Omit<ReminderItem, "id" | "createdAt">) => {
    const item: ReminderItem = {
      ...input,
      id: db.createId("rem"),
      createdAt: new Date().toISOString(),
    };
    await db.putReminder(item);
    setState((prev) => ({ ...prev, reminders: [...prev.reminders, item] }));
  }, []);

  const addRemindersBatch = useCallback(
    async (inputs: Array<Omit<ReminderItem, "id" | "createdAt">>) => {
      const now = new Date().toISOString();
      const created: ReminderItem[] = inputs.map((input) => ({
        ...input,
        id: db.createId("rem"),
        createdAt: now,
      }));
      await Promise.all(created.map((item) => db.putReminder(item)));
      setState((prev) => ({ ...prev, reminders: [...prev.reminders, ...created] }));
    },
    []
  );

  const updateReminder = useCallback(async (reminder: ReminderItem) => {
    await db.putReminder(reminder);
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) => (r.id === reminder.id ? reminder : r)),
    }));
  }, []);

  const removeReminder = useCallback(async (id: string) => {
    await db.deleteReminder(id);
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.filter((r) => r.id !== id),
    }));
  }, []);

  const enablePushNotifications = useCallback(async () => {
    let deviceId = state.settings.pushDeviceId;
    let deviceToken = state.settings.pushDeviceToken;
    if (!deviceId || !deviceToken) {
      deviceId = deviceId || generateDeviceId();
      deviceToken = deviceToken || generateDeviceToken();
      await updateSettings({ pushDeviceId: deviceId, pushDeviceToken: deviceToken });
    }

    const payloads = buildServerReminderPayloads(state.reminders, state.routines);
    const result = await subscribeDeviceToPush({
      deviceId,
      deviceToken,
      reminders: payloads,
    });

    if (result.ok) {
      await updateSettings({
        pushDeviceId: deviceId,
        pushDeviceToken: deviceToken,
        pushEnabled: true,
        notificationsEnabled: true,
        pushTimezone: result.timezone || detectLocalTimezone(),
        pushLastSyncedAt: new Date().toISOString(),
      });
    } else if (result.permission === "denied") {
      await updateSettings({ pushEnabled: false, notificationsEnabled: false });
    }

    return result;
  }, [state.settings, state.reminders, state.routines, updateSettings]);

  const disablePushNotifications = useCallback(async () => {
    const res = await disableDevicePush({
      deviceId: state.settings.pushDeviceId || "",
      deviceToken: state.settings.pushDeviceToken || "",
    });
    await updateSettings({
      pushEnabled: false,
      notificationsEnabled: false,
    });
    return res;
  }, [state.settings.pushDeviceId, state.settings.pushDeviceToken, updateSettings]);

  const sendTestPush = useCallback(async () => {
    if (!state.settings.pushDeviceId || !state.settings.pushDeviceToken) {
      return { delivered: false, error: "Enable push notifications first." };
    }
    const res = await sendTestPushToDevice({
      deviceId: state.settings.pushDeviceId,
      deviceToken: state.settings.pushDeviceToken,
    });
    if (res.expired) {
      await updateSettings({ pushEnabled: false });
    }
    return res;
  }, [state.settings.pushDeviceId, state.settings.pushDeviceToken, updateSettings]);

  const syncPushNow = useCallback(async () => {
    if (
      !state.settings.pushEnabled ||
      !state.settings.pushDeviceId ||
      !state.settings.pushDeviceToken ||
      !isPushBackendConfigured()
    ) {
      return { ok: false, error: "Push sync is not active." };
    }
    const payloads = buildServerReminderPayloads(state.reminders, state.routines);
    const res = await syncRemindersToPushServer({
      deviceId: state.settings.pushDeviceId,
      deviceToken: state.settings.pushDeviceToken,
      reminders: payloads,
    });
    if (res.ok) {
      await updateSettings({
        pushTimezone: detectLocalTimezone(),
        pushLastSyncedAt: new Date().toISOString(),
      });
    } else if (res.expired) {
      await updateSettings({ pushEnabled: false });
    }
    return res;
  }, [
    state.settings.pushEnabled,
    state.settings.pushDeviceId,
    state.settings.pushDeviceToken,
    state.reminders,
    state.routines,
    updateSettings,
  ]);

  // Automatic debounced sync of reminders & timezone to Supabase whenever they change while push is enabled
  const lastSyncedSignatureRef = useRef<string>("");
  useEffect(() => {
    if (
      isLoading ||
      isOffline ||
      !state.settings.pushEnabled ||
      !state.settings.pushDeviceId ||
      !state.settings.pushDeviceToken ||
      !isPushBackendConfigured()
    ) {
      return;
    }

    const payloads = buildServerReminderPayloads(state.reminders, state.routines);
    const tz = detectLocalTimezone();
    const signature = JSON.stringify({ tz, payloads });
    if (signature === lastSyncedSignatureRef.current) return;

    const timer = setTimeout(async () => {
      const res = await syncRemindersToPushServer({
        deviceId: state.settings.pushDeviceId!,
        deviceToken: state.settings.pushDeviceToken!,
        reminders: payloads,
      });
      if (res.ok) {
        lastSyncedSignatureRef.current = signature;
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [
    isLoading,
    isOffline,
    state.settings.pushEnabled,
    state.settings.pushDeviceId,
    state.settings.pushDeviceToken,
    state.reminders,
    state.routines,
  ]);

  const importBackup = useCallback(
    async (incoming: AppDataState, mode: "merge" | "replace") => {
      const nextState = mode === "merge" ? mergeBackupData(state, incoming) : incoming;
      await db.replaceFullState(nextState);
      const snap = await db.syncTodaySnapshot(
        todayKey,
        nextState.routines,
        nextState.habits,
        nextState.settings.waterGoalMl
      );
      setState({
        ...nextState,
        dailySnapshots: [
          ...nextState.dailySnapshots.filter((s) => s.dateKey !== todayKey),
          snap,
        ],
      });
    },
    [state, todayKey]
  );

  const clearAllData = useCallback(async () => {
    if (state.settings.pushDeviceId && state.settings.pushDeviceToken) {
      await disableDevicePush({
        deviceId: state.settings.pushDeviceId,
        deviceToken: state.settings.pushDeviceToken,
      }).catch(() => undefined);
    }
    const fresh = await db.clearAllUserData();
    setState(fresh);
  }, [state.settings.pushDeviceId, state.settings.pushDeviceToken]);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      todayKey,
      isLoading,
      isOffline,
      resolvedTheme,
      activeReminder,
      dismissActiveReminder,
      toast,
      showToast,
      updateSettings,
      addRoutine,
      addRoutinesBatch,
      updateRoutine,
      removeRoutine,
      reorderRoutines,
      setRoutineStatus,
      addWater,
      updateWater,
      removeWater,
      addActivity,
      updateActivity,
      removeActivity,
      addMeditation,
      removeMeditation,
      addSleep,
      updateSleep,
      removeSleep,
      addTask,
      updateTask,
      toggleTask,
      removeTask,
      addHabit,
      addHabitsBatch,
      updateHabit,
      removeHabit,
      toggleHabitForDate,
      addReminder,
      addRemindersBatch,
      updateReminder,
      removeReminder,
      enablePushNotifications,
      disablePushNotifications,
      sendTestPush,
      syncPushNow,
      importBackup,
      clearAllData,
    }),
    [
      state,
      todayKey,
      isLoading,
      isOffline,
      resolvedTheme,
      activeReminder,
      dismissActiveReminder,
      toast,
      showToast,
      updateSettings,
      addRoutine,
      addRoutinesBatch,
      updateRoutine,
      removeRoutine,
      reorderRoutines,
      setRoutineStatus,
      addWater,
      updateWater,
      removeWater,
      addActivity,
      updateActivity,
      removeActivity,
      addMeditation,
      removeMeditation,
      addSleep,
      updateSleep,
      removeSleep,
      addTask,
      updateTask,
      toggleTask,
      removeTask,
      addHabit,
      addHabitsBatch,
      updateHabit,
      removeHabit,
      toggleHabitForDate,
      addReminder,
      addRemindersBatch,
      updateReminder,
      removeReminder,
      enablePushNotifications,
      disablePushNotifications,
      sendTestPush,
      syncPushNow,
      importBackup,
      clearAllData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}
