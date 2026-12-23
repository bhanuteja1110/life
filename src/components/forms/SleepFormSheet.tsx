"use client";

import React, { useEffect, useState } from "react";
import type { DateKey, SleepEntry } from "@/types";
import { calculateSleepDuration, formatDurationMinutes } from "@/lib/date";
import { BottomSheet } from "@/components/ui/BottomSheet";

interface SleepFormSheetProps {
  open: boolean;
  onClose: () => void;
  defaultDateKey: DateKey;
  defaultBedtime?: string;
  defaultWakeTime?: string;
  initial?: SleepEntry | null;
  onSave: (
    data: { dateKey: DateKey; bedtime: string; wakeTime: string; notes?: string },
    existing?: SleepEntry
  ) => Promise<void>;
}

export function SleepFormSheet({
  open,
  onClose,
  defaultDateKey,
  defaultBedtime = "22:30",
  defaultWakeTime = "06:30",
  initial,
  onSave,
}: SleepFormSheetProps) {
  const [dateKey, setDateKey] = useState<DateKey>(defaultDateKey);
  const [bedtime, setBedtime] = useState(defaultBedtime);
  const [wakeTime, setWakeTime] = useState(defaultWakeTime);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setDateKey(initial.dateKey);
      setBedtime(initial.bedtime);
      setWakeTime(initial.wakeTime);
      setNotes(initial.notes ?? "");
    } else {
      setDateKey(defaultDateKey);
      setBedtime(defaultBedtime);
      setWakeTime(defaultWakeTime);
      setNotes("");
    }
    setError(null);
  }, [open, initial, defaultDateKey, defaultBedtime, defaultWakeTime]);

  const preview = calculateSleepDuration(bedtime, wakeTime);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preview.durationMinutes <= 0) {
      setError("Bedtime and wake up time must be different.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          dateKey,
          bedtime,
          wakeTime,
          notes: notes.trim() || undefined,
        },
        initial ?? undefined
      );
      onClose();
    } catch {
      setError("Unable to save sleep record. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={initial ? "Edit sleep log" : "Log sleep"}
      subtitle="Recorded under the morning date you woke up."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div className="caption-1 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-[var(--danger)]">
            {error}
          </div>
        ) : null}

        <div>
          <label htmlFor="sleep-date" className="title-4 mb-1.5 block text-[var(--text-primary)]">
            Wake up date
          </label>
          <input
            id="sleep-date"
            type="date"
            value={dateKey}
            onChange={(e) => setDateKey(e.target.value)}
            className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="sleep-bed" className="title-4 mb-1.5 block text-[var(--text-primary)]">
              Bedtime
            </label>
            <input
              id="sleep-bed"
              type="time"
              value={bedtime}
              onChange={(e) => setBedtime(e.target.value)}
              className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
              required
            />
          </div>
          <div>
            <label htmlFor="sleep-wake" className="title-4 mb-1.5 block text-[var(--text-primary)]">
              Wake up time
            </label>
            <input
              id="sleep-wake"
              type="time"
              value={wakeTime}
              onChange={(e) => setWakeTime(e.target.value)}
              className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
              required
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--sleep-soft)] px-4 py-3">
          <div>
            <p className="caption-4 text-[var(--text-secondary)]">Calculated duration</p>
            <p className="heading-6 font-numeric text-[var(--sleep)]">
              {formatDurationMinutes(preview.durationMinutes)}
            </p>
          </div>
          {preview.crossedMidnight ? (
            <span className="caption-3 rounded-full bg-[var(--bg-surface)] px-3 py-1 text-[var(--text-secondary)]">
              Crosses midnight
            </span>
          ) : (
            <span className="caption-3 rounded-full bg-[var(--bg-surface)] px-3 py-1 text-[var(--text-secondary)]">
              Same day
            </span>
          )}
        </div>

        <div>
          <label htmlFor="sleep-notes" className="title-4 mb-1.5 block text-[var(--text-primary)]">
            Sleep notes (optional)
          </label>
          <textarea
            id="sleep-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="How rested you felt, late meal, room temperature"
            className="body-3 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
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
            {saving ? "Saving..." : initial ? "Save changes" : "Save sleep"}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
}
