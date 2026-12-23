import type {
  HabitFrequency,
  ReminderCategory,
  RoutineCategory,
  RoutineItem,
  TaskCategory,
  TaskPriority,
  UserSettings,
  Weekday,
  WorkoutType,
} from "@/types";

export const WEEKDAYS: Array<{ value: Weekday; short: string; letter: string; full: string }> = [
  { value: 0, short: "Sun", letter: "S", full: "Sunday" },
  { value: 1, short: "Mon", letter: "M", full: "Monday" },
  { value: 2, short: "Tue", letter: "T", full: "Tuesday" },
  { value: 3, short: "Wed", letter: "W", full: "Wednesday" },
  { value: 4, short: "Thu", letter: "T", full: "Thursday" },
  { value: 5, short: "Fri", letter: "F", full: "Friday" },
  { value: 6, short: "Sat", letter: "S", full: "Saturday" },
];

export function getOrderedWeekdays(weekStartsOn: 0 | 1 = 1) {
  if (weekStartsOn === 0) return WEEKDAYS;
  return [...WEEKDAYS.slice(1), WEEKDAYS[0]];
}

export interface CategoryMeta {
  value: RoutineCategory;
  label: string;
  accentText: string;
  accentBg: string;
  dotColor: string;
}

export const ROUTINE_CATEGORIES: CategoryMeta[] = [
  {
    value: "morning",
    label: "Morning Routine",
    accentText: "text-amber-600 dark:text-amber-400",
    accentBg: "bg-amber-500/12",
    dotColor: "#F59E0B",
  },
  {
    value: "health",
    label: "Health",
    accentText: "text-emerald-600 dark:text-emerald-400",
    accentBg: "bg-emerald-500/12",
    dotColor: "#10B981",
  },
  {
    value: "fitness",
    label: "Fitness",
    accentText: "text-green-600 dark:text-green-400",
    accentBg: "bg-green-500/12",
    dotColor: "#22C55E",
  },
  {
    value: "hydration",
    label: "Hydration",
    accentText: "text-sky-600 dark:text-sky-400",
    accentBg: "bg-sky-500/12",
    dotColor: "#0EA5E9",
  },
  {
    value: "meditation",
    label: "Meditation",
    accentText: "text-indigo-600 dark:text-indigo-400",
    accentBg: "bg-indigo-500/12",
    dotColor: "#6366F1",
  },
  {
    value: "study",
    label: "Study",
    accentText: "text-blue-600 dark:text-blue-400",
    accentBg: "bg-blue-500/12",
    dotColor: "#3B82F6",
  },
  {
    value: "work",
    label: "Work",
    accentText: "text-slate-700 dark:text-slate-300",
    accentBg: "bg-slate-500/12",
    dotColor: "#64748B",
  },
  {
    value: "personal",
    label: "Personal",
    accentText: "text-teal-600 dark:text-teal-400",
    accentBg: "bg-teal-500/12",
    dotColor: "#14B8A6",
  },
  {
    value: "evening",
    label: "Evening Routine",
    accentText: "text-orange-600 dark:text-orange-400",
    accentBg: "bg-orange-500/12",
    dotColor: "#F97316",
  },
  {
    value: "sleep",
    label: "Sleep",
    accentText: "text-violet-600 dark:text-violet-400",
    accentBg: "bg-violet-500/12",
    dotColor: "#8B5CF6",
  },
];

export const ROUTINE_CATEGORY_MAP: Record<RoutineCategory, CategoryMeta> =
  ROUTINE_CATEGORIES.reduce(
    (acc, item) => {
      acc[item.value] = item;
      return acc;
    },
    {} as Record<RoutineCategory, CategoryMeta>
  );

export const TASK_CATEGORIES: Array<{ value: TaskCategory; label: string }> = [
  { value: "study", label: "Study" },
  { value: "work", label: "Work" },
  { value: "personal", label: "Personal" },
  { value: "daily", label: "Daily Activity" },
];

export const TASK_PRIORITIES: Array<{
  value: TaskPriority;
  label: string;
  className: string;
}> = [
  { value: "low", label: "Low", className: "text-[var(--text-secondary)] bg-[var(--surface-subtle)]" },
  { value: "medium", label: "Medium", className: "text-amber-600 dark:text-amber-400 bg-amber-500/12" },
  { value: "high", label: "High", className: "text-red-600 dark:text-red-400 bg-red-500/12" },
];

export const WORKOUT_TYPES: Array<{ value: WorkoutType; label: string; kind: "walking" | "exercise" }> = [
  { value: "walk", label: "Walk", kind: "walking" },
  { value: "brisk_walk", label: "Brisk Walk", kind: "walking" },
  { value: "run", label: "Run", kind: "exercise" },
  { value: "strength", label: "Strength Training", kind: "exercise" },
  { value: "yoga", label: "Yoga", kind: "exercise" },
  { value: "cycling", label: "Cycling", kind: "exercise" },
  { value: "stretching", label: "Stretching", kind: "exercise" },
  { value: "swimming", label: "Swimming", kind: "exercise" },
  { value: "other", label: "Other Workout", kind: "exercise" },
];

export const REMINDER_CATEGORIES: Array<{
  value: ReminderCategory;
  label: string;
  defaultTime: string;
  defaultTitle: string;
  defaultMessage: string;
}> = [
  {
    value: "wakeup",
    label: "Wake up",
    defaultTime: "06:00",
    defaultTitle: "Wake up",
    defaultMessage: "Time to wake up.",
  },
  {
    value: "water",
    label: "Water",
    defaultTime: "08:00",
    defaultTitle: "Drink water",
    defaultMessage: "Time to drink water.",
  },
  {
    value: "walking",
    label: "Walking",
    defaultTime: "06:30",
    defaultTitle: "Morning walk",
    defaultMessage: "Your morning walk is waiting.",
  },
  {
    value: "exercise",
    label: "Exercise",
    defaultTime: "07:30",
    defaultTitle: "Exercise",
    defaultMessage: "Time for your planned movement session.",
  },
  {
    value: "meditation",
    label: "Meditation",
    defaultTime: "19:00",
    defaultTitle: "Meditation",
    defaultMessage: "Time for meditation.",
  },
  {
    value: "habit",
    label: "Daily habit",
    defaultTime: "20:00",
    defaultTitle: "Habit check in",
    defaultMessage: "Complete your daily habits before the evening ends.",
  },
  {
    value: "study",
    label: "Study",
    defaultTime: "09:00",
    defaultTitle: "Study session",
    defaultMessage: "Start your focused study block.",
  },
  {
    value: "work",
    label: "Work",
    defaultTime: "14:00",
    defaultTitle: "Work focus",
    defaultMessage: "Begin your scheduled work session.",
  },
  {
    value: "sleep",
    label: "Bedtime",
    defaultTime: "22:00",
    defaultTitle: "Bedtime",
    defaultMessage: "Prepare for a good night's sleep.",
  },
  {
    value: "custom",
    label: "Custom",
    defaultTime: "12:00",
    defaultTitle: "Personal reminder",
    defaultMessage: "Check in on your daily plan.",
  },
];

export const EXAMPLE_PUSH_REMINDERS: Array<{
  key: string;
  title: string;
  message: string;
  category: ReminderCategory;
  time: string;
  frequency: "daily" | "weekly";
  days: Weekday[];
}> = [
  {
    key: "ex-wakeup",
    title: "Wake up",
    message: "Time to wake up.",
    category: "wakeup",
    time: "06:00",
    frequency: "daily",
    days: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    key: "ex-walk",
    title: "Morning walk",
    message: "Your morning walk is waiting.",
    category: "walking",
    time: "06:30",
    frequency: "daily",
    days: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    key: "ex-water",
    title: "Drink water",
    message: "Time to drink water.",
    category: "water",
    time: "08:00",
    frequency: "daily",
    days: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    key: "ex-meditation",
    title: "Meditation",
    message: "Time for meditation.",
    category: "meditation",
    time: "19:00",
    frequency: "daily",
    days: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    key: "ex-sleep",
    title: "Bedtime",
    message: "Prepare for a good night's sleep.",
    category: "sleep",
    time: "22:00",
    frequency: "daily",
    days: [0, 1, 2, 3, 4, 5, 6],
  },
];

export const WATER_QUICK_AMOUNTS = [150, 250, 500] as const;

export const MEDITATION_PRESETS = [3, 5, 10, 15, 20, 30] as const;

export function createDefaultSettings(): UserSettings {
  const now = new Date().toISOString();
  return {
    id: "profile",
    name: "",
    onboardingCompleted: false,
    theme: "system",
    wakeUpTarget: "06:30",
    bedtimeTarget: "22:30",
    waterGoalMl: 2200,
    walkingGoalMinutes: 30,
    meditationGoalMinutes: 10,
    weekStartsOn: 1,
    notificationsEnabled: false,
    inAppRemindersEnabled: true,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Optional, purely opt-in example templates. Never added automatically without user selection.
 */
export interface ExampleRoutineTemplate {
  key: string;
  title: string;
  description: string;
  category: RoutineCategory;
  startTime: string;
  durationMinutes?: number;
  repeatType: RoutineItem["repeatType"];
}

export const EXAMPLE_ROUTINES: ExampleRoutineTemplate[] = [
  {
    key: "wake-up",
    title: "Wake up",
    description: "Start the day on schedule without rushing",
    category: "morning",
    startTime: "06:00",
    durationMinutes: 15,
    repeatType: "daily",
  },
  {
    key: "drink-water",
    title: "Drink water",
    description: "Rehydrate shortly after waking",
    category: "hydration",
    startTime: "06:15",
    durationMinutes: 5,
    repeatType: "daily",
  },
  {
    key: "morning-walk",
    title: "Morning walk",
    description: "Light outdoor movement and daylight",
    category: "fitness",
    startTime: "06:30",
    durationMinutes: 30,
    repeatType: "daily",
  },
  {
    key: "meditation",
    title: "Meditation",
    description: "Quiet breathing session before work",
    category: "meditation",
    startTime: "07:00",
    durationMinutes: 10,
    repeatType: "daily",
  },
  {
    key: "exercise",
    title: "Exercise",
    description: "Strength, mobility, or cardio session",
    category: "fitness",
    startTime: "07:30",
    durationMinutes: 30,
    repeatType: "weekdays",
  },
  {
    key: "breakfast",
    title: "Breakfast",
    description: "Unrushed morning meal",
    category: "health",
    startTime: "08:00",
    durationMinutes: 30,
    repeatType: "daily",
  },
  {
    key: "study-work-am",
    title: "Deep study or work",
    description: "Primary focused work block",
    category: "study",
    startTime: "09:00",
    durationMinutes: 120,
    repeatType: "weekdays",
  },
  {
    key: "lunch",
    title: "Lunch break",
    description: "Step away from screens to eat and reset",
    category: "health",
    startTime: "12:30",
    durationMinutes: 45,
    repeatType: "daily",
  },
  {
    key: "study-work-pm",
    title: "Afternoon focus block",
    description: "Continue key tasks and review progress",
    category: "work",
    startTime: "14:00",
    durationMinutes: 90,
    repeatType: "weekdays",
  },
  {
    key: "evening-walk",
    title: "Evening walk",
    description: "Decompress after the workday",
    category: "fitness",
    startTime: "18:00",
    durationMinutes: 25,
    repeatType: "daily",
  },
  {
    key: "relaxation",
    title: "Evening wind down",
    description: "Dim screens, read, or prepare for tomorrow",
    category: "evening",
    startTime: "21:30",
    durationMinutes: 45,
    repeatType: "daily",
  },
  {
    key: "sleep",
    title: "Sleep",
    description: "Lights out at target bedtime",
    category: "sleep",
    startTime: "22:30",
    repeatType: "daily",
  },
];

export interface ExampleHabitTemplate {
  key: string;
  title: string;
  category: RoutineCategory;
  frequency: HabitFrequency;
  selectedDays: Weekday[];
  weeklyTarget: number;
}

export const EXAMPLE_HABITS: ExampleHabitTemplate[] = [
  {
    key: "habit-wake",
    title: "Wake up on target",
    category: "morning",
    frequency: "daily",
    selectedDays: [0, 1, 2, 3, 4, 5, 6],
    weeklyTarget: 7,
  },
  {
    key: "habit-read",
    title: "Read 10 pages",
    category: "personal",
    frequency: "daily",
    selectedDays: [0, 1, 2, 3, 4, 5, 6],
    weeklyTarget: 7,
  },
  {
    key: "habit-exercise",
    title: "Exercise or brisk walk",
    category: "fitness",
    frequency: "weekly_target",
    selectedDays: [1, 2, 3, 4, 5],
    weeklyTarget: 5,
  },
  {
    key: "habit-water",
    title: "Meet hydration goal",
    category: "hydration",
    frequency: "daily",
    selectedDays: [0, 1, 2, 3, 4, 5, 6],
    weeklyTarget: 7,
  },
  {
    key: "habit-meditate",
    title: "Meditate",
    category: "meditation",
    frequency: "daily",
    selectedDays: [0, 1, 2, 3, 4, 5, 6],
    weeklyTarget: 7,
  },
  {
    key: "habit-social",
    title: "Limit social media scrolling",
    category: "personal",
    frequency: "daily",
    selectedDays: [0, 1, 2, 3, 4, 5, 6],
    weeklyTarget: 7,
  },
  {
    key: "habit-study",
    title: "Study for 2 hours",
    category: "study",
    frequency: "weekdays",
    selectedDays: [1, 2, 3, 4, 5],
    weeklyTarget: 5,
  },
];
