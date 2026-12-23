"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bell,
  CalendarClock,
  Check,
  GripVertical,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { RoutineItem, Weekday } from "@/types";
import { useApp } from "@/context/AppContext";
import { EXAMPLE_ROUTINES, WEEKDAYS } from "@/lib/constants";
import { formatTime12h } from "@/lib/date";
import { CategoryBadge } from "@/components/ui/CategoryIcon";
import { Toggle } from "@/components/ui/Toggle";
import { EmptyState } from "@/components/ui/EmptyState";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { RoutineFormSheet } from "@/components/forms/RoutineFormSheet";
import { cn } from "@/lib/cn";

type DayFilter = "all" | "weekdays" | "weekends" | Weekday;

export function RoutineBuilderTab() {
  const {
    state,
    addRoutine,
    addRoutinesBatch,
    updateRoutine,
    removeRoutine,
    reorderRoutines,
    showToast,
  } = useApp();

  const [dayFilter, setDayFilter] = useState<DayFilter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<RoutineItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RoutineItem | null>(null);
  const [examplesOpen, setExamplesOpen] = useState(false);
  const [selectedExamples, setSelectedExamples] = useState<string[]>([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const filteredRoutines = useMemo(() => {
    const matchesDay = (r: RoutineItem, wd: Weekday) => {
      if (r.repeatType === "daily") return true;
      if (r.repeatType === "weekdays") return wd >= 1 && wd <= 5;
      if (r.repeatType === "weekends") return wd === 0 || wd === 6;
      return r.customDays.includes(wd);
    };

    return state.routines.filter((r) => {
      if (dayFilter === "all") return true;
      if (dayFilter === "weekdays") {
        return (
          r.repeatType === "daily" ||
          r.repeatType === "weekdays" ||
          (r.repeatType === "custom" && r.customDays.some((d) => d >= 1 && d <= 5))
        );
      }
      if (dayFilter === "weekends") {
        return (
          r.repeatType === "daily" ||
          r.repeatType === "weekends" ||
          (r.repeatType === "custom" && r.customDays.some((d) => d === 0 || d === 6))
        );
      }
      return matchesDay(r, dayFilter);
    });
  }, [state.routines, dayFilter]);

  const formatRepeatSummary = (r: RoutineItem) => {
    if (r.repeatType === "daily") return "Every day";
    if (r.repeatType === "weekdays") return "Weekdays";
    if (r.repeatType === "weekends") return "Weekends";
    return r.customDays.map((d) => WEEKDAYS[d].short).join(", ");
  };

  const moveItem = async (id: string, direction: -1 | 1) => {
    const ids = state.routines.map((r) => r.id);
    const idx = ids.indexOf(id);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= ids.length) return;
    const copy = [...ids];
    const [removed] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, removed);
    await reorderRoutines(copy);
  };

  const handleDropOn = async (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      return;
    }
    const ids = state.routines.map((r) => r.id);
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx < 0 || toIdx < 0) {
      setDraggedId(null);
      return;
    }
    const copy = [...ids];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    await reorderRoutines(copy);
    setDraggedId(null);
  };

  const handleAddExamples = async () => {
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
        customDays: [0, 1, 2, 3, 4, 5, 6] as Weekday[],
        reminderEnabled: false,
        isActive: true,
      }))
    );
    setSelectedExamples([]);
    setExamplesOpen(false);
    showToast(`Added ${chosen.length} routine ${chosen.length === 1 ? "item" : "items"}`, "success");
  };

  const filterChips: Array<{ value: DayFilter; label: string }> = [
    { value: "all", label: "All" },
    { value: "weekdays", label: "Weekdays" },
    { value: "weekends", label: "Weekends" },
    ...WEEKDAYS.map((w) => ({ value: w.value as DayFilter, label: w.short })),
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="caption-4 min-w-0 text-[var(--text-secondary)]">
          Order your schedule
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setExamplesOpen(true)}
            className="button-xsm transition-surface min-h-[36px] shrink-0 whitespace-nowrap rounded-full bg-[var(--bg-surface-subtle)] px-3 py-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Examples
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingRoutine(null);
              setFormOpen(true);
            }}
            className="button-xsm transition-surface inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-white hover:bg-[var(--accent-hover)] active:scale-[0.97]"
          >
            <Plus size={14} strokeWidth={2.2} />
            <span>New routine</span>
          </button>
        </div>
      </div>

      {/* Day & Schedule Filter Strip */}
      <div className="no-scrollbar scroll-fade-x flex items-center gap-1.5 overflow-x-auto pr-5 pb-1">
        {filterChips.map((chip) => {
          const active = dayFilter === chip.value;
          return (
            <button
              key={String(chip.value)}
              type="button"
              onClick={() => setDayFilter(chip.value)}
              className={cn(
                "caption-1 transition-surface shrink-0 rounded-full border px-3 py-1.5 active:scale-[0.97]",
                active
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              )}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {filteredRoutines.length === 0 ? (
        <EmptyState
          icon={<CalendarClock size={22} strokeWidth={1.75} />}
          title={state.routines.length === 0 ? "Build your daily routine" : "No routines on this filter"}
          description={
            state.routines.length === 0
              ? "Design weekday and weekend schedules that match your life. Nothing is preloaded without your choice."
              : "Add a routine for this day or switch filters to view all saved routines."
          }
          action={
            <button
              type="button"
              onClick={() => {
                setEditingRoutine(null);
                setFormOpen(true);
              }}
              className="button-sm transition-surface min-h-[42px] rounded-xl bg-[var(--accent)] px-4 py-2 text-white hover:bg-[var(--accent-hover)]"
            >
              Add routine
            </button>
          }
          secondaryAction={
            state.routines.length === 0 ? (
              <button
                type="button"
                onClick={() => setExamplesOpen(true)}
                className="button-sm transition-surface min-h-[42px] rounded-xl bg-[var(--bg-surface-subtle)] px-4 py-2 text-[var(--text-primary)]"
              >
                Example ideas
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {filteredRoutines.map((routine) => {
            const globalIdx = state.routines.findIndex((r) => r.id === routine.id);
            const isFirst = globalIdx === 0;
            const isLast = globalIdx === state.routines.length - 1;

            return (
              <div
                key={routine.id}
                draggable
                onDragStart={() => setDraggedId(routine.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropOn(routine.id)}
                onDragEnd={() => setDraggedId(null)}
                className={cn(
                  "surface-card transition-surface rounded-2xl p-4",
                  !routine.isActive && "opacity-60",
                  draggedId === routine.id && "border-[var(--accent)] opacity-70"
                )}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="mt-1 hidden cursor-grab text-[var(--text-tertiary)] sm:block"
                    aria-hidden="true"
                  >
                    <GripVertical size={18} strokeWidth={1.75} />
                  </div>

                  <CategoryBadge category={routine.category} size="sm" />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="title-4 line-clamp-2 break-words text-[var(--text-primary)]">
                          {routine.title}
                        </h3>
                        <p className="caption-4 font-numeric mt-0.5 text-[var(--text-secondary)]">
                          {formatTime12h(routine.startTime)}
                          {routine.durationMinutes ? ` · ${routine.durationMinutes} min` : ""}
                        </p>
                      </div>
                      <Toggle
                        checked={routine.isActive}
                        onChange={(checked) => updateRoutine({ ...routine, isActive: checked })}
                        label={`Toggle ${routine.title} active`}
                      />
                    </div>

                    {routine.description ? (
                      <p className="caption-5 mt-1 text-[var(--text-secondary)]">
                        {routine.description}
                      </p>
                    ) : null}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="caption-5 rounded-full bg-[var(--bg-surface-subtle)] px-2.5 py-0.5 text-[var(--text-secondary)]">
                          {formatRepeatSummary(routine)}
                        </span>
                        {routine.reminderEnabled ? (
                          <span className="caption-5 inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[var(--accent)]">
                            <Bell size={11} strokeWidth={2} />
                            {formatTime12h(routine.reminderTime || routine.startTime)}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveItem(routine.id, -1)}
                          disabled={isFirst}
                          aria-label={`Move ${routine.title} up`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] disabled:opacity-30"
                        >
                          <ArrowUp size={15} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItem(routine.id, 1)}
                          disabled={isLast}
                          aria-label={`Move ${routine.title} down`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] disabled:opacity-30"
                        >
                          <ArrowDown size={15} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRoutine(routine);
                            setFormOpen(true);
                          }}
                          aria-label={`Edit ${routine.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
                        >
                          <Pencil size={15} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(routine)}
                          aria-label={`Delete ${routine.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                        >
                          <Trash2 size={15} strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <RoutineFormSheet
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete routine?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.title}" from future schedules. Past days in your calendar history remain unchanged.`
            : ""
        }
        confirmLabel="Delete routine"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          await removeRoutine(deleteTarget.id);
          setDeleteTarget(null);
          showToast("Routine deleted");
        }}
      />

      <BottomSheet
        open={examplesOpen}
        onClose={() => setExamplesOpen(false)}
        title="Example routines"
        subtitle="Cherry pick any items to add to your routine builder."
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
                  "transition-surface flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left",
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
        <div className="mt-5 flex items-center justify-between">
          <span className="caption-2 text-[var(--text-secondary)]">
            {selectedExamples.length} selected
          </span>
          <button
            type="button"
            disabled={selectedExamples.length === 0}
            onClick={handleAddExamples}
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
