"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  Pencil,
  Plus,
  Repeat,
  Sparkles,
  Trash2,
  Trophy,
} from "lucide-react";
import type { Habit } from "@/types";
import { useApp } from "@/context/AppContext";
import { computeHabitStats } from "@/lib/analytics";
import { EXAMPLE_HABITS, WEEKDAYS } from "@/lib/constants";
import { formatDateShort, getWeekday } from "@/lib/date";
import { CategoryBadge } from "@/components/ui/CategoryIcon";
import { EmptyState } from "@/components/ui/EmptyState";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { HabitFormSheet } from "@/components/forms/HabitFormSheet";
import { cn } from "@/lib/cn";

export function HabitsTab() {
  const {
    state,
    todayKey,
    addHabit,
    addHabitsBatch,
    updateHabit,
    removeHabit,
    toggleHabitForDate,
    showToast,
  } = useApp();

  const [formOpen, setFormOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Habit | null>(null);
  const [ideasOpen, setIdeasOpen] = useState(false);
  const [selectedIdeas, setSelectedIdeas] = useState<string[]>([]);

  const habitRows = useMemo(() => {
    return state.habits.map((habit) => ({
      habit,
      stats: computeHabitStats(habit, state.habitLogs, todayKey, state.settings.weekStartsOn),
    }));
  }, [state.habits, state.habitLogs, todayKey, state.settings.weekStartsOn]);

  const completedTodayCount = habitRows.filter((r) => r.stats.completedToday).length;

  const formatFrequencyLabel = (habit: Habit) => {
    if (habit.frequency === "daily") return "Daily";
    if (habit.frequency === "weekly_target") {
      return `${habit.weeklyTarget} ${habit.weeklyTarget === 1 ? "day" : "days"} / week`;
    }
    return habit.selectedDays.map((d) => WEEKDAYS[d].short).join(", ");
  };

  const handleAddIdeas = async () => {
    const chosen = EXAMPLE_HABITS.filter((h) => selectedIdeas.includes(h.key));
    if (chosen.length === 0) return;
    await addHabitsBatch(
      chosen.map((h) => ({
        title: h.title,
        category: h.category,
        frequency: h.frequency,
        selectedDays: h.selectedDays,
        weeklyTarget: h.weeklyTarget,
        isActive: true,
      }))
    );
    setSelectedIdeas([]);
    setIdeasOpen(false);
    showToast(`Added ${chosen.length} ${chosen.length === 1 ? "habit" : "habits"}`, "success");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="caption-4 text-[var(--text-secondary)]">
            {habitRows.length === 0
              ? "Build repeatable habits at your pace"
              : `${completedTodayCount} of ${habitRows.length} completed today`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setIdeasOpen(true)}
            className="button-xsm transition-surface min-h-[36px] shrink-0 whitespace-nowrap rounded-full bg-[var(--bg-surface-subtle)] px-3 py-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Examples
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingHabit(null);
              setFormOpen(true);
            }}
            className="button-xsm transition-surface inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-white hover:bg-[var(--accent-hover)] active:scale-[0.97]"
          >
            <Plus size={14} strokeWidth={2.2} />
            <span>New habit</span>
          </button>
        </div>
      </div>

      {habitRows.length === 0 ? (
        <EmptyState
          icon={<Repeat size={22} strokeWidth={1.75} />}
          title="No habits tracked yet"
          description="Track daily habits, specific weekdays, or flexible weekly targets. Missing a day never erases your historical progress."
          action={
            <button
              type="button"
              onClick={() => {
                setEditingHabit(null);
                setFormOpen(true);
              }}
              className="button-sm transition-surface min-h-[42px] rounded-xl bg-[var(--accent)] px-4 py-2 text-white hover:bg-[var(--accent-hover)] active:scale-[0.98]"
            >
              Create habit
            </button>
          }
          secondaryAction={
            <button
              type="button"
              onClick={() => setIdeasOpen(true)}
              className="button-sm transition-surface min-h-[42px] rounded-xl bg-[var(--bg-surface-subtle)] px-4 py-2 text-[var(--text-primary)] active:scale-[0.98]"
            >
              Browse examples
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {habitRows.map(({ habit, stats }) => {
            const expanded = expandedId === habit.id;
            return (
              <article key={habit.id} className="surface-card rounded-2xl p-4">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleHabitForDate(habit, todayKey)}
                    aria-label={
                      stats.completedToday
                        ? `Unmark ${habit.title} for today`
                        : `Complete ${habit.title} for today`
                    }
                    className={cn(
                      "transition-surface mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border active:scale-[0.92]",
                      stats.completedToday
                        ? "border-[var(--activity)] bg-[var(--activity)] text-white"
                        : "border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent)]"
                    )}
                  >
                    {stats.completedToday ? <Check size={16} strokeWidth={2.5} /> : null}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="title-3 truncate text-[var(--text-primary)]">
                          {habit.title}
                        </h3>
                        <p className="caption-5 text-[var(--text-secondary)]">
                          {formatFrequencyLabel(habit)}
                          {habit.description ? ` · ${habit.description}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : habit.id)}
                        aria-expanded={expanded}
                        aria-label={`Details for ${habit.title}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-tertiary)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
                      >
                        {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                      </button>
                    </div>

                    {/* Key metrics row */}
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <span className="caption-4 font-numeric inline-flex items-center gap-1 text-[var(--text-primary)]">
                        <Flame size={14} strokeWidth={1.75} className="text-[var(--warning)]" />
                        {stats.currentStreak} {stats.streakUnit === "weeks" ? "wk" : "d"} streak
                      </span>
                      <span className="caption-4 font-numeric inline-flex items-center gap-1 text-[var(--text-secondary)]">
                        <Trophy size={13} strokeWidth={1.75} className="text-[var(--text-tertiary)]" />
                        Best {stats.longestStreak}
                      </span>
                      <span className="caption-4 font-numeric text-[var(--text-secondary)]">
                        Week {stats.weeklyCompleted}/{stats.weeklyTarget} ({stats.weeklyRate}%)
                      </span>
                      <span className="caption-4 font-numeric text-[var(--text-secondary)]">
                        30d {stats.monthlyRate}%
                      </span>
                    </div>

                    {/* Interactive 7-day dot strip */}
                    <div className="mt-3 grid grid-cols-7 gap-1.5">
                      {stats.recent7Days.map((day) => {
                        const wd = WEEKDAYS[getWeekday(day.dateKey)];
                        const isToday = day.dateKey === todayKey;
                        return (
                          <button
                            key={day.dateKey}
                            type="button"
                            onClick={() => toggleHabitForDate(habit, day.dateKey)}
                            title={`${formatDateShort(day.dateKey)} — tap to toggle`}
                            aria-label={`${habit.title} on ${formatDateShort(day.dateKey)}: ${
                              day.completed ? "completed" : "not completed"
                            }`}
                            className="flex flex-col items-center gap-1 py-1 active:scale-[0.94]"
                          >
                            <span
                              className={cn(
                                "caption-5",
                                isToday
                                  ? "font-semibold text-[var(--accent)]"
                                  : "text-[var(--text-tertiary)]"
                              )}
                            >
                              {wd.letter}
                            </span>
                            <span
                              className={cn(
                                "transition-surface flex h-7 w-7 items-center justify-center rounded-lg border",
                                day.completed
                                  ? "border-[var(--activity)] bg-[var(--activity)] text-white"
                                  : day.scheduled
                                    ? "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]"
                                    : "border-transparent bg-[var(--bg-surface-subtle)]/40 opacity-50"
                              )}
                            >
                              {day.completed ? <Check size={13} strokeWidth={2.5} /> : null}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Expanded 30-day history & actions */}
                    {expanded ? (
                      <div className="mt-4 space-y-3 border-t border-[var(--border-subtle)] pt-3">
                        <div className="flex items-center justify-between">
                          <span className="caption-3 text-[var(--text-secondary)]">
                            Last 30 days ({stats.monthlyCompleted} completions)
                          </span>
                          <span className="caption-5 text-[var(--text-tertiary)]">
                            Total recorded: {stats.totalCompletions}
                          </span>
                        </div>
                        <div className="grid grid-cols-10 gap-1.5">
                          {stats.recent30Days.map((d) => (
                            <button
                              key={d.dateKey}
                              type="button"
                              onClick={() => toggleHabitForDate(habit, d.dateKey)}
                              title={formatDateShort(d.dateKey)}
                              aria-label={`${formatDateShort(d.dateKey)} ${
                                d.completed ? "completed" : "not completed"
                              }`}
                              className={cn(
                                "h-6 rounded-md transition-surface active:scale-[0.92]",
                                d.completed
                                  ? "bg-[var(--activity)]"
                                  : "bg-[var(--bg-surface-subtle)]"
                              )}
                            />
                          ))}
                        </div>
                        <p className="caption-5 text-[var(--text-tertiary)]">
                          Missing a day never erases your past completions or personal best.
                        </p>
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingHabit(habit);
                              setFormOpen(true);
                            }}
                            className="button-xsm transition-surface inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--bg-surface-subtle)] px-3 py-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                          >
                            <Pencil size={13} strokeWidth={1.75} />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(habit)}
                            className="button-xsm transition-surface inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--danger-soft)] px-3 py-1.5 text-[var(--danger)]"
                          >
                            <Trash2 size={13} strokeWidth={1.75} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <HabitFormSheet
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingHabit(null);
        }}
        initial={editingHabit}
        onSave={async (data, existing) => {
          if (existing) {
            await updateHabit({ ...existing, ...data });
            showToast("Habit updated", "success");
          } else {
            await addHabit(data);
            showToast("Habit created", "success");
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete habit?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.title}" from your active habits. Historical completion records in your calendar remain preserved.`
            : ""
        }
        confirmLabel="Delete habit"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          await removeHabit(deleteTarget.id);
          setDeleteTarget(null);
          showToast("Habit removed");
        }}
      />

      <BottomSheet
        open={ideasOpen}
        onClose={() => setIdeasOpen(false)}
        title="Example habits"
        subtitle="Choose any habits you want to track and customize them anytime."
      >
        <div className="space-y-2">
          {EXAMPLE_HABITS.map((item) => {
            const selected = selectedIdeas.includes(item.key);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  setSelectedIdeas((prev) =>
                    prev.includes(item.key)
                      ? prev.filter((k) => k !== item.key)
                      : [...prev, item.key]
                  )
                }
                className={cn(
                  "transition-surface flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left active:scale-[0.99]",
                  selected
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]"
                )}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <CategoryBadge category={item.category} size="sm" />
                  <span className="title-4 truncate text-[var(--text-primary)]">{item.title}</span>
                </div>
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border",
                    selected
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--border-strong)]"
                  )}
                >
                  {selected ? <Check size={14} strokeWidth={2.5} /> : null}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-5 flex items-center justify-between">
          <span className="caption-2 text-[var(--text-secondary)]">
            {selectedIdeas.length} selected
          </span>
          <button
            type="button"
            disabled={selectedIdeas.length === 0}
            onClick={handleAddIdeas}
            className="button-sm transition-surface inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-5 py-2 text-white hover:bg-[var(--accent-hover)] disabled:opacity-40"
          >
            <Sparkles size={16} strokeWidth={1.75} />
            <span>Add selected</span>
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
