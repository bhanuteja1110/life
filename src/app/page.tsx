"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Droplets,
  Footprints,
  Moon,
  Plus,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  User,
  Wind,
} from "lucide-react";
import type { PersonalTask, RoutineItem } from "@/types";
import { useApp } from "@/context/AppContext";
import { computeDaySummary } from "@/lib/analytics";
import {
  formatDateLong,
  formatDurationMinutes,
  formatTime12h,
  getTimeGreeting,
  isHabitScheduledForDate,
} from "@/lib/date";
import { EXAMPLE_ROUTINES, TASK_PRIORITIES } from "@/lib/constants";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { CategoryBadge, TaskCategoryIcon } from "@/components/ui/CategoryIcon";
import { PageLoadingSkeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { RoutineFormSheet } from "@/components/forms/RoutineFormSheet";
import { TaskFormSheet } from "@/components/forms/TaskFormSheet";
import { cn } from "@/lib/cn";

export default function TodayPage() {
  const {
    state,
    todayKey,
    isLoading,
    setRoutineStatus,
    addRoutine,
    addRoutinesBatch,
    updateRoutine,
    addTask,
    updateTask,
    toggleTask,
    toggleHabitForDate,
    addWater,
    showToast,
  } = useApp();

  const [routineModalOpen, setRoutineModalOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<RoutineItem | null>(null);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<PersonalTask | null>(null);
  const [examplesOpen, setExamplesOpen] = useState(false);
  const [selectedExamples, setSelectedExamples] = useState<string[]>([]);

  const summary = useMemo(
    () => computeDaySummary(todayKey, todayKey, state),
    [todayKey, state]
  );

  const todaysHabits = useMemo(() => {
    const completedSet = new Set(
      state.habitLogs
        .filter((l) => l.dateKey === todayKey && l.completed)
        .map((l) => l.habitId)
    );
    return state.habits
      .filter((h) => isHabitScheduledForDate(h, todayKey))
      .map((habit) => ({
        habit,
        completed: completedSet.has(habit.id),
      }));
  }, [state.habits, state.habitLogs, todayKey]);

  if (isLoading) {
    return <PageLoadingSkeleton />;
  }

  const greetingBase = getTimeGreeting();
  const greeting = state.settings.name
    ? `${greetingBase}, ${state.settings.name}`
    : greetingBase;

  const handleToggleRoutine = async (entry: (typeof summary.routines)[number]) => {
    const nextStatus = entry.status === "completed" ? "pending" : "completed";
    await setRoutineStatus(
      {
        id: entry.routineId,
        title: entry.title,
        category: entry.category,
        startTime: entry.startTime,
        durationMinutes: entry.durationMinutes,
      },
      todayKey,
      nextStatus
    );
  };

  const handleSkipRoutine = async (entry: (typeof summary.routines)[number]) => {
    const nextStatus = entry.status === "skipped" ? "pending" : "skipped";
    await setRoutineStatus(
      {
        id: entry.routineId,
        title: entry.title,
        category: entry.category,
        startTime: entry.startTime,
        durationMinutes: entry.durationMinutes,
      },
      todayKey,
      nextStatus
    );
    showToast(
      nextStatus === "skipped"
        ? `Skipped "${entry.title}" for today`
        : `Restored "${entry.title}" for today`
    );
  };

  const handleQuickAddWater = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await addWater(250, todayKey);
    showToast("Added 250 ml of water", "success");
  };

  const handleAddSelectedExamples = async () => {
    const chosen = EXAMPLE_ROUTINES.filter((r) => selectedExamples.includes(r.key));
    if (chosen.length === 0) return;
    await addRoutinesBatch(
      chosen.map((r) => ({
        title: r.title,
        description: r.description,
        category: r.category,
        startTime: r.startTime,
        durationMinutes: r.durationMinutes,
        repeatType: r.repeatType,
        customDays: [0, 1, 2, 3, 4, 5, 6] as Array<0 | 1 | 2 | 3 | 4 | 5 | 6>,
        reminderEnabled: false,
        isActive: true,
      }))
    );
    setSelectedExamples([]);
    setExamplesOpen(false);
    showToast(`Added ${chosen.length} routine ${chosen.length === 1 ? "item" : "items"}`, "success");
  };

  const progressText =
    summary.totalPlannedItems === 0
      ? "Nothing scheduled yet"
      : `${summary.completedItems} of ${summary.totalPlannedItems} completed`;

  return (
    <div className="animate-page-enter space-y-6 py-4">
      {/* Header */}
      <header className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <p className="caption-1 text-[var(--text-secondary)]">{formatDateLong(todayKey)}</p>
          <h1 className="heading-5 mt-0.5 line-clamp-2 break-words text-[var(--text-primary)] max-[359px]:text-xl max-[359px]:leading-7">
            {greeting}
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 min-[360px]:gap-2">
          <Link
            href="/insights?tab=calendar"
            aria-label="Open calendar history"
            className="surface-card transition-surface flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-[0.95]"
          >
            <Calendar size={18} strokeWidth={1.75} />
          </Link>
          <Link
            href="/settings"
            aria-label="Open profile and settings"
            className="surface-card transition-surface flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-[0.95]"
          >
            <User size={18} strokeWidth={1.75} />
          </Link>
        </div>
      </header>

      {/* Daily Progress Card */}
      <section aria-label="Today's progress" className="surface-card rounded-3xl p-4 min-[375px]:p-5">
        <div className="flex items-center justify-between gap-3 min-[375px]:gap-4">
          <div className="min-w-0 flex-1">
            <p className="caption-3 uppercase tracking-wider text-[var(--text-tertiary)]">
              Today&apos;s progress
            </p>
            <h2 className="heading-6 mt-1 text-[var(--text-primary)] max-[359px]:text-lg max-[359px]:leading-6">
              {progressText}
            </h2>
            <p className="body-6 mt-1 text-[var(--text-secondary)]">
              {summary.totalPlannedItems === 0
                ? "Add routines or tasks below to structure your day."
                : summary.remainingItems === 0
                  ? "All planned activities for today are complete."
                  : `${summary.remainingItems} remaining today · ${summary.overallCompletionPercent}% completed`}
            </p>

            {summary.totalPlannedItems > 0 ? (
              <div className="mt-3 flex flex-wrap gap-1.5 min-[375px]:mt-4 min-[375px]:gap-2">
                <span className="caption-4 font-numeric whitespace-nowrap rounded-full bg-[var(--bg-surface-subtle)] px-2.5 py-0.5 text-[var(--text-secondary)] min-[375px]:px-3 min-[375px]:py-1">
                  Routines {summary.completedRoutines}/{summary.activePlannedRoutines}
                </span>
                {summary.tasks.length > 0 ? (
                  <span className="caption-4 font-numeric whitespace-nowrap rounded-full bg-[var(--bg-surface-subtle)] px-2.5 py-0.5 text-[var(--text-secondary)] min-[375px]:px-3 min-[375px]:py-1">
                    Tasks {summary.completedTasks}/{summary.tasks.length}
                  </span>
                ) : null}
                {summary.skippedRoutines > 0 ? (
                  <span className="caption-4 font-numeric whitespace-nowrap rounded-full bg-[var(--bg-surface-subtle)] px-2.5 py-0.5 text-[var(--text-tertiary)] min-[375px]:px-3 min-[375px]:py-1">
                    Skipped {summary.skippedRoutines}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="shrink-0">
            <ProgressRing
              value={summary.overallCompletionPercent}
              size={84}
              strokeWidth={8}
              className="min-[375px]:scale-105"
              color={
                summary.overallCompletionPercent === 100 && summary.totalPlannedItems > 0
                  ? "var(--activity)"
                  : "var(--accent)"
              }
            >
              <span className="title-3 font-numeric font-semibold text-[var(--text-primary)]">
                {summary.overallCompletionPercent}%
              </span>
            </ProgressRing>
          </div>
        </div>
      </section>

      {/* Compact Health Glance Row */}
      <section aria-label="Daily health summary" className="grid grid-cols-2 gap-2.5 min-[375px]:gap-3">
        {/* Water quick tile */}
        <Link
          href="/activity?tab=water"
          className="surface-card transition-surface flex min-w-0 flex-col justify-between rounded-2xl p-3 hover:bg-[var(--bg-surface-subtle)] active:scale-[0.98] min-[375px]:p-4"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--water-soft)] text-[var(--water)]">
              <Droplets size={16} strokeWidth={1.75} />
            </span>
            <button
              type="button"
              onClick={handleQuickAddWater}
              aria-label="Add 250 ml water"
              className="button-xsm font-numeric transition-surface shrink-0 whitespace-nowrap rounded-full bg-[var(--water-soft)] px-2 py-1 text-[var(--water)] hover:opacity-85 active:scale-[0.95] min-[375px]:px-2.5"
            >
              +250 ml
            </button>
          </div>
          <div className="mt-3">
            <p className="caption-4 text-[var(--text-secondary)]">Water</p>
            <p className="title-3 font-numeric text-[var(--text-primary)]">
              {summary.waterConsumedMl.toLocaleString()}{" "}
              <span className="caption-5 text-[var(--text-tertiary)]">
                / {summary.waterGoalMl.toLocaleString()} ml
              </span>
            </p>
          </div>
        </Link>

        {/* Activity tile */}
        <Link
          href="/activity?tab=fitness"
          className="surface-card transition-surface flex min-w-0 flex-col justify-between rounded-2xl p-3 hover:bg-[var(--bg-surface-subtle)] active:scale-[0.98] min-[375px]:p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--activity-soft)] text-[var(--activity)]">
              <Footprints size={16} strokeWidth={1.75} />
            </span>
            <ChevronRight size={16} strokeWidth={1.75} className="text-[var(--text-tertiary)]" />
          </div>
          <div className="mt-3">
            <p className="caption-4 text-[var(--text-secondary)]">Movement</p>
            <p className="title-3 font-numeric text-[var(--text-primary)]">
              {summary.totalActivityMinutes} min{" "}
              <span className="caption-5 text-[var(--text-tertiary)]">
                / {state.settings.walkingGoalMinutes}m
              </span>
            </p>
          </div>
        </Link>

        {/* Meditation tile */}
        <Link
          href="/activity?tab=meditation"
          className="surface-card transition-surface flex min-w-0 flex-col justify-between rounded-2xl p-3 hover:bg-[var(--bg-surface-subtle)] active:scale-[0.98] min-[375px]:p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--meditation-soft)] text-[var(--meditation)]">
              <Wind size={16} strokeWidth={1.75} />
            </span>
            <span className="caption-4 text-[var(--meditation)]">Timer</span>
          </div>
          <div className="mt-3">
            <p className="caption-4 text-[var(--text-secondary)]">Meditation</p>
            <p className="title-3 font-numeric text-[var(--text-primary)]">
              {summary.meditationMinutes} min{" "}
              <span className="caption-5 text-[var(--text-tertiary)]">
                / {state.settings.meditationGoalMinutes}m
              </span>
            </p>
          </div>
        </Link>

        {/* Sleep tile */}
        <Link
          href="/activity?tab=sleep"
          className="surface-card transition-surface flex min-w-0 flex-col justify-between rounded-2xl p-3 hover:bg-[var(--bg-surface-subtle)] active:scale-[0.98] min-[375px]:p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--sleep-soft)] text-[var(--sleep)]">
              <Moon size={16} strokeWidth={1.75} />
            </span>
            <ChevronRight size={16} strokeWidth={1.75} className="text-[var(--text-tertiary)]" />
          </div>
          <div className="mt-3">
            <p className="caption-4 text-[var(--text-secondary)]">Last sleep</p>
            <p className="title-3 font-numeric text-[var(--text-primary)]">
              {summary.sleepDurationMinutes > 0
                ? formatDurationMinutes(summary.sleepDurationMinutes)
                : "Not logged"}
            </p>
          </div>
        </Link>
      </section>

      {/* Today's Schedule */}
      <section aria-label="Today's schedule" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="title-2 text-[var(--text-primary)]">Today&apos;s schedule</h2>
            <p className="caption-4 text-[var(--text-secondary)]">
              Chronological routines planned for today
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 min-[360px]:gap-2">
            <Link
              href="/habits?tab=routine"
              className="button-xsm transition-surface inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] min-[360px]:px-3"
            >
              <SlidersHorizontal size={13} strokeWidth={1.75} />
              <span>Builder</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                setEditingRoutine(null);
                setRoutineModalOpen(true);
              }}
              className="button-xsm transition-surface inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--accent-soft)] px-2.5 py-1.5 text-[var(--accent)] active:scale-[0.96] min-[360px]:px-3"
            >
              <Plus size={14} strokeWidth={2} />
              <span>Add</span>
            </button>
          </div>
        </div>

        {summary.routines.length === 0 ? (
          <EmptyState
            icon={<Clock size={22} strokeWidth={1.75} />}
            title="Your schedule is open"
            description="Create routines tailored to your weekday or weekend rhythm, or choose from optional example activities."
            action={
              <button
                type="button"
                onClick={() => {
                  setEditingRoutine(null);
                  setRoutineModalOpen(true);
                }}
                className="button-sm transition-surface min-h-[42px] rounded-xl bg-[var(--accent)] px-4 py-2 text-white hover:bg-[var(--accent-hover)] active:scale-[0.98]"
              >
                Create routine
              </button>
            }
            secondaryAction={
              <button
                type="button"
                onClick={() => setExamplesOpen(true)}
                className="button-sm transition-surface min-h-[42px] rounded-xl bg-[var(--bg-surface-subtle)] px-4 py-2 text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] active:scale-[0.98]"
              >
                Example ideas
              </button>
            }
          />
        ) : (
          <div className="surface-card divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl">
            {summary.routines.map((entry) => {
              const isDone = entry.status === "completed";
              const isSkipped = entry.status === "skipped";

              return (
                <div
                  key={entry.routineId}
                  className={cn(
                    "transition-surface flex items-center gap-3 px-4 py-3.5",
                    isSkipped && "opacity-60"
                  )}
                >
                  {/* Quick Complete Button */}
                  <button
                    type="button"
                    onClick={() => handleToggleRoutine(entry)}
                    aria-label={
                      isDone ? `Mark ${entry.title} incomplete` : `Complete ${entry.title}`
                    }
                    className={cn(
                      "transition-surface flex h-7 w-7 shrink-0 items-center justify-center rounded-full border active:scale-[0.92]",
                      isDone
                        ? "border-[var(--activity)] bg-[var(--activity)] text-white"
                        : "border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent)]"
                    )}
                  >
                    {isDone ? <Check size={15} strokeWidth={2.5} /> : null}
                  </button>

                  {/* Category Icon */}
                  <CategoryBadge category={entry.category} size="sm" />

                  {/* Content (tap to edit if live routine exists) */}
                  <button
                    type="button"
                    onClick={() => {
                      if (entry.liveRoutine) {
                        setEditingRoutine(entry.liveRoutine);
                        setRoutineModalOpen(true);
                      }
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p
                      className={cn(
                        "title-4 line-clamp-2 break-words text-[var(--text-primary)]",
                        isDone && "line-through opacity-65",
                        isSkipped && "line-through"
                      )}
                    >
                      {entry.title}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="caption-4 font-numeric text-[var(--text-secondary)]">
                        {formatTime12h(entry.startTime)}
                      </span>
                      {entry.durationMinutes ? (
                        <span className="caption-5 font-numeric text-[var(--text-tertiary)]">
                          {entry.durationMinutes} min
                        </span>
                      ) : null}
                      {isSkipped ? (
                        <span className="caption-4 text-[var(--warning)]">Skipped today</span>
                      ) : isDone ? (
                        <span className="caption-4 text-[var(--activity)]">Completed</span>
                      ) : null}
                    </div>
                  </button>

                  {/* Skip for today button */}
                  <button
                    type="button"
                    onClick={() => handleSkipRoutine(entry)}
                    title={isSkipped ? "Restore for today" : "Skip for today"}
                    aria-label={
                      isSkipped
                        ? `Restore ${entry.title} for today`
                        : `Skip ${entry.title} for today`
                    }
                    className={cn(
                      "transition-surface flex h-9 w-9 shrink-0 items-center justify-center rounded-xl active:scale-[0.94]",
                      isSkipped
                        ? "bg-[var(--warning-soft)] text-[var(--warning)]"
                        : "text-[var(--text-tertiary)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    <SkipForward size={16} strokeWidth={1.75} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Today's Tasks (Separate from Recurring Habits) */}
      <section aria-label="Today's tasks" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="title-2 text-[var(--text-primary)]">Today&apos;s tasks</h2>
            <p className="caption-4 text-[var(--text-secondary)]">
              One off study, work, and personal tasks
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingTask(null);
              setTaskModalOpen(true);
            }}
            className="button-xsm transition-surface inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--accent-soft)] px-3 py-1.5 text-[var(--accent)] active:scale-[0.96]"
          >
            <Plus size={14} strokeWidth={2} />
            <span>Add task</span>
          </button>
        </div>

        {summary.tasks.length === 0 ? (
          <div className="surface-card flex items-center justify-between gap-3 rounded-2xl px-4 py-4">
            <div className="min-w-0">
              <p className="title-4 text-[var(--text-primary)]">No tasks for today</p>
              <p className="caption-5 text-[var(--text-secondary)]">
                Capture study or work priorities without cluttering your habits.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setTaskModalOpen(true);
              }}
              className="button-sm transition-surface shrink-0 rounded-xl bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] active:scale-[0.98]"
            >
              Add
            </button>
          </div>
        ) : (
          <div className="surface-card divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl">
            {summary.tasks.map((task) => {
              const priorityMeta = TASK_PRIORITIES.find((p) => p.value === task.priority);
              return (
                <div key={task.id} className="flex items-center gap-3 px-4 py-3.5">
                  <button
                    type="button"
                    onClick={() => toggleTask(task.id)}
                    aria-label={
                      task.completed
                        ? `Mark ${task.title} incomplete`
                        : `Complete ${task.title}`
                    }
                    className={cn(
                      "transition-surface flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border active:scale-[0.92]",
                      task.completed
                        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                        : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                    )}
                  >
                    {task.completed ? <Check size={14} strokeWidth={2.5} /> : null}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingTask(task);
                      setTaskModalOpen(true);
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p
                      className={cn(
                        "title-4 line-clamp-2 break-words text-[var(--text-primary)]",
                        task.completed && "line-through opacity-60"
                      )}
                    >
                      {task.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="caption-5 inline-flex items-center gap-1 text-[var(--text-secondary)]">
                        <TaskCategoryIcon category={task.category} size={12} />
                        <span className="capitalize">{task.category}</span>
                      </span>
                      {task.time ? (
                        <span className="caption-5 font-numeric text-[var(--text-tertiary)]">
                          {formatTime12h(task.time)}
                        </span>
                      ) : null}
                    </div>
                  </button>

                  {priorityMeta ? (
                    <span
                      className={cn(
                        "caption-4 shrink-0 rounded-full px-2.5 py-0.5",
                        priorityMeta.className
                      )}
                    >
                      {priorityMeta.label}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Quick Habit Check-in Strip */}
      {todaysHabits.length > 0 ? (
        <section aria-label="Today's habits" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="title-2 text-[var(--text-primary)]">Daily habits</h2>
              <p className="caption-4 text-[var(--text-secondary)]">
                {todaysHabits.filter((x) => x.completed).length} of {todaysHabits.length} checked
                in today
              </p>
            </div>
            <Link
              href="/habits"
              className="button-xsm inline-flex items-center gap-1 text-[var(--accent)]"
            >
              <span>All habits</span>
              <ChevronRight size={14} strokeWidth={2} />
            </Link>
          </div>

          <div className="flex flex-wrap gap-2">
            {todaysHabits.map(({ habit, completed }) => (
              <button
                key={habit.id}
                type="button"
                onClick={() => toggleHabitForDate(habit, todayKey)}
                className={cn(
                  "caption-1 transition-surface inline-flex min-h-[40px] items-center gap-2 rounded-full border px-3.5 py-2 active:scale-[0.97]",
                  completed
                    ? "border-[var(--activity)] bg-[var(--activity-soft)] text-[var(--activity)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                )}
              >
                <span
                  className={cn(
                    "flex h-4 w-4 items-center justify-center rounded-full border",
                    completed
                      ? "border-[var(--activity)] bg-[var(--activity)] text-white"
                      : "border-[var(--border-strong)]"
                  )}
                >
                  {completed ? <Check size={11} strokeWidth={2.5} /> : null}
                </span>
                <span>{habit.title}</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Routine Form Sheet */}
      <RoutineFormSheet
        open={routineModalOpen}
        onClose={() => {
          setRoutineModalOpen(false);
          setEditingRoutine(null);
        }}
        initial={editingRoutine}
        onSave={async (data, existing) => {
          if (existing) {
            await updateRoutine({ ...existing, ...data });
            showToast("Routine updated", "success");
          } else {
            await addRoutine(data);
            showToast("Routine added", "success");
          }
        }}
      />

      {/* Task Form Sheet */}
      <TaskFormSheet
        open={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        defaultDateKey={todayKey}
        initial={editingTask}
        onSave={async (data, existing) => {
          if (existing) {
            await updateTask({ ...existing, ...data });
            showToast("Task updated", "success");
          } else {
            await addTask(data);
            showToast("Task added", "success");
          }
        }}
      />

      {/* Optional Example Routines Picker */}
      <BottomSheet
        open={examplesOpen}
        onClose={() => setExamplesOpen(false)}
        title="Example daily routines"
        subtitle="Select only the activities you want. Every item can be edited or removed anytime."
      >
        <div className="space-y-2">
          {EXAMPLE_ROUTINES.map((item) => {
            const selected = selectedExamples.includes(item.key);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  setSelectedExamples((prev) =>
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
                  <div className="min-w-0">
                    <p className="title-4 truncate text-[var(--text-primary)]">{item.title}</p>
                    <p className="caption-5 font-numeric text-[var(--text-secondary)]">
                      {formatTime12h(item.startTime)}
                      {item.durationMinutes ? ` · ${item.durationMinutes} min` : ""}
                    </p>
                  </div>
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

        <div className="mt-5 flex items-center justify-between gap-3">
          <span className="caption-2 text-[var(--text-secondary)]">
            {selectedExamples.length} selected
          </span>
          <button
            type="button"
            disabled={selectedExamples.length === 0}
            onClick={handleAddSelectedExamples}
            className="button-sm transition-surface inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-5 py-2 text-white hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:opacity-40"
          >
            <Sparkles size={16} strokeWidth={1.75} />
            <span>Add selected</span>
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
