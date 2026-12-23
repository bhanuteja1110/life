import "fake-indexeddb/auto";
import { describe, expect, it, beforeEach } from "vitest";
import {
  addDays,
  calculateSleepDuration,
  getWeekday,
  isRoutineScheduledForDate,
  isValidDateKey,
  toDateKey,
} from "../date";
import {
  computeDaySummary,
  computeHabitStats,
  computeMonthlyAnalytics,
  computeWeeklyAnalytics,
  resolveRoutinesForDate,
} from "../analytics";
import {
  createBackupPayload,
  mergeBackupData,
  validateBackupPayload,
} from "../backup";
import { createDefaultSettings } from "../constants";
import * as db from "../db";
import type { AppDataState, Habit, RoutineItem } from "@/types";

function makeBaseState(overrides?: Partial<AppDataState>): AppDataState {
  return {
    settings: { ...createDefaultSettings(), onboardingCompleted: true },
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
    ...overrides,
  };
}

describe("Date & Sleep Calculations", () => {
  it("formats local dates safely without UTC shift", () => {
    const dt = new Date(2026, 11, 23, 23, 55, 0); // Dec 23, 2026 23:55 local
    expect(toDateKey(dt)).toBe("2026-12-23");
    expect(isValidDateKey("2026-12-23")).toBe(true);
    expect(isValidDateKey("2026-02-30")).toBe(false);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("calculates sleep sessions crossing midnight accurately", () => {
    expect(calculateSleepDuration("22:30", "06:15")).toEqual({
      durationMinutes: 465, // 7h 45m
      crossedMidnight: true,
    });
    expect(calculateSleepDuration("23:45", "00:15")).toEqual({
      durationMinutes: 30,
      crossedMidnight: true,
    });
    expect(calculateSleepDuration("00:30", "07:30")).toEqual({
      durationMinutes: 420, // 7h
      crossedMidnight: false,
    });
    expect(calculateSleepDuration("14:00", "15:20")).toEqual({
      durationMinutes: 80,
      crossedMidnight: false,
    });
  });
});

describe("Routines, Weekday Schedules & Historical Immutability", () => {
  const weekdayRoutine: RoutineItem = {
    id: "rtn_work",
    title: "Deep study block",
    category: "study",
    startTime: "09:00",
    durationMinutes: 90,
    repeatType: "weekdays",
    customDays: [1, 2, 3, 4, 5],
    reminderEnabled: false,
    isActive: true,
    order: 0,
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  };

  const weekendRoutine: RoutineItem = {
    id: "rtn_weekend",
    title: "Long trail walk",
    category: "fitness",
    startTime: "08:00",
    durationMinutes: 60,
    repeatType: "weekends",
    customDays: [0, 6],
    reminderEnabled: false,
    isActive: true,
    order: 1,
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  };

  it("schedules weekday vs weekend routines correctly", () => {
    // 2026-12-23 is Wednesday (3); 2026-12-26 is Saturday (6)
    expect(getWeekday("2026-12-23")).toBe(3);
    expect(getWeekday("2026-12-26")).toBe(6);

    expect(isRoutineScheduledForDate(weekdayRoutine, "2026-12-23")).toBe(true);
    expect(isRoutineScheduledForDate(weekdayRoutine, "2026-12-26")).toBe(false);

    expect(isRoutineScheduledForDate(weekendRoutine, "2026-12-23")).toBe(false);
    expect(isRoutineScheduledForDate(weekendRoutine, "2026-12-26")).toBe(true);
  });

  it("excludes skipped tasks from remaining count and completion denominator", () => {
    const r2: RoutineItem = {
      ...weekdayRoutine,
      id: "rtn_water",
      title: "Drink water",
      startTime: "06:15",
      repeatType: "daily",
    };

    const state = makeBaseState({
      routines: [r2, weekdayRoutine],
      routineLogs: [
        {
          id: "2026-12-23__rtn_water",
          dateKey: "2026-12-23",
          routineId: "rtn_water",
          snapshotTitle: "Drink water",
          snapshotCategory: "hydration",
          snapshotStartTime: "06:15",
          status: "completed",
        },
        {
          id: "2026-12-23__rtn_work",
          dateKey: "2026-12-23",
          routineId: "rtn_work",
          snapshotTitle: "Deep study block",
          snapshotCategory: "study",
          snapshotStartTime: "09:00",
          status: "skipped",
        },
      ],
    });

    const summary = computeDaySummary("2026-12-23", "2026-12-23", state);
    expect(summary.completedRoutines).toBe(1);
    expect(summary.skippedRoutines).toBe(1);
    expect(summary.activePlannedRoutines).toBe(1);
    expect(summary.remainingRoutines).toBe(0);
    expect(summary.routineCompletionPercent).toBe(100);
  });

  it("never alters historical calendar records when current routines are edited or deleted", () => {
    const pastDate = "2026-12-20";
    const todayKey = "2026-12-23";

    const state = makeBaseState({
      // Routine was deleted today, and a brand new routine was created today
      routines: [
        {
          ...weekdayRoutine,
          id: "rtn_new_today",
          title: "Brand new routine",
          repeatType: "daily",
        },
      ],
      dailySnapshots: [
        {
          dateKey: pastDate,
          waterGoalMl: 2000,
          capturedAt: "2026-12-20T06:00:00Z",
          plannedHabits: [],
          plannedRoutines: [
            {
              routineId: "rtn_old_deleted",
              title: "Original Morning Walk",
              category: "fitness",
              startTime: "06:30",
              order: 0,
            },
            {
              routineId: "rtn_old_missed",
              title: "Original Evening Reading",
              category: "personal",
              startTime: "21:00",
              order: 1,
            },
          ],
        },
      ],
      routineLogs: [
        {
          id: `${pastDate}__rtn_old_deleted`,
          dateKey: pastDate,
          routineId: "rtn_old_deleted",
          snapshotTitle: "Original Morning Walk",
          snapshotCategory: "fitness",
          snapshotStartTime: "06:30",
          status: "completed",
        },
      ],
    });

    const historical = resolveRoutinesForDate(pastDate, todayKey, state);
    expect(historical).toHaveLength(2);
    expect(historical[0].title).toBe("Original Morning Walk");
    expect(historical[0].status).toBe("completed");
    expect(historical[1].title).toBe("Original Evening Reading");
    expect(historical[1].status).toBe("missed");
    // Must NOT contain the routine created later on Dec 23
    expect(historical.find((r) => r.routineId === "rtn_new_today")).toBeUndefined();
  });
});

describe("Habit Streak & Consistency Calculations", () => {
  const dailyHabit: Habit = {
    id: "hab_read",
    title: "Read 10 pages",
    category: "personal",
    frequency: "daily",
    selectedDays: [0, 1, 2, 3, 4, 5, 6],
    weeklyTarget: 7,
    isActive: true,
    createdAt: "2026-12-01T00:00:00Z",
    updatedAt: "2026-12-01T00:00:00Z",
  };

  it("calculates current and longest streaks without erasing historical progress on a missed day", () => {
    const todayKey = "2026-12-23";
    // 5-day streak from Dec 15..19, missed Dec 20, then 2-day streak Dec 22..23
    const completedDates = [
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
      "2026-12-18",
      "2026-12-19",
      "2026-12-22",
      "2026-12-23",
    ];

    const logs = completedDates.map((dk) => ({
      id: `${dk}__hab_read`,
      dateKey: dk,
      habitId: "hab_read",
      snapshotTitle: "Read 10 pages",
      completed: true,
      completedAt: `${dk}T20:00:00Z`,
    }));

    const stats = computeHabitStats(dailyHabit, logs, todayKey, 1);
    expect(stats.completedToday).toBe(true);
    expect(stats.currentStreak).toBe(2);
    expect(stats.longestStreak).toBe(5);
    expect(stats.totalCompletions).toBe(7);
  });

  it("does not break weekday habit streak across unscheduled weekend days", () => {
    const weekdayHabit: Habit = {
      ...dailyHabit,
      id: "hab_study",
      title: "Study 2 hours",
      frequency: "weekdays",
      selectedDays: [1, 2, 3, 4, 5],
      weeklyTarget: 5,
    };
    // Dec 18 = Fri, Dec 19-20 = Sat/Sun (unscheduled), Dec 21 = Mon, Dec 22 = Tue, Dec 23 = Wed
    const dates = ["2026-12-18", "2026-12-21", "2026-12-22", "2026-12-23"];
    const logs = dates.map((dk) => ({
      id: `${dk}__hab_study`,
      dateKey: dk,
      habitId: "hab_study",
      snapshotTitle: "Study 2 hours",
      completed: true,
      completedAt: `${dk}T18:00:00Z`,
    }));

    const stats = computeHabitStats(weekdayHabit, logs, "2026-12-23", 1);
    expect(stats.currentStreak).toBe(4);
    expect(stats.longestStreak).toBe(4);
  });

  it("calculates weekly target habit streaks accurately", () => {
    const weeklyHabit: Habit = {
      ...dailyHabit,
      id: "hab_ex",
      title: "Exercise",
      frequency: "weekly_target",
      weeklyTarget: 3,
    };
    // Week 1 (Dec 7-13): 3 completions; Week 2 (Dec 14-20): 3 completions; Week 3 (Dec 21-27): 2 so far
    const dates = [
      "2026-12-07",
      "2026-12-09",
      "2026-12-11",
      "2026-12-14",
      "2026-12-16",
      "2026-12-18",
      "2026-12-21",
      "2026-12-23",
    ];
    const logs = dates.map((dk) => ({
      id: `${dk}__hab_ex`,
      dateKey: dk,
      habitId: "hab_ex",
      snapshotTitle: "Exercise",
      completed: true,
      completedAt: `${dk}T08:00:00Z`,
    }));

    const stats = computeHabitStats(weeklyHabit, logs, "2026-12-23", 1);
    expect(stats.streakUnit).toBe("weeks");
    expect(stats.currentStreak).toBe(2);
    expect(stats.longestStreak).toBe(2);
    expect(stats.weeklyCompleted).toBe(2);
    expect(stats.weeklyTarget).toBe(3);
  });
});

describe("Weekly & Monthly Analytics", () => {
  it("generates factual weekly & monthly insights strictly from recorded data", () => {
    const todayKey = "2026-12-23";
    const state = makeBaseState({
      settings: { ...createDefaultSettings(), waterGoalMl: 2500 },
      waterLogs: [
        {
          id: "w1",
          dateKey: "2026-12-23",
          amountMl: 1500,
          loggedAt: "09:00",
          createdAt: "2026-12-23T09:00:00Z",
        },
        {
          id: "w2",
          dateKey: "2026-12-23",
          amountMl: 1000,
          loggedAt: "14:00",
          createdAt: "2026-12-23T14:00:00Z",
        },
      ],
      activities: [
        {
          id: "a1",
          dateKey: "2026-12-22",
          name: "Morning walk",
          kind: "walking",
          workoutType: "walk",
          durationMinutes: 40,
          distanceKm: 3.2,
          steps: 4200,
          createdAt: "2026-12-22T07:00:00Z",
        },
        {
          id: "a_prev",
          dateKey: "2026-12-14",
          name: "Prev week walk",
          kind: "walking",
          workoutType: "walk",
          durationMinutes: 20,
          createdAt: "2026-12-14T07:00:00Z",
        },
      ],
      meditations: [
        {
          id: "m1",
          dateKey: "2026-12-21",
          plannedMinutes: 10,
          actualSeconds: 600,
          durationMinutes: 10,
          completed: true,
          startedAt: "2026-12-21T07:00:00Z",
          endedAt: "2026-12-21T07:10:00Z",
        },
        {
          id: "m2",
          dateKey: "2026-12-23",
          plannedMinutes: 15,
          actualSeconds: 900,
          durationMinutes: 15,
          completed: true,
          startedAt: "2026-12-23T07:00:00Z",
          endedAt: "2026-12-23T07:15:00Z",
        },
      ],
      sleepLogs: [
        {
          id: "s1",
          dateKey: "2026-12-23",
          bedtime: "22:30",
          wakeTime: "06:30",
          crossedMidnight: true,
          durationMinutes: 480,
          createdAt: "2026-12-23T06:35:00Z",
        },
      ],
    });

    const day = computeDaySummary(todayKey, todayKey, state);
    expect(day.waterConsumedMl).toBe(2500);
    expect(day.waterRemainingMl).toBe(0);
    expect(day.waterPercent).toBe(100);

    const weekly = computeWeeklyAnalytics(todayKey, state);
    expect(weekly.totalWalkingMinutes).toBe(40);
    expect(weekly.prevWeekWalkingMinutes).toBe(20);
    expect(weekly.meditationDaysCount).toBe(2);
    expect(weekly.avgSleepMinutes).toBe(480);
    expect(weekly.insights.some((line) => line.includes("increased by 20 min"))).toBe(true);
    expect(weekly.insights.some((line) => line.includes("meditated on 2 days"))).toBe(true);

    const monthly = computeMonthlyAnalytics(2026, 11, todayKey, state);
    expect(monthly.totalWaterLitres).toBe(2.5);
    expect(monthly.totalActivityMinutes).toBe(60);
    expect(monthly.avgSleepMinutes).toBe(480);
  });
});

describe("IndexedDB Persistence & Backup Validation", () => {
  beforeEach(async () => {
    await db.closeDB();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase(db.DB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  });

  it("persists and reloads all stores cleanly from IndexedDB", async () => {
    const initial = await db.loadFullState();
    expect(initial.settings.id).toBe("profile");

    await db.saveSettings({ ...initial.settings, name: "Bhanu", waterGoalMl: 2600 });
    await db.putWaterEntry({
      id: "wtr_1",
      dateKey: "2026-12-23",
      amountMl: 500,
      loggedAt: "08:15",
      createdAt: "2026-12-23T08:15:00Z",
    });
    await db.putSleepEntry({
      id: "slp_1",
      dateKey: "2026-12-23",
      bedtime: "23:00",
      wakeTime: "06:45",
      crossedMidnight: true,
      durationMinutes: 465,
      createdAt: "2026-12-23T07:00:00Z",
    });

    // Simulate closing and reopening the app
    await db.closeDB();
    const reloaded = await db.loadFullState();

    expect(reloaded.settings.name).toBe("Bhanu");
    expect(reloaded.settings.waterGoalMl).toBe(2600);
    expect(reloaded.waterLogs).toHaveLength(1);
    expect(reloaded.waterLogs[0].amountMl).toBe(500);
    expect(reloaded.sleepLogs[0].durationMinutes).toBe(465);
  });

  it("validates backups strictly and merges without overwriting existing records", () => {
    const existing = makeBaseState({
      waterLogs: [
        {
          id: "wtr_keep",
          dateKey: "2026-12-23",
          amountMl: 300,
          loggedAt: "08:00",
          createdAt: "2026-12-23T08:00:00Z",
        },
      ],
    });

    const incoming = makeBaseState({
      waterLogs: [
        {
          id: "wtr_keep",
          dateKey: "2026-12-23",
          amountMl: 999, // Should NOT overwrite existing record during merge!
          loggedAt: "08:00",
          createdAt: "2026-12-23T08:00:00Z",
        },
        {
          id: "wtr_imported",
          dateKey: "2026-12-22",
          amountMl: 400,
          loggedAt: "10:00",
          createdAt: "2026-12-22T10:00:00Z",
        },
      ],
    });

    const payload = createBackupPayload(incoming);
    const validation = validateBackupPayload(payload);
    expect(validation.valid).toBe(true);

    const merged = mergeBackupData(existing, incoming);
    expect(merged.waterLogs).toHaveLength(2);
    expect(merged.waterLogs.find((w) => w.id === "wtr_keep")?.amountMl).toBe(300);
    expect(merged.waterLogs.find((w) => w.id === "wtr_imported")?.amountMl).toBe(400);

    // Reject malformed payloads
    const bad1 = validateBackupPayload({ app: "other-app", schemaVersion: 1, data: {} });
    expect(bad1.valid).toBe(false);

    const bad2 = validateBackupPayload({
      ...payload,
      data: {
        ...payload.data,
        waterLogs: [{ id: "bad", dateKey: "not-a-date", amountMl: -100 }],
      },
    });
    expect(bad2.valid).toBe(false);
  });
});
