"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Droplets,
  Footprints,
  Info,
  Moon,
  TrendingDown,
  TrendingUp,
  Wind,
} from "lucide-react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "@/context/AppContext";
import {
  computeDaySummary,
  computeMonthlyAnalytics,
  computeWeeklyAnalytics,
} from "@/lib/analytics";
import { formatDurationMinutes, formatMonthYear, parseDateKey } from "@/lib/date";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { cn } from "@/lib/cn";

type Period = "daily" | "weekly" | "monthly";

export function AnalyticsTab() {
  const { state, todayKey } = useApp();
  const [period, setPeriod] = useState<Period>("weekly");

  const todayDate = parseDateKey(todayKey);
  const [monthCursor, setMonthCursor] = useState({
    year: todayDate.getFullYear(),
    monthIndex: todayDate.getMonth(),
  });

  const daySummary = useMemo(
    () => computeDaySummary(todayKey, todayKey, state),
    [todayKey, state]
  );

  const weekly = useMemo(
    () => computeWeeklyAnalytics(todayKey, state),
    [todayKey, state]
  );

  const monthly = useMemo(
    () => computeMonthlyAnalytics(monthCursor.year, monthCursor.monthIndex, todayKey, state),
    [monthCursor.year, monthCursor.monthIndex, todayKey, state]
  );

  const shiftMonth = (delta: number) => {
    setMonthCursor((prev) => {
      const next = new Date(prev.year, prev.monthIndex + delta, 15, 12, 0, 0);
      return { year: next.getFullYear(), monthIndex: next.getMonth() };
    });
  };

  return (
    <div className="space-y-4">
      {/* Period chips */}
      <div className="flex items-center gap-2">
        {(
          [
            { value: "daily", label: "Daily" },
            { value: "weekly", label: "Weekly" },
            { value: "monthly", label: "Monthly" },
          ] as const
        ).map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setPeriod(opt.value)}
            className={cn(
              "button-sm transition-surface min-h-[38px] flex-1 rounded-xl border px-3 py-1.5 active:scale-[0.98]",
              period === opt.value
                ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* DAILY VIEW */}
      {period === "daily" ? (
        <div className="space-y-4">
          <section className="surface-card rounded-3xl p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="caption-3 uppercase tracking-wider text-[var(--text-tertiary)]">
                  Daily consistency
                </p>
                <p className="heading-4 font-numeric mt-1 text-[var(--text-primary)]">
                  {daySummary.overallCompletionPercent}%
                </p>
                <p className="caption-2 font-numeric mt-1 text-[var(--text-secondary)]">
                  {daySummary.completedItems} of {daySummary.totalPlannedItems} planned items
                  completed
                </p>
              </div>
              <ProgressRing
                value={daySummary.overallCompletionPercent}
                size={84}
                strokeWidth={8}
                color="var(--accent)"
              >
                <span className="title-4 font-numeric text-[var(--text-primary)]">
                  {daySummary.completedItems}/{daySummary.totalPlannedItems}
                </span>
              </ProgressRing>
            </div>
          </section>

          <section className="grid grid-cols-2 gap-3">
            <div className="surface-card rounded-2xl p-4">
              <div className="flex items-center gap-2 text-[var(--water)]">
                <Droplets size={16} strokeWidth={1.75} />
                <span className="caption-4">Water</span>
              </div>
              <p className="heading-6 font-numeric mt-2 text-[var(--text-primary)]">
                {daySummary.waterConsumedMl.toLocaleString()} ml
              </p>
              <p className="caption-5 font-numeric text-[var(--text-secondary)]">
                {daySummary.waterPercent}% of {daySummary.waterGoalMl.toLocaleString()} ml target
              </p>
            </div>

            <div className="surface-card rounded-2xl p-4">
              <div className="flex items-center gap-2 text-[var(--activity)]">
                <Footprints size={16} strokeWidth={1.75} />
                <span className="caption-4">Activity</span>
              </div>
              <p className="heading-6 font-numeric mt-2 text-[var(--text-primary)]">
                {formatDurationMinutes(daySummary.totalActivityMinutes)}
              </p>
              <p className="caption-5 font-numeric text-[var(--text-secondary)]">
                Walk {daySummary.walkingMinutes}m · Exercise {daySummary.exerciseMinutes}m
              </p>
            </div>

            <div className="surface-card rounded-2xl p-4">
              <div className="flex items-center gap-2 text-[var(--meditation)]">
                <Wind size={16} strokeWidth={1.75} />
                <span className="caption-4">Meditation</span>
              </div>
              <p className="heading-6 font-numeric mt-2 text-[var(--text-primary)]">
                {daySummary.meditationMinutes} min
              </p>
              <p className="caption-5 font-numeric text-[var(--text-secondary)]">
                {daySummary.meditations.length}{" "}
                {daySummary.meditations.length === 1 ? "session" : "sessions"}
              </p>
            </div>

            <div className="surface-card rounded-2xl p-4">
              <div className="flex items-center gap-2 text-[var(--sleep)]">
                <Moon size={16} strokeWidth={1.75} />
                <span className="caption-4">Sleep</span>
              </div>
              <p className="heading-6 font-numeric mt-2 text-[var(--text-primary)]">
                {daySummary.sleepDurationMinutes > 0
                  ? formatDurationMinutes(daySummary.sleepDurationMinutes)
                  : "Not logged"}
              </p>
              <p className="caption-5 text-[var(--text-secondary)]">
                {daySummary.sleepEntries.length > 0 ? "Recorded for today" : "Log in Activity tab"}
              </p>
            </div>
          </section>
        </div>
      ) : null}

      {/* WEEKLY VIEW */}
      {period === "weekly" ? (
        <div className="space-y-4">
          {/* Factual Insights Card */}
          <section className="surface-card rounded-2xl p-4">
            <div className="mb-2.5 flex items-center gap-2">
              <Info size={16} strokeWidth={1.75} className="text-[var(--accent)]" />
              <h2 className="title-3 text-[var(--text-primary)]">Weekly summary</h2>
            </div>
            {weekly.insights.length === 0 ? (
              <p className="body-6 text-[var(--text-secondary)]">
                Record your habits, water, walks, meditation, or sleep to see factual weekly
                observations here.
              </p>
            ) : (
              <ul className="space-y-2">
                {weekly.insights.map((line, i) => (
                  <li
                    key={i}
                    className="body-6 rounded-xl bg-[var(--bg-surface-subtle)] px-3.5 py-2.5 text-[var(--text-primary)]"
                  >
                    {line}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Key Weekly Metrics Grid */}
          <section className="grid grid-cols-2 gap-3">
            <div className="surface-card rounded-2xl p-4">
              <p className="caption-4 text-[var(--text-secondary)]">Habit completion</p>
              <p className="heading-5 font-numeric mt-1 text-[var(--text-primary)]">
                {weekly.habitCompletionRate !== null ? `${weekly.habitCompletionRate}%` : "—"}
              </p>
              <p className="caption-5 font-numeric text-[var(--text-tertiary)]">
                {weekly.habitPlannedCount > 0
                  ? `${weekly.habitCompletionsCount} of ${weekly.habitPlannedCount} planned`
                  : "No active habits"}
              </p>
            </div>

            <div className="surface-card rounded-2xl p-4">
              <p className="caption-4 text-[var(--text-secondary)]">Walking total</p>
              <p className="heading-5 font-numeric mt-1 text-[var(--text-primary)]">
                {formatDurationMinutes(weekly.totalWalkingMinutes)}
              </p>
              <p className="caption-5 font-numeric text-[var(--text-tertiary)]">
                All movement: {formatDurationMinutes(weekly.totalActivityMinutes)}
              </p>
            </div>

            <div className="surface-card rounded-2xl p-4">
              <p className="caption-4 text-[var(--text-secondary)]">Meditation</p>
              <p className="heading-5 font-numeric mt-1 text-[var(--text-primary)]">
                {weekly.meditationDaysCount}/7 days
              </p>
              <p className="caption-5 font-numeric text-[var(--text-tertiary)]">
                {weekly.totalMeditationMinutes} min total
              </p>
            </div>

            <div className="surface-card rounded-2xl p-4">
              <p className="caption-4 text-[var(--text-secondary)]">Average sleep</p>
              <p className="heading-5 font-numeric mt-1 text-[var(--text-primary)]">
                {weekly.avgSleepMinutes !== null
                  ? formatDurationMinutes(weekly.avgSleepMinutes)
                  : "—"}
              </p>
              <p className="caption-5 font-numeric text-[var(--text-tertiary)]">
                {weekly.sleepRecordedDays}{" "}
                {weekly.sleepRecordedDays === 1 ? "night" : "nights"} logged
              </p>
            </div>
          </section>

          {/* Water Consumption Trend Chart */}
          <section className="surface-card rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="title-4 text-[var(--text-primary)]">Water trend (ml)</h3>
              <span className="caption-5 font-numeric text-[var(--text-secondary)]">
                Avg {weekly.avgWaterMl.toLocaleString()} ml
              </span>
            </div>
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekly.days} margin={{ top: 6, right: 4, left: -22, bottom: 0 }}>
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--text-tertiary)", fontSize: 12 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--text-tertiary)", fontSize: 11 }}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--bg-surface-subtle)" }}
                    contentStyle={{
                      backgroundColor: "var(--bg-surface-elevated)",
                      borderColor: "var(--border-strong)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                    formatter={(val: number) => [`${val.toLocaleString()} ml`, "Water"]}
                  />
                  <Bar
                    dataKey="waterMl"
                    fill="var(--water)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={26}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Sleep & Activity Weekly Chart */}
          <section className="surface-card rounded-2xl p-4">
            <h3 className="title-4 mb-3 text-[var(--text-primary)]">
              Movement minutes (last 7 days)
            </h3>
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekly.days} margin={{ top: 6, right: 4, left: -24, bottom: 0 }}>
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--text-tertiary)", fontSize: 12 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--text-tertiary)", fontSize: 11 }}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--bg-surface-subtle)" }}
                    contentStyle={{
                      backgroundColor: "var(--bg-surface-elevated)",
                      borderColor: "var(--border-strong)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                    formatter={(val: number) => [`${val} min`, "Activity"]}
                  />
                  <Bar
                    dataKey="activityMinutes"
                    fill="var(--activity)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={26}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      ) : null}

      {/* MONTHLY VIEW */}
      {period === "monthly" ? (
        <div className="space-y-4">
          {/* Month Navigation */}
          <div className="surface-card flex items-center justify-between rounded-2xl px-4 py-3">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]"
            >
              <ChevronLeft size={18} strokeWidth={1.75} />
            </button>
            <h2 className="title-3 text-[var(--text-primary)]">
              {formatMonthYear(monthCursor.year, monthCursor.monthIndex)}
            </h2>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]"
            >
              <ChevronRight size={18} strokeWidth={1.75} />
            </button>
          </div>

          {/* Monthly Routine Completion & MoM Comparison */}
          <section className="surface-card rounded-3xl p-5">
            <p className="caption-3 uppercase tracking-wider text-[var(--text-tertiary)]">
              Overall routine completion
            </p>
            <div className="mt-1 flex items-baseline gap-3">
              <p className="heading-4 font-numeric text-[var(--text-primary)]">
                {monthly.overallRoutineCompletion !== null
                  ? `${monthly.overallRoutineCompletion}%`
                  : "No data"}
              </p>
              {monthly.routineDeltaPercent !== null ? (
                <span
                  className={cn(
                    "caption-3 font-numeric inline-flex items-center gap-1 rounded-full px-2.5 py-0.5",
                    monthly.routineDeltaPercent >= 0
                      ? "bg-[var(--activity-soft)] text-[var(--activity)]"
                      : "bg-[var(--warning-soft)] text-[var(--warning)]"
                  )}
                >
                  {monthly.routineDeltaPercent >= 0 ? (
                    <TrendingUp size={13} strokeWidth={2} />
                  ) : (
                    <TrendingDown size={13} strokeWidth={2} />
                  )}
                  {monthly.routineDeltaPercent > 0 ? "+" : ""}
                  {monthly.routineDeltaPercent}% vs last month
                </span>
              ) : null}
            </div>
            <p className="caption-4 mt-1 text-[var(--text-secondary)]">
              {monthly.activeDaysCount} active {monthly.activeDaysCount === 1 ? "day" : "days"}{" "}
              recorded in this month
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-[var(--bg-surface-subtle)] p-3">
              <div>
                <p className="caption-5 text-[var(--text-secondary)]">Water</p>
                <p className="title-4 font-numeric text-[var(--text-primary)]">
                  {monthly.totalWaterLitres} L
                </p>
              </div>
              <div>
                <p className="caption-5 text-[var(--text-secondary)]">Movement</p>
                <p className="title-4 font-numeric text-[var(--text-primary)]">
                  {formatDurationMinutes(monthly.totalActivityMinutes)}
                </p>
              </div>
              <div>
                <p className="caption-5 text-[var(--text-secondary)]">Avg sleep</p>
                <p className="title-4 font-numeric text-[var(--text-primary)]">
                  {monthly.avgSleepMinutes !== null
                    ? formatDurationMinutes(monthly.avgSleepMinutes)
                    : "—"}
                </p>
              </div>
            </div>
          </section>

          {/* Factual Monthly Insights */}
          {monthly.insights.length > 0 ? (
            <section className="surface-card rounded-2xl p-4">
              <h3 className="title-3 mb-2.5 text-[var(--text-primary)]">Monthly insights</h3>
              <ul className="space-y-2">
                {monthly.insights.map((line, i) => (
                  <li
                    key={i}
                    className="body-6 rounded-xl bg-[var(--bg-surface-subtle)] px-3.5 py-2.5 text-[var(--text-primary)]"
                  >
                    {line}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Best Performing Habits */}
          <section className="surface-card rounded-2xl p-4">
            <h3 className="title-3 mb-3 text-[var(--text-primary)]">Best performing habits</h3>
            {monthly.bestPerformingHabits.length === 0 ? (
              <p className="caption-2 text-[var(--text-secondary)]">
                Complete habits during this month to see your top performers.
              </p>
            ) : (
              <div className="space-y-3">
                {monthly.bestPerformingHabits.map((item) => (
                  <div key={item.habitId} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="title-4 truncate text-[var(--text-primary)]">
                        {item.title}
                      </span>
                      <span className="caption-3 font-numeric shrink-0 text-[var(--text-secondary)]">
                        {item.rate}% ({item.completions}d)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-subtle)]">
                      <div
                        className="h-full rounded-full bg-[var(--activity)]"
                        style={{ width: `${item.rate}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Most Consistent Days of the Week */}
          <section className="surface-card rounded-2xl p-4">
            <h3 className="title-3 mb-3 text-[var(--text-primary)]">Most consistent days</h3>
            {monthly.mostConsistentWeekdays.length === 0 ? (
              <p className="caption-2 text-[var(--text-secondary)]">
                Consistency by weekday appears once daily routines or tasks are recorded.
              </p>
            ) : (
              <div className="space-y-2">
                {monthly.mostConsistentWeekdays.slice(0, 5).map((day) => (
                  <div
                    key={day.weekday}
                    className="flex items-center justify-between rounded-xl bg-[var(--bg-surface-subtle)] px-3.5 py-2.5"
                  >
                    <span className="title-4 text-[var(--text-primary)]">{day.label}</span>
                    <span className="caption-3 font-numeric text-[var(--text-secondary)]">
                      {day.avgPercent}% avg
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
