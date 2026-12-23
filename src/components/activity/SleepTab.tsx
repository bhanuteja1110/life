"use client";

import React, { useMemo, useState } from "react";
import { Moon, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SleepEntry } from "@/types";
import { useApp } from "@/context/AppContext";
import {
  computeWeeklyAnalytics,
  getRecentActivityLabel,
  getSleepConsistencyLabel,
} from "@/lib/analytics";
import { formatDurationMinutes, formatTime12h } from "@/lib/date";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SleepFormSheet } from "@/components/forms/SleepFormSheet";

export function SleepTab() {
  const { state, todayKey, addSleep, updateSleep, removeSleep, showToast } = useApp();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SleepEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SleepEntry | null>(null);

  const sortedSleep = useMemo(
    () =>
      [...state.sleepLogs].sort(
        (a, b) => b.dateKey.localeCompare(a.dateKey) || b.createdAt.localeCompare(a.createdAt)
      ),
    [state.sleepLogs]
  );

  const latestSleep = sortedSleep[0] ?? null;

  const weekly = useMemo(
    () => computeWeeklyAnalytics(todayKey, state),
    [todayKey, state]
  );

  const consistencyLabel = useMemo(
    () => getSleepConsistencyLabel(state.sleepLogs, todayKey),
    [state.sleepLogs, todayKey]
  );

  return (
    <div className="space-y-4">
      {/* Main Sleep Overview Card */}
      <section className="surface-card rounded-3xl p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="caption-3 uppercase tracking-wider text-[var(--sleep)]">
              Last recorded sleep
            </p>
            <p className="heading-4 font-numeric mt-1 text-[var(--text-primary)]">
              {latestSleep ? formatDurationMinutes(latestSleep.durationMinutes) : "No log yet"}
            </p>
            {latestSleep ? (
              <p className="caption-2 font-numeric mt-1 text-[var(--text-secondary)]">
                {getRecentActivityLabel(latestSleep.dateKey, todayKey)} ·{" "}
                {formatTime12h(latestSleep.bedtime)} to {formatTime12h(latestSleep.wakeTime)}
              </p>
            ) : (
              <p className="caption-2 mt-1 text-[var(--text-secondary)]">
                Target schedule: {formatTime12h(state.settings.bedtimeTarget)} to{" "}
                {formatTime12h(state.settings.wakeUpTarget)}
              </p>
            )}
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--sleep-soft)] text-[var(--sleep)]">
            <Moon size={22} strokeWidth={1.75} />
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-2xl bg-[var(--bg-surface-subtle)] p-3.5">
          <div>
            <p className="caption-5 text-[var(--text-secondary)]">7 day average</p>
            <p className="title-3 font-numeric text-[var(--text-primary)]">
              {weekly.avgSleepMinutes !== null
                ? formatDurationMinutes(weekly.avgSleepMinutes)
                : "Not enough data"}
            </p>
          </div>
          <div>
            <p className="caption-5 text-[var(--text-secondary)]">Consistency</p>
            <p className="title-4 font-numeric text-[var(--text-primary)]">{consistencyLabel}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          className="button-sm transition-surface mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-white hover:bg-[var(--accent-hover)] active:scale-[0.98]"
        >
          <Plus size={16} strokeWidth={2.2} />
          <span>Log sleep</span>
        </button>

        <p className="caption-5 mt-3 text-[var(--text-tertiary)]">
          Personal sleep journal for building consistent rest habits. Not a medical or diagnostic
          tool.
        </p>
      </section>

      {/* Weekly Sleep Trend */}
      <section className="surface-card rounded-2xl p-4">
        <h2 className="title-3 mb-3 text-[var(--text-primary)]">Weekly sleep trend (hours)</h2>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weekly.days} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--text-tertiary)", fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                domain={[0, 12]}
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
                formatter={(val: number) => [`${val} hrs`, "Sleep"]}
              />
              <Bar
                dataKey="sleepHours"
                fill="var(--sleep)"
                radius={[6, 6, 0, 0]}
                maxBarSize={28}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Sleep History */}
      <section className="space-y-2.5">
        <h2 className="title-3 text-[var(--text-primary)]">Sleep records</h2>
        {sortedSleep.length === 0 ? (
          <EmptyState
            icon={<Moon size={22} strokeWidth={1.75} />}
            title="No sleep records yet"
            description="Log your bedtime and wake up time to track duration and weekly averages. Sessions crossing midnight are calculated automatically."
          />
        ) : (
          <div className="surface-card divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl">
            {sortedSleep.slice(0, 25).map((entry) => (
              <div key={entry.id} className="flex items-start justify-between gap-3 px-4 py-3.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="title-4 font-numeric text-[var(--text-primary)]">
                      {formatDurationMinutes(entry.durationMinutes)}
                    </p>
                    <span className="caption-5 text-[var(--text-secondary)]">
                      {getRecentActivityLabel(entry.dateKey, todayKey)}
                    </span>
                    {entry.crossedMidnight ? (
                      <span className="caption-5 rounded-full bg-[var(--sleep-soft)] px-2 py-0.5 text-[var(--sleep)]">
                        Overnight
                      </span>
                    ) : null}
                  </div>
                  <p className="caption-4 font-numeric mt-0.5 text-[var(--text-secondary)]">
                    {formatTime12h(entry.bedtime)} → {formatTime12h(entry.wakeTime)}
                  </p>
                  {entry.notes ? (
                    <p className="caption-5 mt-1 text-[var(--text-tertiary)]">{entry.notes}</p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(entry);
                      setFormOpen(true);
                    }}
                    aria-label="Edit sleep record"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
                  >
                    <Pencil size={15} strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(entry)}
                    aria-label="Delete sleep record"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                  >
                    <Trash2 size={15} strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <SleepFormSheet
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        defaultDateKey={todayKey}
        defaultBedtime={state.settings.bedtimeTarget}
        defaultWakeTime={state.settings.wakeUpTarget}
        initial={editing}
        onSave={async (data, existing) => {
          if (existing) {
            await updateSleep({ ...existing, ...data });
            showToast("Sleep log updated", "success");
          } else {
            await addSleep(data);
            showToast("Sleep logged", "success");
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete sleep record?"
        description="Remove this sleep entry from your history?"
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          await removeSleep(deleteTarget.id);
          setDeleteTarget(null);
          showToast("Sleep record deleted");
        }}
      />
    </div>
  );
}
