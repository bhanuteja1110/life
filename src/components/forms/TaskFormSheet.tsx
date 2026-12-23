"use client";

import React, { useEffect, useState } from "react";
import type { DateKey, PersonalTask, TaskCategory, TaskPriority } from "@/types";
import { TASK_CATEGORIES, TASK_PRIORITIES } from "@/lib/constants";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { cn } from "@/lib/cn";

interface TaskFormSheetProps {
  open: boolean;
  onClose: () => void;
  defaultDateKey: DateKey;
  initial?: PersonalTask | null;
  onSave: (
    data: Omit<PersonalTask, "id" | "completed" | "createdAt">,
    existing?: PersonalTask
  ) => Promise<void>;
}

export function TaskFormSheet({
  open,
  onClose,
  defaultDateKey,
  initial,
  onSave,
}: TaskFormSheetProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<TaskCategory>("personal");
  const [dateKey, setDateKey] = useState<DateKey>(defaultDateKey);
  const [time, setTime] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setTitle(initial.title);
      setDescription(initial.description ?? "");
      setCategory(initial.category);
      setDateKey(initial.dateKey);
      setTime(initial.time ?? "");
      setPriority(initial.priority);
    } else {
      setTitle("");
      setDescription("");
      setCategory("personal");
      setDateKey(defaultDateKey);
      setTime("");
      setPriority("medium");
    }
    setError(null);
  }, [open, initial, defaultDateKey]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Enter a task title.");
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
          dateKey,
          time: time || undefined,
          priority,
        },
        initial ?? undefined
      );
      onClose();
    } catch {
      setError("Could not save task. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={initial ? "Edit task" : "New task"}
      subtitle="Keep one off study, work, and personal items separate from recurring habits."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div className="caption-1 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-[var(--danger)]">
            {error}
          </div>
        ) : null}

        <div>
          <label htmlFor="task-title" className="title-4 mb-1.5 block text-[var(--text-primary)]">
            Title
          </label>
          <input
            id="task-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Prepare presentation notes, Finish chapter 4"
            className="body-3 min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
            autoFocus
          />
        </div>

        <div>
          <label htmlFor="task-desc" className="title-4 mb-1.5 block text-[var(--text-primary)]">
            Notes (optional)
          </label>
          <textarea
            id="task-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add context or details"
            className="body-3 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
          />
        </div>

        <div>
          <span className="title-4 mb-2 block text-[var(--text-primary)]">Category</span>
          <div className="grid grid-cols-2 gap-2">
            {TASK_CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => setCategory(cat.value)}
                className={cn(
                  "button-sm transition-surface min-h-[40px] rounded-xl border px-3 py-2 active:scale-[0.98]",
                  category === cat.value
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="task-date" className="title-4 mb-1.5 block text-[var(--text-primary)]">
              Date
            </label>
            <input
              id="task-date"
              type="date"
              value={dateKey}
              onChange={(e) => setDateKey(e.target.value)}
              className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
              required
            />
          </div>
          <div>
            <label htmlFor="task-time" className="title-4 mb-1.5 block text-[var(--text-primary)]">
              Time (optional)
            </label>
            <input
              id="task-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div>
          <span className="title-4 mb-2 block text-[var(--text-primary)]">Priority</span>
          <div className="grid grid-cols-3 gap-2">
            {TASK_PRIORITIES.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPriority(p.value)}
                className={cn(
                  "button-sm transition-surface min-h-[40px] rounded-xl border px-3 py-2 active:scale-[0.98]",
                  priority === p.value
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
                )}
              >
                {p.label}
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
            {saving ? "Saving..." : initial ? "Save changes" : "Add task"}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
}
