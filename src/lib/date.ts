import type { DateKey, Habit, RoutineItem, Weekday } from "@/types";

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidDateKey(value: string): value is DateKey {
  if (!DATE_KEY_REGEX.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function isValidTimeHHMM(value: string): boolean {
  return TIME_HHMM_REGEX.test(value);
}

/**
 * Returns local calendar date as YYYY-MM-DD without UTC offset shift.
 */
export function toDateKey(date: Date = new Date()): DateKey {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Parses YYYY-MM-DD into a local Date pinned at 12:00:00 noon to stay immune to DST transitions.
 */
export function parseDateKey(key: DateKey): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function addDays(key: DateKey, delta: number): DateKey {
  const dt = parseDateKey(key);
  dt.setDate(dt.getDate() + delta);
  return toDateKey(dt);
}

export function diffDays(startKey: DateKey, endKey: DateKey): number {
  const a = parseDateKey(startKey);
  const b = parseDateKey(endKey);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

export function getWeekday(key: DateKey): Weekday {
  return parseDateKey(key).getDay() as Weekday;
}

export function getWeekStart(key: DateKey, weekStartsOn: 0 | 1 = 1): DateKey {
  const wd = getWeekday(key);
  const offset = (wd - weekStartsOn + 7) % 7;
  return addDays(key, -offset);
}

export function getWeekDates(anchorKey: DateKey, weekStartsOn: 0 | 1 = 1): DateKey[] {
  const start = getWeekStart(anchorKey, weekStartsOn);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function getTrailingDates(endKey: DateKey, count: number): DateKey[] {
  return Array.from({ length: count }, (_, i) => addDays(endKey, i - (count - 1)));
}

export function getMonthDates(year: number, monthIndex: number): DateKey[] {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const result: DateKey[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    result.push(
      `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`
    );
  }
  return result;
}

export interface CalendarCell {
  dateKey: DateKey;
  dayNumber: number;
  inCurrentMonth: boolean;
}

export function getMonthGrid(
  year: number,
  monthIndex: number,
  weekStartsOn: 0 | 1 = 1
): CalendarCell[] {
  const firstKey: DateKey = `${year}-${String(monthIndex + 1).padStart(2, "0")}-01`;
  const firstWeekday = getWeekday(firstKey);
  const leadingOffset = (firstWeekday - weekStartsOn + 7) % 7;
  const gridStart = addDays(firstKey, -leadingOffset);

  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalSlots = Math.ceil((leadingOffset + daysInMonth) / 7) * 7;

  return Array.from({ length: totalSlots }, (_, idx) => {
    const dateKey = addDays(gridStart, idx);
    const dt = parseDateKey(dateKey);
    return {
      dateKey,
      dayNumber: dt.getDate(),
      inCurrentMonth: dt.getMonth() === monthIndex && dt.getFullYear() === year,
    };
  });
}

export function getCurrentTimeHHMM(date: Date = new Date()): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function formatTime12h(hhmm: string): string {
  if (!isValidTimeHHMM(hhmm)) return hhmm;
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const period = h >= 12 ? "PM" : "AM";
  const displayHour = h % 12 === 0 ? 12 : h % 12;
  return `${displayHour}:${mStr} ${period}`;
}

export function formatDateLong(key: DateKey): string {
  const dt = parseDateKey(key);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(dt);
}

export function formatDateMedium(key: DateKey): string {
  const dt = parseDateKey(key);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(dt);
}

export function formatDateShort(key: DateKey): string {
  const dt = parseDateKey(key);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(dt);
}

export function formatMonthYear(year: number, monthIndex: number): string {
  const dt = new Date(year, monthIndex, 15, 12, 0, 0);
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(dt);
}

export function getTimeGreeting(hour: number = new Date().getHours()): string {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  if (hour >= 17 && hour < 22) return "Good evening";
  return "Good night";
}

export function formatDurationMinutes(totalMinutes: number): string {
  const rounded = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Calculates total sleep duration accurately, including sessions that cross midnight.
 * Example: 22:30 -> 06:15 = 465 minutes (7h 45m), crossedMidnight = true.
 * Example: 00:30 -> 07:00 = 390 minutes (6h 30m), crossedMidnight = false.
 * Example: 23:45 -> 00:15 = 30 minutes, crossedMidnight = true.
 */
export function calculateSleepDuration(
  bedtime: string,
  wakeTime: string
): { durationMinutes: number; crossedMidnight: boolean } {
  if (!isValidTimeHHMM(bedtime) || !isValidTimeHHMM(wakeTime)) {
    return { durationMinutes: 0, crossedMidnight: false };
  }
  const [bedH, bedM] = bedtime.split(":").map(Number);
  const [wakeH, wakeM] = wakeTime.split(":").map(Number);

  const bedTotal = bedH * 60 + bedM;
  const wakeTotal = wakeH * 60 + wakeM;

  if (wakeTotal === bedTotal) {
    return { durationMinutes: 0, crossedMidnight: false };
  }

  if (wakeTotal < bedTotal) {
    return {
      durationMinutes: 1440 - bedTotal + wakeTotal,
      crossedMidnight: true,
    };
  }

  return {
    durationMinutes: wakeTotal - bedTotal,
    crossedMidnight: false,
  };
}

export function isRoutineScheduledForDate(routine: RoutineItem, dateKey: DateKey): boolean {
  if (!routine.isActive) return false;
  const wd = getWeekday(dateKey);
  switch (routine.repeatType) {
    case "daily":
      return true;
    case "weekdays":
      return wd >= 1 && wd <= 5;
    case "weekends":
      return wd === 0 || wd === 6;
    case "custom":
      return routine.customDays.includes(wd);
  }
}

export function isHabitScheduledForDate(habit: Habit, dateKey: DateKey): boolean {
  if (!habit.isActive) return false;
  if (habit.frequency === "daily") return true;
  if (habit.frequency === "weekly_target") return true;
  const wd = getWeekday(dateKey);
  return habit.selectedDays.includes(wd);
}

export function compareTimeHHMM(a: string, b: string): number {
  return a.localeCompare(b);
}
