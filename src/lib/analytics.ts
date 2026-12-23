import type {
  ActivityEntry,
  AppDataState,
  DateKey,
  Habit,
  HabitLog,
  MeditationSession,
  PersonalTask,
  PlannedRoutineSnapshot,
  RoutineItem,
  RoutineLog,
  SleepEntry,
  WaterEntry,
  Weekday,
} from "@/types";
import {
  addDays,
  compareTimeHHMM,
  formatDateShort,
  formatDurationMinutes,
  getMonthDates,
  getTrailingDates,
  getWeekDates,
  getWeekday,
  getWeekStart,
  isHabitScheduledForDate,
  isRoutineScheduledForDate,
} from "./date";
import { WEEKDAYS } from "./constants";

export interface ResolvedRoutineEntry {
  routineId: string;
  title: string;
  description?: string;
  category: PlannedRoutineSnapshot["category"];
  startTime: string;
  durationMinutes?: number;
  order: number;
  status: "completed" | "skipped" | "pending" | "missed";
  log?: RoutineLog;
  liveRoutine?: RoutineItem;
}

/**
 * Resolves the scheduled routines for any date while guaranteeing historical immutability.
 * For past dates (< todayKey), only the immutable DailySnapshot and/or historical RoutineLogs are used —
 * subsequent edits or deletions to current routines never rewrite past days.
 */
export function resolveRoutinesForDate(
  dateKey: DateKey,
  todayKey: DateKey,
  state: Pick<AppDataState, "routines" | "routineLogs" | "dailySnapshots">
): ResolvedRoutineEntry[] {
  const logsForDate = state.routineLogs.filter((l) => l.dateKey === dateKey);
  const logMap = new Map<string, RoutineLog>(logsForDate.map((l) => [l.routineId, l]));
  const liveMap = new Map<string, RoutineItem>(state.routines.map((r) => [r.id, r]));

  if (dateKey < todayKey) {
    const snapshot = state.dailySnapshots.find((s) => s.dateKey === dateKey);
    const itemsMap = new Map<string, ResolvedRoutineEntry>();

    if (snapshot) {
      for (const item of snapshot.plannedRoutines) {
        const log = logMap.get(item.routineId);
        itemsMap.set(item.routineId, {
          routineId: item.routineId,
          title: log?.snapshotTitle ?? item.title,
          category: log?.snapshotCategory ?? item.category,
          startTime: log?.snapshotStartTime ?? item.startTime,
          durationMinutes: log?.snapshotDurationMinutes ?? item.durationMinutes,
          order: item.order,
          status: log ? log.status : "missed",
          log,
          liveRoutine: liveMap.get(item.routineId),
        });
      }
    }

    // Include any logged entries not present in snapshot (e.g. imported logs)
    for (const log of logsForDate) {
      if (!itemsMap.has(log.routineId)) {
        itemsMap.set(log.routineId, {
          routineId: log.routineId,
          title: log.snapshotTitle,
          category: log.snapshotCategory,
          startTime: log.snapshotStartTime,
          durationMinutes: log.snapshotDurationMinutes,
          order: 999,
          status: log.status,
          log,
          liveRoutine: liveMap.get(log.routineId),
        });
      }
    }

    return Array.from(itemsMap.values()).sort(
      (a, b) => compareTimeHHMM(a.startTime, b.startTime) || a.order - b.order
    );
  }

  // Today or future date: reflect active scheduled routines + any already-logged routines for today
  const scheduledLive = state.routines
    .filter((r) => isRoutineScheduledForDate(r, dateKey))
    .sort((a, b) => compareTimeHHMM(a.startTime, b.startTime) || a.order - b.order);

  const itemsMap = new Map<string, ResolvedRoutineEntry>();
  for (const r of scheduledLive) {
    const log = logMap.get(r.id);
    itemsMap.set(r.id, {
      routineId: r.id,
      title: r.title,
      description: r.description,
      category: r.category,
      startTime: r.startTime,
      durationMinutes: r.durationMinutes,
      order: r.order,
      status: log ? log.status : "pending",
      log,
      liveRoutine: r,
    });
  }

  for (const log of logsForDate) {
    if (!itemsMap.has(log.routineId)) {
      itemsMap.set(log.routineId, {
        routineId: log.routineId,
        title: log.snapshotTitle,
        category: log.snapshotCategory,
        startTime: log.snapshotStartTime,
        durationMinutes: log.snapshotDurationMinutes,
        order: 999,
        status: log.status,
        log,
        liveRoutine: liveMap.get(log.routineId),
      });
    }
  }

  return Array.from(itemsMap.values()).sort(
    (a, b) => compareTimeHHMM(a.startTime, b.startTime) || a.order - b.order
  );
}

export interface DaySummary {
  dateKey: DateKey;
  routines: ResolvedRoutineEntry[];
  completedRoutines: number;
  skippedRoutines: number;
  remainingRoutines: number;
  activePlannedRoutines: number; // excludes skipped from denominator
  routineCompletionPercent: number;

  tasks: PersonalTask[];
  completedTasks: number;
  pendingTasks: number;

  // Combined daily progress (routines + today's tasks)
  totalPlannedItems: number;
  completedItems: number;
  remainingItems: number;
  overallCompletionPercent: number;

  waterEntries: WaterEntry[];
  waterConsumedMl: number;
  waterGoalMl: number;
  waterRemainingMl: number;
  waterPercent: number;

  activities: ActivityEntry[];
  totalActivityMinutes: number;
  walkingMinutes: number;
  exerciseMinutes: number;
  totalSteps: number;
  totalDistanceKm: number;

  meditations: MeditationSession[];
  meditationMinutes: number;

  sleepEntries: SleepEntry[];
  sleepDurationMinutes: number;

  habitLogsCompleted: HabitLog[];
  hasAnyActivity: boolean;
}

export function computeDaySummary(
  dateKey: DateKey,
  todayKey: DateKey,
  state: AppDataState
): DaySummary {
  const routines = resolveRoutinesForDate(dateKey, todayKey, state);
  const completedRoutines = routines.filter((r) => r.status === "completed").length;
  const skippedRoutines = routines.filter((r) => r.status === "skipped").length;
  const activePlannedRoutines = routines.length - skippedRoutines;
  const remainingRoutines = Math.max(0, activePlannedRoutines - completedRoutines);
  const routineCompletionPercent =
    activePlannedRoutines > 0
      ? Math.round((completedRoutines / activePlannedRoutines) * 100)
      : 0;

  const tasks = state.tasks
    .filter((t) => t.dateKey === dateKey)
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (a.time && b.time) return compareTimeHHMM(a.time, b.time);
      if (a.time) return -1;
      if (b.time) return 1;
      return a.createdAt.localeCompare(b.createdAt);
    });
  const completedTasks = tasks.filter((t) => t.completed).length;
  const pendingTasks = tasks.length - completedTasks;

  const totalPlannedItems = activePlannedRoutines + tasks.length;
  const completedItems = completedRoutines + completedTasks;
  const remainingItems = Math.max(0, totalPlannedItems - completedItems);
  const overallCompletionPercent =
    totalPlannedItems > 0 ? Math.round((completedItems / totalPlannedItems) * 100) : 0;

  const snapshot = state.dailySnapshots.find((s) => s.dateKey === dateKey);
  const waterGoalMl =
    dateKey < todayKey && snapshot ? snapshot.waterGoalMl : state.settings.waterGoalMl;

  const waterEntries = state.waterLogs
    .filter((w) => w.dateKey === dateKey)
    .sort((a, b) => b.loggedAt.localeCompare(a.loggedAt) || b.createdAt.localeCompare(a.createdAt));
  const waterConsumedMl = waterEntries.reduce((sum, w) => sum + w.amountMl, 0);
  const waterRemainingMl = Math.max(0, waterGoalMl - waterConsumedMl);
  const waterPercent =
    waterGoalMl > 0 ? Math.min(100, Math.round((waterConsumedMl / waterGoalMl) * 100)) : 0;

  const activities = state.activities
    .filter((a) => a.dateKey === dateKey)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const totalActivityMinutes = activities.reduce((sum, a) => sum + a.durationMinutes, 0);
  const walkingMinutes = activities
    .filter((a) => a.kind === "walking")
    .reduce((sum, a) => sum + a.durationMinutes, 0);
  const exerciseMinutes = activities
    .filter((a) => a.kind === "exercise")
    .reduce((sum, a) => sum + a.durationMinutes, 0);
  const totalSteps = activities.reduce((sum, a) => sum + (a.steps ?? 0), 0);
  const totalDistanceKm = Number(
    activities.reduce((sum, a) => sum + (a.distanceKm ?? 0), 0).toFixed(2)
  );

  const meditations = state.meditations
    .filter((m) => m.dateKey === dateKey)
    .sort((a, b) => b.endedAt.localeCompare(a.endedAt));
  const meditationMinutes = meditations.reduce((sum, m) => sum + m.durationMinutes, 0);

  const sleepEntries = state.sleepLogs
    .filter((s) => s.dateKey === dateKey)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const sleepDurationMinutes = sleepEntries.reduce((sum, s) => sum + s.durationMinutes, 0);

  const habitLogsCompleted = state.habitLogs.filter(
    (h) => h.dateKey === dateKey && h.completed
  );

  const hasAnyActivity =
    completedItems > 0 ||
    skippedRoutines > 0 ||
    waterConsumedMl > 0 ||
    totalActivityMinutes > 0 ||
    meditationMinutes > 0 ||
    sleepDurationMinutes > 0 ||
    habitLogsCompleted.length > 0;

  return {
    dateKey,
    routines,
    completedRoutines,
    skippedRoutines,
    remainingRoutines,
    activePlannedRoutines,
    routineCompletionPercent,
    tasks,
    completedTasks,
    pendingTasks,
    totalPlannedItems,
    completedItems,
    remainingItems,
    overallCompletionPercent,
    waterEntries,
    waterConsumedMl,
    waterGoalMl,
    waterRemainingMl,
    waterPercent,
    activities,
    totalActivityMinutes,
    walkingMinutes,
    exerciseMinutes,
    totalSteps,
    totalDistanceKm,
    meditations,
    meditationMinutes,
    sleepEntries,
    sleepDurationMinutes,
    habitLogsCompleted,
    hasAnyActivity,
  };
}

export interface HabitStats {
  habitId: string;
  completedToday: boolean;
  currentStreak: number;
  longestStreak: number;
  streakUnit: "days" | "weeks";
  weeklyCompleted: number;
  weeklyTarget: number;
  weeklyRate: number;
  monthlyCompleted: number;
  monthlyTarget: number;
  monthlyRate: number;
  totalCompletions: number;
  recent7Days: Array<{ dateKey: DateKey; completed: boolean; scheduled: boolean }>;
  recent30Days: Array<{ dateKey: DateKey; completed: boolean; scheduled: boolean }>;
}

/**
 * Calculates accurate, non-punitive habit streaks and completion metrics.
 * Missing one day resets currentStreak but never erases longestStreak or historical logs.
 */
export function computeHabitStats(
  habit: Habit,
  allHabitLogs: HabitLog[],
  todayKey: DateKey,
  weekStartsOn: 0 | 1 = 1
): HabitStats {
  const completedSet = new Set(
    allHabitLogs
      .filter((l) => l.habitId === habit.id && l.completed)
      .map((l) => l.dateKey)
  );
  const completedToday = completedSet.has(todayKey);
  const totalCompletions = completedSet.size;

  const recent7Days = getTrailingDates(todayKey, 7).map((dateKey) => ({
    dateKey,
    completed: completedSet.has(dateKey),
    scheduled: isHabitScheduledForDate(habit, dateKey),
  }));

  const recent30Days = getTrailingDates(todayKey, 30).map((dateKey) => ({
    dateKey,
    completed: completedSet.has(dateKey),
    scheduled: isHabitScheduledForDate(habit, dateKey),
  }));

  // Current week consistency
  const currentWeekDates = getWeekDates(todayKey, weekStartsOn);
  const weeklyCompleted = currentWeekDates.filter((d) => completedSet.has(d)).length;
  const weeklyTarget =
    habit.frequency === "daily"
      ? 7
      : habit.frequency === "weekly_target"
        ? Math.max(1, Math.min(7, habit.weeklyTarget))
        : Math.max(1, habit.selectedDays.length);
  const weeklyRate = Math.min(100, Math.round((weeklyCompleted / weeklyTarget) * 100));

  // Trailing 30-day consistency
  const monthlyCompleted = recent30Days.filter((d) => d.completed).length;
  let monthlyTarget = 30;
  if (habit.frequency === "weekdays") {
    monthlyTarget = Math.max(1, recent30Days.filter((d) => d.scheduled).length);
  } else if (habit.frequency === "weekly_target") {
    monthlyTarget = Math.max(1, Math.round((weeklyTarget / 7) * 30));
  }
  const monthlyRate = Math.min(100, Math.round((monthlyCompleted / monthlyTarget) * 100));

  // Streak computation
  if (habit.frequency === "weekly_target") {
    // Count consecutive completed weeks
    const sortedDates = Array.from(completedSet).sort();
    const weekCounts = new Map<DateKey, number>();
    for (const dk of sortedDates) {
      const ws = getWeekStart(dk, weekStartsOn);
      weekCounts.set(ws, (weekCounts.get(ws) ?? 0) + 1);
    }

    const currentWeekStart = getWeekStart(todayKey, weekStartsOn);
    let currentStreak = 0;
    let cursorWeek = currentWeekStart;

    if ((weekCounts.get(currentWeekStart) ?? 0) >= weeklyTarget) {
      while ((weekCounts.get(cursorWeek) ?? 0) >= weeklyTarget) {
        currentStreak++;
        cursorWeek = addDays(cursorWeek, -7);
      }
    } else {
      // Current week still in progress — check consecutive prior weeks
      cursorWeek = addDays(currentWeekStart, -7);
      while ((weekCounts.get(cursorWeek) ?? 0) >= weeklyTarget) {
        currentStreak++;
        cursorWeek = addDays(cursorWeek, -7);
      }
    }

    // Longest weekly streak across all logged history
    let longestStreak = currentStreak;
    if (sortedDates.length > 0) {
      const earliestWeek = getWeekStart(sortedDates[0], weekStartsOn);
      let scan = earliestWeek;
      let run = 0;
      while (scan <= currentWeekStart) {
        if ((weekCounts.get(scan) ?? 0) >= weeklyTarget) {
          run++;
          if (run > longestStreak) longestStreak = run;
        } else {
          run = 0;
        }
        scan = addDays(scan, 7);
      }
    }

    return {
      habitId: habit.id,
      completedToday,
      currentStreak,
      longestStreak,
      streakUnit: "weeks",
      weeklyCompleted,
      weeklyTarget,
      weeklyRate,
      monthlyCompleted,
      monthlyTarget,
      monthlyRate,
      totalCompletions,
      recent7Days,
      recent30Days,
    };
  }

  // Daily or selected-weekdays habit streak
  const isScheduled = (dk: DateKey) =>
    habit.frequency === "daily" ? true : habit.selectedDays.includes(getWeekday(dk));

  // Current streak: walk backwards from today (if today is scheduled & not yet completed, start from previous scheduled day)
  let currentStreak = 0;
  let cursor = todayKey;

  if (isScheduled(todayKey) && !completedSet.has(todayKey)) {
    cursor = addDays(todayKey, -1);
  }

  const maxLookback = 730; // 2 years guard
  for (let i = 0; i < maxLookback; i++) {
    if (!isScheduled(cursor)) {
      cursor = addDays(cursor, -1);
      continue;
    }
    if (completedSet.has(cursor)) {
      currentStreak++;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }

  // Longest streak across all history
  let longestStreak = currentStreak;
  const sortedDates = Array.from(completedSet).sort();
  if (sortedDates.length > 0) {
    const startKey = sortedDates[0];
    const endKey = sortedDates[sortedDates.length - 1] > todayKey ? sortedDates[sortedDates.length - 1] : todayKey;
    let scan = startKey;
    let run = 0;
    let guard = 0;
    while (scan <= endKey && guard < 3650) {
      if (isScheduled(scan)) {
        if (completedSet.has(scan)) {
          run++;
          if (run > longestStreak) longestStreak = run;
        } else {
          run = 0;
        }
      }
      scan = addDays(scan, 1);
      guard++;
    }
  }

  return {
    habitId: habit.id,
    completedToday,
    currentStreak,
    longestStreak,
    streakUnit: "days",
    weeklyCompleted,
    weeklyTarget,
    weeklyRate,
    monthlyCompleted,
    monthlyTarget,
    monthlyRate,
    totalCompletions,
    recent7Days,
    recent30Days,
  };
}

export interface WeeklyChartDay {
  dateKey: DateKey;
  label: string;
  waterMl: number;
  activityMinutes: number;
  walkingMinutes: number;
  meditationMinutes: number;
  sleepHours: number;
  routinePercent: number;
  habitsCompleted: number;
}

export interface WeeklyAnalytics {
  days: WeeklyChartDay[];
  habitCompletionRate: number | null;
  habitCompletionsCount: number;
  habitPlannedCount: number;
  totalWaterMl: number;
  avgWaterMl: number;
  totalWalkingMinutes: number;
  totalActivityMinutes: number;
  prevWeekWalkingMinutes: number;
  prevWeekActivityMinutes: number;
  meditationDaysCount: number;
  totalMeditationMinutes: number;
  avgSleepMinutes: number | null;
  sleepRecordedDays: number;
  insights: string[];
}

export function computeWeeklyAnalytics(
  todayKey: DateKey,
  state: AppDataState
): WeeklyAnalytics {
  const weekDates = getTrailingDates(todayKey, 7);
  const prevWeekDates = getTrailingDates(addDays(todayKey, -7), 7);

  const days: WeeklyChartDay[] = weekDates.map((dk) => {
    const summary = computeDaySummary(dk, todayKey, state);
    const wd = getWeekday(dk);
    return {
      dateKey: dk,
      label: WEEKDAYS[wd].short,
      waterMl: summary.waterConsumedMl,
      activityMinutes: summary.totalActivityMinutes,
      walkingMinutes: summary.walkingMinutes,
      meditationMinutes: summary.meditationMinutes,
      sleepHours: Number((summary.sleepDurationMinutes / 60).toFixed(2)),
      routinePercent: summary.routineCompletionPercent,
      habitsCompleted: summary.habitLogsCompleted.length,
    };
  });

  // Habit completion rate over these 7 days across active habits
  const activeHabits = state.habits.filter((h) => h.isActive);
  let habitPlannedCount = 0;
  let habitCompletionsCount = 0;

  for (const habit of activeHabits) {
    const doneInWeek = weekDates.filter((dk) =>
      state.habitLogs.some((l) => l.habitId === habit.id && l.dateKey === dk && l.completed)
    ).length;

    const planned =
      habit.frequency === "daily"
        ? 7
        : habit.frequency === "weekly_target"
          ? habit.weeklyTarget
          : weekDates.filter((dk) => habit.selectedDays.includes(getWeekday(dk))).length;

    habitPlannedCount += planned;
    habitCompletionsCount += Math.min(doneInWeek, planned);
  }

  const habitCompletionRate =
    habitPlannedCount > 0 ? Math.round((habitCompletionsCount / habitPlannedCount) * 100) : null;

  const totalWaterMl = days.reduce((s, d) => s + d.waterMl, 0);
  const waterDaysLogged = days.filter((d) => d.waterMl > 0).length;
  const avgWaterMl = waterDaysLogged > 0 ? Math.round(totalWaterMl / waterDaysLogged) : 0;

  const totalWalkingMinutes = days.reduce((s, d) => s + d.walkingMinutes, 0);
  const totalActivityMinutes = days.reduce((s, d) => s + d.activityMinutes, 0);

  const prevWeekWalkingMinutes = state.activities
    .filter((a) => prevWeekDates.includes(a.dateKey) && a.kind === "walking")
    .reduce((s, a) => s + a.durationMinutes, 0);
  const prevWeekActivityMinutes = state.activities
    .filter((a) => prevWeekDates.includes(a.dateKey))
    .reduce((s, a) => s + a.durationMinutes, 0);

  const meditationDaysCount = days.filter((d) => d.meditationMinutes > 0).length;
  const totalMeditationMinutes = days.reduce((s, d) => s + d.meditationMinutes, 0);

  const sleepDays = state.sleepLogs.filter((s) => weekDates.includes(s.dateKey));
  const uniqueSleepDates = new Map<DateKey, number>();
  for (const entry of sleepDays) {
    uniqueSleepDates.set(
      entry.dateKey,
      (uniqueSleepDates.get(entry.dateKey) ?? 0) + entry.durationMinutes
    );
  }
  const sleepRecordedDays = uniqueSleepDates.size;
  const avgSleepMinutes =
    sleepRecordedDays > 0
      ? Math.round(
          Array.from(uniqueSleepDates.values()).reduce((s, v) => s + v, 0) / sleepRecordedDays
        )
      : null;

  // Strictly factual insights based solely on actual recorded data
  const insights: string[] = [];

  if (habitCompletionRate !== null && habitCompletionsCount > 0) {
    insights.push(
      `You completed ${habitCompletionRate}% of your planned habits over the past 7 days.`
    );
  }

  if (meditationDaysCount > 0) {
    const dayWord = meditationDaysCount === 1 ? "day" : "days";
    insights.push(
      `You meditated on ${meditationDaysCount} ${dayWord} this week (${totalMeditationMinutes} min total).`
    );
  }

  if (totalWalkingMinutes > 0 && prevWeekWalkingMinutes > 0) {
    const diff = totalWalkingMinutes - prevWeekWalkingMinutes;
    if (diff > 0) {
      insights.push(
        `Your walking time increased by ${diff} min compared with the previous week.`
      );
    } else if (diff < 0) {
      insights.push(
        `Your walking time was ${Math.abs(diff)} min lower than the previous week.`
      );
    } else {
      insights.push(
        `Your walking time matched the previous week at ${totalWalkingMinutes} min.`
      );
    }
  } else if (totalActivityMinutes > 0) {
    insights.push(
      `You logged ${formatDurationMinutes(totalActivityMinutes)} of movement over the past 7 days.`
    );
  }

  if (waterDaysLogged > 0) {
    const metWaterDays = days.filter((d) => d.waterMl >= state.settings.waterGoalMl).length;
    insights.push(
      `You met your water target on ${metWaterDays} of ${waterDaysLogged} logged ${waterDaysLogged === 1 ? "day" : "days"} (avg ${avgWaterMl.toLocaleString()} ml).`
    );
  }

  if (avgSleepMinutes !== null) {
    insights.push(
      `Your recorded sleep averaged ${formatDurationMinutes(avgSleepMinutes)} across ${sleepRecordedDays} ${sleepRecordedDays === 1 ? "night" : "nights"}.`
    );
  }

  return {
    days,
    habitCompletionRate,
    habitCompletionsCount,
    habitPlannedCount,
    totalWaterMl,
    avgWaterMl,
    totalWalkingMinutes,
    totalActivityMinutes,
    prevWeekWalkingMinutes,
    prevWeekActivityMinutes,
    meditationDaysCount,
    totalMeditationMinutes,
    avgSleepMinutes,
    sleepRecordedDays,
    insights,
  };
}

export interface MonthlyAnalytics {
  year: number;
  monthIndex: number;
  overallRoutineCompletion: number | null;
  previousMonthRoutineCompletion: number | null;
  routineDeltaPercent: number | null;
  bestPerformingHabits: Array<{ habitId: string; title: string; completions: number; rate: number }>;
  mostConsistentWeekdays: Array<{ weekday: Weekday; label: string; avgPercent: number; loggedDays: number }>;
  totalWaterLitres: number;
  totalActivityMinutes: number;
  totalMeditationMinutes: number;
  avgSleepMinutes: number | null;
  activeDaysCount: number;
  insights: string[];
}

export function computeMonthlyAnalytics(
  year: number,
  monthIndex: number,
  todayKey: DateKey,
  state: AppDataState
): MonthlyAnalytics {
  const monthDates = getMonthDates(year, monthIndex).filter((dk) => dk <= todayKey);
  const prevDate = new Date(year, monthIndex - 1, 15, 12, 0, 0);
  const prevMonthDates = getMonthDates(prevDate.getFullYear(), prevDate.getMonth()).filter(
    (dk) => dk <= todayKey
  );

  const calcRoutineCompletion = (dates: DateKey[]): number | null => {
    let completed = 0;
    let planned = 0;
    for (const dk of dates) {
      const s = computeDaySummary(dk, todayKey, state);
      completed += s.completedRoutines;
      planned += s.activePlannedRoutines;
    }
    return planned > 0 ? Math.round((completed / planned) * 100) : null;
  };

  const overallRoutineCompletion = calcRoutineCompletion(monthDates);
  const previousMonthRoutineCompletion = calcRoutineCompletion(prevMonthDates);
  const routineDeltaPercent =
    overallRoutineCompletion !== null && previousMonthRoutineCompletion !== null
      ? overallRoutineCompletion - previousMonthRoutineCompletion
      : null;

  // Best performing habits
  const bestPerformingHabits = state.habits
    .map((habit) => {
      const completions = monthDates.filter((dk) =>
        state.habitLogs.some((l) => l.habitId === habit.id && l.dateKey === dk && l.completed)
      ).length;
      const targetDays =
        habit.frequency === "daily"
          ? Math.max(1, monthDates.length)
          : habit.frequency === "weekdays"
            ? Math.max(
                1,
                monthDates.filter((dk) => habit.selectedDays.includes(getWeekday(dk))).length
              )
            : Math.max(1, Math.round((habit.weeklyTarget / 7) * Math.max(1, monthDates.length)));
      const rate = Math.min(100, Math.round((completions / targetDays) * 100));
      return { habitId: habit.id, title: habit.title, completions, rate };
    })
    .filter((h) => h.completions > 0)
    .sort((a, b) => b.rate - a.rate || b.completions - a.completions)
    .slice(0, 5);

  // Most consistent days of week
  const weekdayTotals = new Map<Weekday, { sum: number; count: number }>();
  let totalWaterMl = 0;
  let totalActivityMinutes = 0;
  let totalMeditationMinutes = 0;
  let sleepSum = 0;
  let sleepCount = 0;
  let activeDaysCount = 0;

  for (const dk of monthDates) {
    const summary = computeDaySummary(dk, todayKey, state);
    if (summary.hasAnyActivity) activeDaysCount++;
    totalWaterMl += summary.waterConsumedMl;
    totalActivityMinutes += summary.totalActivityMinutes;
    totalMeditationMinutes += summary.meditationMinutes;
    if (summary.sleepDurationMinutes > 0) {
      sleepSum += summary.sleepDurationMinutes;
      sleepCount++;
    }
    if (summary.totalPlannedItems > 0) {
      const wd = getWeekday(dk);
      const cur = weekdayTotals.get(wd) ?? { sum: 0, count: 0 };
      cur.sum += summary.overallCompletionPercent;
      cur.count += 1;
      weekdayTotals.set(wd, cur);
    }
  }

  const mostConsistentWeekdays = Array.from(weekdayTotals.entries())
    .map(([weekday, { sum, count }]) => ({
      weekday,
      label: WEEKDAYS[weekday].full,
      avgPercent: Math.round(sum / count),
      loggedDays: count,
    }))
    .sort((a, b) => b.avgPercent - a.avgPercent);

  const avgSleepMinutes = sleepCount > 0 ? Math.round(sleepSum / sleepCount) : null;

  const insights: string[] = [];
  if (overallRoutineCompletion !== null) {
    insights.push(
      `Your overall routine completion this month is ${overallRoutineCompletion}% across ${monthDates.length} ${monthDates.length === 1 ? "day" : "days"}.`
    );
  }
  if (routineDeltaPercent !== null) {
    if (routineDeltaPercent > 0) {
      insights.push(
        `Routine consistency improved by ${routineDeltaPercent} percentage points compared with last month.`
      );
    } else if (routineDeltaPercent < 0) {
      insights.push(
        `Routine consistency is ${Math.abs(routineDeltaPercent)} percentage points lower than last month.`
      );
    } else {
      insights.push(`Routine consistency is holding steady compared with last month.`);
    }
  }
  if (bestPerformingHabits.length > 0) {
    const top = bestPerformingHabits[0];
    insights.push(
      `Your most consistent habit this month is "${top.title}" (${top.rate}% completion).`
    );
  }
  if (mostConsistentWeekdays.length > 0 && mostConsistentWeekdays[0].avgPercent > 0) {
    const bestDay = mostConsistentWeekdays[0];
    insights.push(
      `${bestDay.label}s have been your most consistent day (${bestDay.avgPercent}% average completion).`
    );
  }

  return {
    year,
    monthIndex,
    overallRoutineCompletion,
    previousMonthRoutineCompletion,
    routineDeltaPercent,
    bestPerformingHabits,
    mostConsistentWeekdays,
    totalWaterLitres: Number((totalWaterMl / 1000).toFixed(1)),
    totalActivityMinutes,
    totalMeditationMinutes,
    avgSleepMinutes,
    activeDaysCount,
    insights,
  };
}

export function getCalendarDayLevel(
  dateKey: DateKey,
  todayKey: DateKey,
  state: AppDataState
): 0 | 1 | 2 | 3 {
  const summary = computeDaySummary(dateKey, todayKey, state);
  if (!summary.hasAnyActivity) return 0;

  if (summary.totalPlannedItems > 0) {
    if (summary.overallCompletionPercent >= 80) return 3;
    if (summary.overallCompletionPercent >= 40) return 2;
    return 1;
  }

  // If no planned routines/tasks, score based on health logs present
  let signals = 0;
  if (summary.waterConsumedMl > 0) signals++;
  if (summary.totalActivityMinutes > 0) signals++;
  if (summary.meditationMinutes > 0) signals++;
  if (summary.sleepDurationMinutes > 0) signals++;
  if (summary.habitLogsCompleted.length > 0) signals++;

  if (signals >= 3) return 3;
  if (signals === 2) return 2;
  return 1;
}

export function getSleepConsistencyLabel(sleepLogs: SleepEntry[], todayKey: DateKey): string {
  const weekDates = getTrailingDates(todayKey, 7);
  const recent = sleepLogs.filter((s) => weekDates.includes(s.dateKey));
  if (recent.length < 2) return "Log at least 2 nights";

  const durations = recent.map((s) => s.durationMinutes);
  const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
  const maxDiff = Math.max(...durations.map((d) => Math.abs(d - avg)));

  if (maxDiff <= 45) return `Steady (±${Math.round(maxDiff)}m)`;
  if (maxDiff <= 90) return `Moderate (±${Math.round(maxDiff)}m)`;
  return `Varied (±${Math.round(maxDiff)}m)`;
}

export function getRecentActivityLabel(dateKey: DateKey, todayKey: DateKey): string {
  if (dateKey === todayKey) return "Today";
  if (dateKey === addDays(todayKey, -1)) return "Yesterday";
  return formatDateShort(dateKey);
}
