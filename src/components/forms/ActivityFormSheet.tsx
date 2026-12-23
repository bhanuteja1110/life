"use client";

import React, { useEffect, useState } from "react";
import type { ActivityEntry, DateKey, WorkoutType } from "@/types";
import { WORKOUT_TYPES } from "@/lib/constants";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { cn } from "@/lib/cn";

interface ActivityFormSheetProps {
  open: boolean;
  onClose: () => void;
  defaultDateKey: DateKey;
  initial?: ActivityEntry | null;
  onSave: (
    data: Omit<ActivityEntry, "id" | "createdAt">,
    existing?: ActivityEntry
  ) => Promise<void>;
}

export function ActivityFormSheet({
  open,
  onClose,
  defaultDateKey,
  initial,
  onSave,
}: ActivityFormSheetProps) {
  const [kind, setKind] = useState<"walking" | "exercise">("walking");
  const [workoutType, setWorkoutType] = useState<WorkoutType>("walk");
  const [name, setName] = useState("");
  const [durationStr, setDurationStr] = useState("30");
  const [distanceStr, setDistanceStr] = useState("");
  const [stepsStr, setStepsStr] = useState("");
  const [dateKey, setDateKey] = useState<DateKey>(defaultDateKey);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setKind(initial.kind);
      setWorkoutType(initial.workoutType);
      setName(initial.name);
      setDurationStr(String(initial.durationMinutes));
      setDistanceStr(initial.distanceKm !== undefined ? String(initial.distanceKm) : "");
      setStepsStr(initial.steps !== undefined ? String(initial.steps) : "");
      setDateKey(initial.dateKey);
      setNotes(initial.notes ?? "");
    } else {
      setKind("walking");
      setWorkoutType("walk");
      setName("");
      setDurationStr("30");
      setDistanceStr("");
      setStepsStr("");
      setDateKey(defaultDateKey);
      setNotes("");
    }
    setError(null);
  }, [open, initial, defaultDateKey]);

  const filteredWorkoutTypes = WORKOUT_TYPES.filter((w) => w.kind === kind);

  const handleKindChange = (nextKind: "walking" | "exercise") => {
    setKind(nextKind);
    const first = WORKOUT_TYPES.find((w) => w.kind === nextKind);
    if (first) setWorkoutType(first.value);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const duration = Number(durationStr);
    if (!Number.isFinite(duration) || duration <= 0 || duration > 1440) {
      setError("Enter a valid duration in minutes.");
      return;
    }

    const distanceKm = distanceStr.trim() ? Number(distanceStr) : undefined;
    if (distanceKm !== undefined && (!Number.isFinite(distanceKm) || distanceKm < 0)) {
      setError("Distance must be a positive number.");
      return;
    }

    const steps = stepsStr.trim() ? Math.round(Number(stepsStr)) : undefined;
    if (steps !== undefined && (!Number.isFinite(steps) || steps < 0)) {
      setError("Steps must be a positive whole number.");
      return;
    }

    const defaultLabel =
      WORKOUT_TYPES.find((w) => w.value === workoutType)?.label ??
      (kind === "walking" ? "Walk" : "Workout");

    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          dateKey,
          name: name.trim() || defaultLabel,
          kind,
          workoutType,
          durationMinutes: Math.round(duration),
          distanceKm,
          steps,
          notes: notes.trim() || undefined,
        },
        initial ?? undefined
      );
      onClose();
    } catch {
      setError("Unable to save activity. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={initial ? "Edit activity" : "Log movement"}
      subtitle="Manual entry for walks, runs, and workouts."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div className="caption-1 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-[var(--danger)]">
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleKindChange("walking")}
            className={cn(
              "button-sm transition-surface min-h-[44px] rounded-xl border px-3 py-2 active:scale-[0.98]",
              kind === "walking"
                ? "border-[var(--activity)] bg-[var(--activity-soft)] text-[var(--activity)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
            )}
          >
            Walking
          </button>
          <button
            type="button"
            onClick={() => handleKindChange("exercise")}
            className={cn(
              "button-sm transition-surface min-h-[44px] rounded-xl border px-3 py-2 active:scale-[0.98]",
              kind === "exercise"
                ? "border-[var(--activity)] bg-[var(--activity-soft)] text-[var(--activity)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
            )}
          >
            Exercise
          </button>
        </div>

        <div>
          <span className="title-4 mb-2 block text-[var(--text-primary)]">Workout type</span>
          <div className="flex flex-wrap gap-2">
            {filteredWorkoutTypes.map((wt) => (
              <button
                key={wt.value}
                type="button"
                onClick={() => setWorkoutType(wt.value)}
                className={cn(
                  "caption-1 transition-surface min-h-[36px] rounded-xl border px-3 py-1.5 active:scale-[0.98]",
                  workoutType === wt.value
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
                )}
              >
                {wt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="act-name" className="title-4 mb-1.5 block text-[var(--text-primary)]">
            Activity name
          </label>
          <input
            id="act-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={kind === "walking" ? "Morning park walk" : "Upper body strength"}
            className="body-3 min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="act-duration" className="title-4 mb-1.5 block text-[var(--text-primary)]">
              Duration (min)
            </label>
            <input
              id="act-duration"
              type="number"
              inputMode="numeric"
              min={1}
              max={1440}
              value={durationStr}
              onChange={(e) => setDurationStr(e.target.value)}
              className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
              required
            />
          </div>
          <div className="min-w-0">
            <label htmlFor="act-date" className="title-4 mb-1.5 block text-[var(--text-primary)]">
              Activity date
            </label>
            <input
              id="act-date"
              type="date"
              value={dateKey}
              onChange={(e) => setDateKey(e.target.value)}
              className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="act-distance" className="title-4 mb-1.5 block text-[var(--text-primary)]">
              Distance (km)
            </label>
            <input
              id="act-distance"
              type="number"
              inputMode="decimal"
              step="0.1"
              min={0}
              value={distanceStr}
              onChange={(e) => setDistanceStr(e.target.value)}
              placeholder="Optional"
              className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
            />
          </div>
          <div>
            <label htmlFor="act-steps" className="title-4 mb-1.5 block text-[var(--text-primary)]">
              Steps (manual)
            </label>
            <input
              id="act-steps"
              type="number"
              inputMode="numeric"
              min={0}
              value={stepsStr}
              onChange={(e) => setStepsStr(e.target.value)}
              placeholder="Optional"
              className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="act-notes" className="title-4 mb-1.5 block text-[var(--text-primary)]">
            Notes (optional)
          </label>
          <input
            id="act-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Route, energy level, or focus"
            className="body-3 min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
          />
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
            {saving ? "Saving..." : initial ? "Save changes" : "Save activity"}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
}
