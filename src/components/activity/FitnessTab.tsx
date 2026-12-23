"use client";

import React, { useMemo, useState } from "react";
import { Dumbbell, Footprints, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ActivityEntry } from "@/types";
import { useApp } from "@/context/AppContext";
import {
  computeDaySummary,
  computeWeeklyAnalytics,
  getRecentActivityLabel,
} from "@/lib/analytics";
import { WORKOUT_TYPES } from "@/lib/constants";
import { formatDurationMinutes } from "@/lib/date";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ActivityFormSheet } from "@/components/forms/ActivityFormSheet";

export function FitnessTab() {
  const { state, todayKey, addActivity, updateActivity, removeActivity, showToast } = useApp();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ActivityEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ActivityEntry | null>(null);

  const todaySummary = useMemo(
    () => computeDaySummary(todayKey, todayKey, state),
    [todayKey, state]
  );

  const weekly = useMemo(
    () => computeWeeklyAnalytics(todayKey, state),
    [todayKey, state]
  );

  const activeDaysThisWeek = weekly.days.filter((d) => d.activityMinutes > 0).length;
  const dailyGoal = state.settings.walkingGoalMinutes;
  const dailyPercent =
    dailyGoal > 0 ? Math.min(100, Math.round((todaySummary.totalActivityMinutes / dailyGoal) * 100)) : 0;

  const sortedHistory = useMemo(
    () =>
      [...state.activities].sort(
        (a, b) => b.dateKey.localeCompare(a.dateKey) || b.createdAt.localeCompare(a.createdAt)
      ),
    [state.activities]
  );

  return (
    <div className="space-y-4">
      {/* Summary Card */}
      <section className="surface-card rounded-3xl p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="caption-3 uppercase tracking-wider text-[var(--activity)]">
              Movement today
            </p>
            <p className="heading-5 font-numeric mt-1 text-[var(--text-primary)]">
              {todaySummary.totalActivityMinutes} min
            </p>
            <p className="caption-2 font-numeric mt-0.5 text-[var(--text-secondary)]">
              Daily goal: {dailyGoal} min
            </p>
            {todaySummary.totalSteps > 0 || todaySummary.totalDistanceKm > 0 ? (
              <p className="caption-4 font-numeric mt-2 text-[var(--text-secondary)]">
                {todaySummary.totalDistanceKm > 0 ? `${todaySummary.totalDistanceKm} km` : ""}
                {todaySummary.totalDistanceKm > 0 && todaySummary.totalSteps > 0 ? " · " : ""}
                {todaySummary.totalSteps > 0
                  ? `${todaySummary.totalSteps.toLocaleString()} steps`
                  : ""}
              </p>
            ) : null}
          </div>

          <ProgressRing
            value={dailyPercent}
            size={92}
            strokeWidth={8}
            color="var(--activity)"
          >
            <span className="title-3 font-numeric text-[var(--text-primary)]">
              {dailyPercent}%
            </span>
          </ProgressRing>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-[var(--bg-surface-subtle)] p-3">
          <div>
            <p className="caption-5 text-[var(--text-secondary)]">Weekly total</p>
            <p className="title-4 font-numeric text-[var(--text-primary)]">
              {formatDurationMinutes(weekly.totalActivityMinutes)}
            </p>
          </div>
          <div>
            <p className="caption-5 text-[var(--text-secondary)]">Walking</p>
            <p className="title-4 font-numeric text-[var(--text-primary)]">
              {formatDurationMinutes(weekly.totalWalkingMinutes)}
            </p>
          </div>
          <div>
            <p className="caption-5 text-[var(--text-secondary)]">Consistency</p>
            <p className="title-4 font-numeric text-[var(--text-primary)]">
              {activeDaysThisWeek}/7 days
            </p>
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
          <span>Log walk or workout</span>
        </button>

        <p className="caption-5 mt-3 text-[var(--text-tertiary)]">
          Version 1 records walks, distance, and steps manually without automatic sensor or GPS
          tracking.
        </p>
      </section>

      {/* Weekly Activity Chart */}
      <section className="surface-card rounded-2xl p-4">
        <h2 className="title-3 mb-3 text-[var(--text-primary)]">Last 7 days (minutes)</h2>
        <div className="h-40 w-full">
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
                maxBarSize={28}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Activity History */}
      <section className="space-y-2.5">
        <h2 className="title-3 text-[var(--text-primary)]">Recent sessions</h2>

        {sortedHistory.length === 0 ? (
          <EmptyState
            icon={<Footprints size={22} strokeWidth={1.75} />}
            title="No movement logged yet"
            description="Record walks, runs, strength sessions, or stretching to track weekly activity minutes."
          />
        ) : (
          <div className="surface-card divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl">
            {sortedHistory.slice(0, 25).map((entry) => {
              const typeLabel =
                WORKOUT_TYPES.find((w) => w.value === entry.workoutType)?.label ??
                entry.workoutType;
              return (
                <div key={entry.id} className="flex items-start justify-between gap-3 px-4 py-3.5">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--activity-soft)] text-[var(--activity)]">
                      {entry.kind === "walking" ? (
                        <Footprints size={17} strokeWidth={1.75} />
                      ) : (
                        <Dumbbell size={17} strokeWidth={1.75} />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="title-4 truncate text-[var(--text-primary)]">{entry.name}</p>
                      <p className="caption-4 font-numeric text-[var(--text-secondary)]">
                        {getRecentActivityLabel(entry.dateKey, todayKey)} · {typeLabel} ·{" "}
                        {entry.durationMinutes} min
                      </p>
                      {entry.distanceKm || entry.steps ? (
                        <p className="caption-5 font-numeric mt-0.5 text-[var(--text-tertiary)]">
                          {entry.distanceKm ? `${entry.distanceKm} km` : ""}
                          {entry.distanceKm && entry.steps ? " · " : ""}
                          {entry.steps ? `${entry.steps.toLocaleString()} steps` : ""}
                        </p>
                      ) : null}
                      {entry.notes ? (
                        <p className="caption-5 mt-0.5 text-[var(--text-secondary)]">
                          {entry.notes}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(entry);
                        setFormOpen(true);
                      }}
                      aria-label={`Edit ${entry.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
                    >
                      <Pencil size={15} strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(entry)}
                      aria-label={`Delete ${entry.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                    >
                      <Trash2 size={15} strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ActivityFormSheet
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        defaultDateKey={todayKey}
        initial={editing}
        onSave={async (data, existing) => {
          if (existing) {
            await updateActivity({ ...existing, ...data });
            showToast("Activity updated", "success");
          } else {
            await addActivity(data);
            showToast("Activity logged", "success");
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete activity?"
        description={
          deleteTarget ? `Remove "${deleteTarget.name}" from your movement history?` : ""
        }
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          await removeActivity(deleteTarget.id);
          setDeleteTarget(null);
          showToast("Activity removed");
        }}
      />
    </div>
  );
}
