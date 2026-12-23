export type DateKey = string; // Local YYYY-MM-DD

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sun ... 6 = Sat

export type ThemeMode = "system" | "light" | "dark";

export type RoutineCategory =
  | "morning"
  | "health"
  | "fitness"
  | "hydration"
  | "meditation"
  | "study"
  | "work"
  | "personal"
  | "evening"
  | "sleep";

export type RepeatType = "daily" | "weekdays" | "weekends" | "custom";

export type TaskCategory = "study" | "work" | "personal" | "daily";

export type TaskPriority = "low" | "medium" | "high";

export type HabitFrequency = "daily" | "weekdays" | "weekly_target";

export type WorkoutType =
  | "walk"
  | "brisk_walk"
  | "run"
  | "strength"
  | "yoga"
  | "cycling"
  | "stretching"
  | "swimming"
  | "other";

export type ReminderCategory =
  | "wakeup"
  | "water"
  | "walking"
  | "meditation"
  | "exercise"
  | "study"
  | "work"
  | "habit"
  | "sleep"
  | "custom";

export type ReminderFrequency = "daily" | "weekly";

export type ReminderLinkedEntityType =
  | "routine"
  | "habit"
  | "water"
  | "activity"
  | "meditation"
  | "sleep"
  | "task"
  | "reminder";

export interface UserSettings {
  id: "profile";
  name: string;
  onboardingCompleted: boolean;
  theme: ThemeMode;
  wakeUpTarget: string; // HH:mm
  bedtimeTarget: string; // HH:mm
  waterGoalMl: number;
  walkingGoalMinutes: number;
  meditationGoalMinutes: number;
  weekStartsOn: 0 | 1;
  notificationsEnabled: boolean;
  inAppRemindersEnabled: boolean;
  pushDeviceId?: string;
  pushDeviceToken?: string;
  pushEnabled?: boolean;
  pushTimezone?: string;
  pushLastSyncedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RoutineItem {
  id: string;
  title: string;
  description?: string;
  category: RoutineCategory;
  startTime: string; // HH:mm
  durationMinutes?: number;
  repeatType: RepeatType;
  customDays: Weekday[];
  reminderEnabled: boolean;
  reminderTime?: string; // HH:mm
  isActive: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export type RoutineLogStatus = "completed" | "skipped";

export interface RoutineLog {
  id: string; // `${dateKey}__${routineId}`
  dateKey: DateKey;
  routineId: string;
  snapshotTitle: string;
  snapshotCategory: RoutineCategory;
  snapshotStartTime: string;
  snapshotDurationMinutes?: number;
  status: RoutineLogStatus;
  completedAt?: string;
  note?: string;
}

export interface PlannedRoutineSnapshot {
  routineId: string;
  title: string;
  category: RoutineCategory;
  startTime: string;
  durationMinutes?: number;
  order: number;
}

export interface PlannedHabitSnapshot {
  habitId: string;
  title: string;
  frequency: HabitFrequency;
}

export interface DailySnapshot {
  dateKey: DateKey;
  plannedRoutines: PlannedRoutineSnapshot[];
  plannedHabits: PlannedHabitSnapshot[];
  waterGoalMl: number;
  capturedAt: string;
}

export interface WaterEntry {
  id: string;
  dateKey: DateKey;
  amountMl: number;
  loggedAt: string; // HH:mm
  note?: string;
  createdAt: string;
}

export interface ActivityEntry {
  id: string;
  dateKey: DateKey;
  name: string;
  kind: "walking" | "exercise";
  workoutType: WorkoutType;
  durationMinutes: number;
  distanceKm?: number;
  steps?: number;
  notes?: string;
  createdAt: string;
}

export interface MeditationSession {
  id: string;
  dateKey: DateKey;
  plannedMinutes: number;
  actualSeconds: number;
  durationMinutes: number;
  completed: boolean;
  startedAt: string;
  endedAt: string;
  notes?: string;
}

export interface SleepEntry {
  id: string;
  dateKey: DateKey; // Wake-up date (represents "last night's sleep")
  bedtime: string; // HH:mm
  wakeTime: string; // HH:mm
  crossedMidnight: boolean;
  durationMinutes: number;
  notes?: string;
  createdAt: string;
}

export interface PersonalTask {
  id: string;
  title: string;
  description?: string;
  category: TaskCategory;
  dateKey: DateKey;
  time?: string; // HH:mm
  priority: TaskPriority;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

export interface Habit {
  id: string;
  title: string;
  description?: string;
  category: RoutineCategory;
  frequency: HabitFrequency;
  selectedDays: Weekday[];
  weeklyTarget: number; // 1..7
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HabitLog {
  id: string; // `${dateKey}__${habitId}`
  dateKey: DateKey;
  habitId: string;
  snapshotTitle: string;
  completed: boolean;
  completedAt: string;
}

export interface ReminderItem {
  id: string;
  title: string;
  message?: string;
  category: ReminderCategory;
  frequency?: ReminderFrequency;
  time: string; // HH:mm
  days: Weekday[];
  linkedEntityType?: ReminderLinkedEntityType;
  linkedEntityId?: string;
  enabled: boolean;
  createdAt: string;
}

export interface AppDataState {
  settings: UserSettings;
  routines: RoutineItem[];
  routineLogs: RoutineLog[];
  dailySnapshots: DailySnapshot[];
  waterLogs: WaterEntry[];
  activities: ActivityEntry[];
  meditations: MeditationSession[];
  sleepLogs: SleepEntry[];
  tasks: PersonalTask[];
  habits: Habit[];
  habitLogs: HabitLog[];
  reminders: ReminderItem[];
}

export interface BackupPayload {
  app: "cadence-life-tracker";
  schemaVersion: 1;
  exportedAt: string;
  data: AppDataState;
}
