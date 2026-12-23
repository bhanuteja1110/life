"use client";

import React, { useEffect, useState } from "react";
import type { RepeatType, RoutineCategory, RoutineItem, Weekday } from "@/types";
import { ROUTINE_CATEGORIES, WEEKDAYS } from "@/lib/constants";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Toggle } from "@/components/ui/Toggle";
import { cn } from "@/lib/cn";

interface RoutineFormSheetProps {
  open: boolean;
  onClose: () => void;
  initial?: RoutineItem | null;
  onSave: (
    data: Omit<RoutineItem, "id" | "order" | "createdAt" | "updatedAt">,
    existing?: RoutineItem
  ) => Promise<void>;
}

const REPEAT_OPTIONS: Array<{ value: RepeatType; label: string }> = [
  { value: "daily", label: "Every day" },
  { value: "weekdays", label: "Weekdays" },
  { value: "weekends", label: "Weekends" },
  { value: "custom", label: "Custom" },
];

export function RoutineFormSheet({
  open,
  onClose,
  initial,
  onSave,
}: RoutineFormSheetProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<RoutineCategory>("morning");
  const [startTime, setStartTime] = useState("07:00");
  const [durationStr, setDurationStr] = useState("15");
  const [repeatType, setRepeatType] = useState<RepeatType>("daily");
  const [customDays, setCustomDays] = useState<Weekday[]>([1, 2, 3, 4, 5]);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState("07:00");
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setTitle(initial.title);
      setDescription(initial.description ?? "");
      setCategory(initial.category);
      setStartTime(initial.startTime);
      setDurationStr(initial.durationMinutes ? String(initial.durationMinutes) : "");
      setRepeatType(initial.repeatType);
      setCustomDays(initial.customDays.length > 0 ? initial.customDays : [1, 2, 3, 4, 5]);
      setReminderEnabled(initial.reminderEnabled);
      setReminderTime(initial.reminderTime ?? initial.startTime);
      setIsActive(initial.isActive);
    } else {
      setTitle("");
      setDescription("");
      setCategory("morning");
      setStartTime("07:00");
      setDurationStr("15");
      setRepeatType("daily");
      setCustomDays([1, 2, 3, 4, 5]);
      setReminderEnabled(false);
      setReminderTime("07:00");
      setIsActive(true);
    }
    setError(null);
  }, [open, initial]);

  const toggleDay = (day: Weekday) => {
    setCustomDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Enter a name for this routine activity.");
      return;
    }
    if (repeatType === "custom" && customDays.length === 0) {
      setError("Select at least one weekday for a custom schedule.");
      return;
    }
    const parsedDur = durationStr.trim() ? Number(durationStr) : undefined;
    if (parsedDur !== undefined && (!Number.isFinite(parsedDur) || parsedDur <= 0 || parsedDur > 720)) {
      setError("Duration must be between 1 and 720 minutes.");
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
          startTime,
          durationMinutes: parsedDur ? Math.round(parsedDur) : undefined,
          repeatType,
          customDays: repeatType === "custom" ? customDays : [0, 1, 2, 3, 4, 5, 6],
          reminderEnabled,
          reminderTime: reminderEnabled ? reminderTime || startTime : undefined,
          isActive,
        },
        initial ?? undefined
      );
      onClose();
    } catch {
      setError("Unable to save this routine. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={initial ? "Edit routine" : "New routine"}
      subtitle="Customize your schedule for any day of the week."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div className="caption-1 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-[var(--danger)]">
            {error}
          </div>
        ) : null}

        <div>
          <label htmlFor="routine-title" className="title-4 mb-1.5 block text-[var(--text-primary)]">
            Activity name
          </label>
          <input
            id="routine-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Morning walk, Read, Drink water"
            className="body-3 min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
            autoFocus
          />
        </div>

        <div>
          <label htmlFor="routine-desc" className="title-4 mb-1.5 block text-[var(--text-primary)]">
            Description (optional)
          </label>
          <input
            id="routine-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief note or intention"
            className="body-3 min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="routine-time" className="title-4 mb-1.5 block text-[var(--text-primary)]">
              Start time
            </label>
            <input
              id="routine-time"
              type="time"
              value={startTime}
              onChange={(e) => {
                setStartTime(e.target.value);
                if (!reminderEnabled) setReminderTime(e.target.value);
              }}
              className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
              required
            />
          </div>
          <div>
            <label htmlFor="routine-dur" className="title-4 mb-1.5 block text-[var(--text-primary)]">
              Duration (min)
            </label>
            <input
              id="routine-dur"
              type="number"
              inputMode="numeric"
              min={1}
              max={720}
              value={durationStr}
              onChange={(e) => setDurationStr(e.target.value)}
              placeholder="Optional"
              className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
            />
          </div>
        </div>

        <div>
          <span className="title-4 mb-2 block text-[var(--text-primary)]">Category</span>
          <div className="grid grid-cols-2 gap-2">
            {ROUTINE_CATEGORIES.map((cat) => {
              const selected = category === cat.value;
              return (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategory(cat.value)}
                  className={cn(
                    "caption-1 transition-surface flex min-h-[40px] min-w-0 items-center gap-1.5 rounded-xl border px-2.5 py-2 text-left active:scale-[0.98] max-[359px]:text-xs min-[375px]:gap-2 min-[375px]:px-3",
                    selected
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  )}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: cat.dotColor }}
                  />
                  <span className="truncate">{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="title-4 mb-2 block text-[var(--text-primary)]">Repeat schedule</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {REPEAT_OPTIONS.map((opt) => {
              const selected = repeatType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRepeatType(opt.value)}
                  className={cn(
                    "button-sm transition-surface min-h-[40px] rounded-xl border px-3 py-2 active:scale-[0.98]",
                    selected
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {repeatType === "custom" ? (
            <div className="mt-3 grid grid-cols-7 gap-1 min-[375px]:gap-1.5">
              {WEEKDAYS.map((wd) => {
                const active = customDays.includes(wd.value);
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
        </div>

        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="title-4 text-[var(--text-primary)]">Reminder</p>
              <p className="caption-5 text-[var(--text-secondary)]">
                Sends via push notification when enabled, or in app while open
              </p>
            </div>
            <Toggle
              checked={reminderEnabled}
              onChange={setReminderEnabled}
              label="Enable reminder"
            />
          </div>

          {reminderEnabled ? (
            <div className="pt-1">
              <label htmlFor="routine-rem-time" className="caption-4 mb-1 block text-[var(--text-secondary)]">
                Reminder time
              </label>
              <input
                id="routine-rem-time"
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-[var(--text-primary)]"
              />
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
            <div>
              <p className="title-4 text-[var(--text-primary)]">Active</p>
              <p className="caption-5 text-[var(--text-secondary)]">
                Inactive routines stay saved without appearing today
              </p>
            </div>
            <Toggle checked={isActive} onChange={setIsActive} label="Routine active status" />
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
            {saving ? "Saving..." : initial ? "Save changes" : "Add routine"}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
}
