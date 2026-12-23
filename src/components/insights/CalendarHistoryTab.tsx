"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Footprints,
  Minus,
  Moon,
  SkipForward,
  Wind,
} from "lucide-react";
import type { DateKey } from "@/types";
import { useApp } from "@/context/AppContext";
import { computeDaySummary, getCalendarDayLevel } from "@/lib/analytics";
import { getOrderedWeekdays } from "@/lib/constants";
import {
  formatDateLong,
  formatDurationMinutes,
  formatMonthYear,
  formatTime12h,
  getMonthGrid,
  parseDateKey,
} from "@/lib/date";
import { cn } from "@/lib/cn";

export function CalendarHistoryTab() {
  const { state, todayKey } = useApp();
  const todayDate = parseDateKey(todayKey);

  const [cursor, setCursor] = useState({
    year: todayDate.getFullYear(),
    monthIndex: todayDate.getMonth(),
  });
  const [selectedDateKey, setSelectedDateKey] = useState<DateKey>(todayKey);

  const orderedWeekdays = useMemo(
    () => getOrderedWeekdays(state.settings.weekStartsOn),
    [state.settings.weekStartsOn]
  );

  const grid = useMemo(
    () => getMonthGrid(cursor.year, cursor.monthIndex, state.settings.weekStartsOn),
    [cursor.year, cursor.monthIndex, state.settings.weekStartsOn]
  );

  const selectedSummary = useMemo(
    () => computeDaySummary(selectedDateKey, todayKey, state),
    [selectedDateKey, todayKey, state]
  );

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const next = new Date(prev.year, prev.monthIndex + delta, 15, 12, 0, 0);
      return { year: next.getFullYear(), monthIndex: next.getMonth() };
    });
  };

  const jumpToToday = () => {
    const dt = parseDateKey(todayKey);
    setCursor({ year: dt.getFullYear(), monthIndex: dt.getMonth() });
    setSelectedDateKey(todayKey);
  };

  return (
    <div className="space-y-4">
      {/* Month Calendar Card */}
      <section className="surface-card rounded-3xl p-4">
        <div className="mb-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] active:scale-[0.95]"
          >
            <ChevronLeft size={18} strokeWidth={1.75} />
          </button>

          <div className="flex min-w-0 flex-wrap items-center justify-center gap-1.5 min-[375px]:gap-2">
            <h2 className="title-3 text-center text-[var(--text-primary)]">
              {formatMonthYear(cursor.year, cursor.monthIndex)}
            </h2>
            <button
              type="button"
              onClick={jumpToToday}
              className="caption-4 shrink-0 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[var(--accent)]"
            >
              Today
            </button>
          </div>

          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] active:scale-[0.95]"
          >
            <ChevronRight size={18} strokeWidth={1.75} />
          </button>
        </div>

        {/* Weekday Headers */}
        <div className="mb-2 grid grid-cols-7 text-center">
          {orderedWeekdays.map((wd) => (
            <span key={wd.value} className="caption-5 text-[var(--text-tertiary)]">
              {wd.short}
            </span>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1">
          {grid.map((cell) => {
            const isSelected = cell.dateKey === selectedDateKey;
            const isToday = cell.dateKey === todayKey;
            const level = cell.inCurrentMonth
              ? getCalendarDayLevel(cell.dateKey, todayKey, state)
              : 0;

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => setSelectedDateKey(cell.dateKey)}
                aria-label={`${formatDateLong(cell.dateKey)}${isToday ? " (Today)" : ""}`}
                aria-pressed={isSelected}
                className={cn(
                  "transition-surface flex h-11 flex-col items-center justify-center gap-1 rounded-xl active:scale-[0.94]",
                  !cell.inCurrentMonth && "opacity-30",
                  isSelected
                    ? "bg-[var(--accent)] text-white"
                    : isToday
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]"
                )}
              >
                <span className="caption-1 font-numeric leading-none">{cell.dayNumber}</span>
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    level === 0 && "opacity-0",
                    isSelected && level > 0 && "bg-white",
                    !isSelected && level === 1 && "bg-[var(--accent)]/40",
                    !isSelected && level === 2 && "bg-[var(--accent)]",
                    !isSelected && level === 3 && "bg-[var(--activity)]"
                  )}
                />
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 border-t border-[var(--border-subtle)] pt-3">
          <span className="caption-5 flex items-center gap-1.5 text-[var(--text-tertiary)]">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]/40" /> Light
          </span>
          <span className="caption-5 flex items-center gap-1.5 text-[var(--text-tertiary)]">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" /> Moderate
          </span>
          <span className="caption-5 flex items-center gap-1.5 text-[var(--text-tertiary)]">
            <span className="h-2 w-2 rounded-full bg-[var(--activity)]" /> Strong
          </span>
        </div>
      </section>

      {/* Selected Day Historical Breakdown */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="title-2 text-[var(--text-primary)]">
              {formatDateLong(selectedDateKey)}
            </h3>
            <p className="caption-4 text-[var(--text-secondary)]">
              {selectedDateKey < todayKey
                ? "Immutable historical record"
                : selectedDateKey === todayKey
                  ? "Today's recorded progress"
                  : "Planned upcoming schedule"}
            </p>
          </div>
          {selectedSummary.totalPlannedItems > 0 ? (
            <span className="caption-3 font-numeric rounded-full bg-[var(--bg-surface-subtle)] px-3 py-1 text-[var(--text-primary)]">
              {selectedSummary.overallCompletionPercent}%
            </span>
          ) : null}
        </div>

        {/* Health metrics strip for selected date */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="surface-card rounded-2xl p-3">
            <span className="caption-5 flex items-center gap-1 text-[var(--water)]">
              <Droplets size={13} strokeWidth={1.75} /> Water
            </span>
            <p className="title-4 font-numeric mt-1 text-[var(--text-primary)]">
              {selectedSummary.waterConsumedMl.toLocaleString()} ml
            </p>
          </div>
          <div className="surface-card rounded-2xl p-3">
            <span className="caption-5 flex items-center gap-1 text-[var(--activity)]">
              <Footprints size={13} strokeWidth={1.75} /> Activity
            </span>
            <p className="title-4 font-numeric mt-1 text-[var(--text-primary)]">
              {selectedSummary.totalActivityMinutes} min
            </p>
          </div>
          <div className="surface-card rounded-2xl p-3">
            <span className="caption-5 flex items-center gap-1 text-[var(--meditation)]">
              <Wind size={13} strokeWidth={1.75} /> Meditate
            </span>
            <p className="title-4 font-numeric mt-1 text-[var(--text-primary)]">
              {selectedSummary.meditationMinutes} min
            </p>
          </div>
          <div className="surface-card rounded-2xl p-3">
            <span className="caption-5 flex items-center gap-1 text-[var(--sleep)]">
              <Moon size={13} strokeWidth={1.75} /> Sleep
            </span>
            <p className="title-4 font-numeric mt-1 text-[var(--text-primary)]">
              {selectedSummary.sleepDurationMinutes > 0
                ? formatDurationMinutes(selectedSummary.sleepDurationMinutes)
                : "—"}
            </p>
          </div>
        </div>

        {/* Routine & Task details for selected date */}
        {!selectedSummary.hasAnyActivity && selectedSummary.routines.length === 0 ? (
          <div className="surface-card rounded-2xl px-4 py-6 text-center">
            <p className="caption-2 text-[var(--text-secondary)]">
              No records saved on {formatDateLong(selectedDateKey)}.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Routines */}
            {selectedSummary.routines.length > 0 ? (
              <div className="surface-card rounded-2xl p-4">
                <h4 className="title-4 mb-2.5 text-[var(--text-primary)]">
                  Routines ({selectedSummary.completedRoutines}/{selectedSummary.activePlannedRoutines})
                </h4>
                <div className="divide-y divide-[var(--border-subtle)]">
                  {selectedSummary.routines.map((r) => (
                    <div
                      key={r.routineId}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                            r.status === "completed" && "bg-[var(--activity-soft)] text-[var(--activity)]",
                            r.status === "skipped" && "bg-[var(--warning-soft)] text-[var(--warning)]",
                            (r.status === "missed" || r.status === "pending") &&
                              "bg-[var(--bg-surface-subtle)] text-[var(--text-tertiary)]"
                          )}
                        >
                          {r.status === "completed" ? (
                            <Check size={13} strokeWidth={2.5} />
                          ) : r.status === "skipped" ? (
                            <SkipForward size={12} strokeWidth={2} />
                          ) : (
                            <Minus size={12} strokeWidth={2} />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="body-5 truncate text-[var(--text-primary)]">{r.title}</p>
                          <p className="caption-5 font-numeric text-[var(--text-tertiary)]">
                            {formatTime12h(r.startTime)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={cn(
                          "caption-5 capitalize",
                          r.status === "completed" && "text-[var(--activity)]",
                          r.status === "skipped" && "text-[var(--warning)]",
                          (r.status === "missed" || r.status === "pending") &&
                            "text-[var(--text-tertiary)]"
                        )}
                      >
                        {r.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Tasks */}
            {selectedSummary.tasks.length > 0 ? (
              <div className="surface-card rounded-2xl p-4">
                <h4 className="title-4 mb-2 text-[var(--text-primary)]">
                  Tasks ({selectedSummary.completedTasks}/{selectedSummary.tasks.length})
                </h4>
                <ul className="space-y-2">
                  {selectedSummary.tasks.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          "body-5 truncate text-[var(--text-primary)]",
                          t.completed && "line-through opacity-60"
                        )}
                      >
                        {t.title}
                      </span>
                      <span className="caption-5 text-[var(--text-secondary)]">
                        {t.completed ? "Completed" : "Incomplete"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* Habit completions */}
            {selectedSummary.habitLogsCompleted.length > 0 ? (
              <div className="surface-card rounded-2xl p-4">
                <h4 className="title-4 mb-2 text-[var(--text-primary)]">Completed habits</h4>
                <div className="flex flex-wrap gap-1.5">
                  {selectedSummary.habitLogsCompleted.map((log) => (
                    <span
                      key={log.id}
                      className="caption-4 inline-flex items-center gap-1 rounded-full bg-[var(--activity-soft)] px-3 py-1 text-[var(--activity)]"
                    >
                      <Check size={12} strokeWidth={2.5} />
                      {log.snapshotTitle}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Sleep details */}
            {selectedSummary.sleepEntries.length > 0 ? (
              <div className="surface-card rounded-2xl p-4">
                <h4 className="title-4 mb-2 text-[var(--text-primary)]">Sleep record</h4>
                {selectedSummary.sleepEntries.map((s) => (
                  <div key={s.id} className="space-y-0.5">
                    <p className="body-5 font-numeric text-[var(--text-primary)]">
                      {formatDurationMinutes(s.durationMinutes)} ({formatTime12h(s.bedtime)} to{" "}
                      {formatTime12h(s.wakeTime)})
                    </p>
                    {s.notes ? (
                      <p className="caption-5 text-[var(--text-secondary)]">{s.notes}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}

            {/* Activity & Meditation sessions */}
            {selectedSummary.activities.length > 0 || selectedSummary.meditations.length > 0 ? (
              <div className="surface-card rounded-2xl p-4">
                <h4 className="title-4 mb-2 text-[var(--text-primary)]">Sessions</h4>
                <ul className="space-y-1.5">
                  {selectedSummary.activities.map((a) => (
                    <li key={a.id} className="caption-1 flex items-center justify-between">
                      <span className="text-[var(--text-primary)]">{a.name}</span>
                      <span className="font-numeric text-[var(--text-secondary)]">
                        {a.durationMinutes} min
                        {a.distanceKm ? ` · ${a.distanceKm} km` : ""}
                      </span>
                    </li>
                  ))}
                  {selectedSummary.meditations.map((m) => (
                    <li key={m.id} className="caption-1 flex items-center justify-between">
                      <span className="text-[var(--text-primary)]">Meditation</span>
                      <span className="font-numeric text-[var(--text-secondary)]">
                        {m.durationMinutes} min
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}
