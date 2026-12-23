"use client";

import React, { useEffect, useState } from "react";
import type { Habit, HabitFrequency, RoutineCategory, Weekday } from "@/types";
import { ROUTINE_CATEGORIES, WEEKDAYS } from "@/lib/constants";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { cn } from "@/lib/cn";

interface HabitFormSheetProps {
  open: boolean;
  onClose: () => void;
  initial?: Habit | null;
  onSave: (
    data: Omit<Habit, "id" | "createdAt" | "updatedAt">,
    existing?: Habit
  ) => Promise<void>;
}

const FREQ_OPTIONS: Array<{ value: HabitFrequency; label: string; hint: string }> = [
  { value: "daily", label: "Daily", hint: "Every day" },
  { value: "weekdays", label: "Selected days", hint: "Specific weekdays" },
  { value: "weekly_target", label: "Weekly target", hint: "Flexible days per week" },
];

export function HabitFormSheet({ open, onClose, initial, onSave }: HabitFormSheetProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<RoutineCategory>("health");
  const [frequency, setFrequency] = useState<HabitFrequency>("daily");
  const [selectedDays, setSelectedDays] = useState<Weekday[]>([1, 2, 3, 4, 5]);
  const [weeklyTarget, setWeeklyTarget] = useState(5);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setTitle(initial.title);
      setDescription(initial.description ?? "");
      setCategory(initial.category);
      setFrequency(initial.frequency);
      setSelectedDays(initial.selectedDays.length ? initial.selectedDays : [1, 2, 3, 4, 5]);
      setWeeklyTarget(initial.weeklyTarget || 5);
    } else {
      setTitle("");
      setDescription("");
      setCategory("health");
      setFrequency("daily");
      setSelectedDays([1, 2, 3, 4, 5]);
      setWeeklyTarget(5);
    }
    setError(null);
  }, [open, initial]);

  const toggleDay = (d: Weekday) => {
    setSelectedDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Enter a habit name.");
      return;
    }
    if (frequency === "weekdays" && selectedDays.length === 0) {
      setError("Select at least one weekday.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          title: trimmed,
          description: description.trim() || undefined,
          category,
          frequency,
          selectedDays: frequency === "weekdays" ? selectedDays : [0, 1, 2, 3, 4, 5, 6],
          weeklyTarget: frequency === "weekly_target" ? weeklyTarget : frequency === "daily" ? 7 : selectedDays.length,
          isActive: initial ? initial.isActive : true,
        },
        initial ?? undefined
      );
      onClose();
    } catch {
      setError("Could not save habit. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={initial ? "Edit habit" : "New habit"}
      subtitle="Build steady consistency at your own pace."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div className="caption-1 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-[var(--danger)]">
            {error}
          </div>
        ) : null}

        <div>
          <label htmlFor="habit-title" className="title-4 mb-1.5 block text-[var(--text-primary)]">
            Habit name
          </label>
          <input
            id="habit-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Read 10 pages, Wake up at 6 AM, Meditate"
            className="body-3 min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
            autoFocus
          />
        </div>

        <div>
          <label htmlFor="habit-desc" className="title-4 mb-1.5 block text-[var(--text-primary)]">
            Note (optional)
          </label>
          <input
            id="habit-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What counts as complete"
            className="body-3 min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
          />
        </div>

        <div>
          <span className="title-4 mb-2 block text-[var(--text-primary)]">Frequency</span>
          <div className="space-y-2">
            {FREQ_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFrequency(opt.value)}
                className={cn(
                  "transition-surface flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left active:scale-[0.99]",
                  frequency === opt.value
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]"
                )}
              >
                <span className="title-4 text-[var(--text-primary)]">{opt.label}</span>
                <span className="caption-4 text-[var(--text-secondary)]">{opt.hint}</span>
              </button>
            ))}
          </div>

          {frequency === "weekdays" ? (
            <div className="mt-3 grid grid-cols-7 gap-1 min-[375px]:gap-1.5">
              {WEEKDAYS.map((wd) => {
                const active = selectedDays.includes(wd.value);
                return (
                  <button
                    key={wd.value}
                    type="button"
                    onClick={() => toggleDay(wd.value)}
                    aria-pressed={active}
                    aria-label={wd.full}
                    className={cn(
                      "button-sm transition-surface mx-auto flex aspect-square w-full max-w-[40px] items-center justify-center rounded-full border active:scale-[0.96]",
                      active
                        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
                    )}
                  >
                    {wd.letter}
                  </button>
                );
              })}
            </div>
          ) : null}

          {frequency === "weekly_target" ? (
            <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3">
              <div className="flex items-center justify-between">
                <span className="caption-1 text-[var(--text-secondary)]">Days per week</span>
                <span className="body-4 font-numeric text-[var(--text-primary)]">
                  {weeklyTarget} {weeklyTarget === 1 ? "day" : "days"}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setWeeklyTarget(n)}
                    className={cn(
                      "button-sm font-numeric transition-surface flex h-9 flex-1 items-center justify-center rounded-lg border active:scale-[0.96]",
                      weeklyTarget === n
                        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <div>
          <span className="title-4 mb-2 block text-[var(--text-primary)]">Category</span>
          <div className="grid grid-cols-2 gap-2">
            {ROUTINE_CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => setCategory(cat.value)}
                className={cn(
                  "caption-1 transition-surface flex min-h-[38px] min-w-0 items-center gap-1.5 rounded-xl border px-2.5 py-2 text-left active:scale-[0.98] max-[359px]:text-xs min-[375px]:gap-2 min-[375px]:px-3",
                  category === cat.value
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
                )}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: cat.dotColor }}
                />
                <span className="truncate">{cat.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="button-sm transition-surface min-h-[44px] rounded-xl bg-[var(--bg-surface-subtle)] px-4 py-2 text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] active:scale-[0.98]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="button-sm transition-surface min-h-[44px] rounded-xl bg-[var(--accent)] px-5 py-2 text-white hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:opacity-50"
          >
            {saving ? "Saving..." : initial ? "Save changes" : "Create habit"}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
}
