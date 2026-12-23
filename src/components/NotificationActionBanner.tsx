"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Bell, Check, Droplets, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { isRoutineScheduledForDate } from "@/lib/date";

interface DeepLinkContext {
  title: string;
  category: string;
  entityType: string | null;
  entityId: string | null;
}

export function NotificationActionBanner() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const {
    state,
    todayKey,
    setRoutineStatus,
    toggleHabitForDate,
    addWater,
    toggleTask,
    showToast,
  } = useApp();

  const [prompt, setPrompt] = useState<DeepLinkContext | null>(null);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (searchParams.get("fromNotification") !== "1") return;
    setPrompt({
      title: searchParams.get("title") || "Scheduled reminder",
      category: searchParams.get("category") || "custom",
      entityType: searchParams.get("entityType"),
      entityId: searchParams.get("entityId"),
    });
    setCompleted(false);
  }, [searchParams]);

  if (!prompt) return null;

  const dismiss = () => {
    setPrompt(null);
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("fromNotification");
    nextParams.delete("category");
    nextParams.delete("entityType");
    nextParams.delete("entityId");
    nextParams.delete("title");
    const qs = nextParams.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  // Resolve matching local routine, habit, or task for 1-tap completion
  const matchedRoutine =
    prompt.entityType === "routine" && prompt.entityId
      ? state.routines.find((r) => r.id === prompt.entityId)
      : state.routines.find(
          (r) =>
            isRoutineScheduledForDate(r, todayKey) &&
            r.title.toLowerCase() === prompt.title.toLowerCase()
        );

  const matchedHabit =
    prompt.entityType === "habit" && prompt.entityId
      ? state.habits.find((h) => h.id === prompt.entityId)
      : state.habits.find((h) => h.title.toLowerCase() === prompt.title.toLowerCase());

  const matchedTask =
    prompt.entityType === "task"
      ? state.tasks.find(
          (t) =>
            t.dateKey === todayKey &&
            !t.completed &&
            t.title.toLowerCase().includes(prompt.title.toLowerCase())
        )
      : undefined;

  const handleQuickAction = async () => {
    if (matchedRoutine) {
      await setRoutineStatus(
        {
          id: matchedRoutine.id,
          title: matchedRoutine.title,
          category: matchedRoutine.category,
          startTime: matchedRoutine.startTime,
          durationMinutes: matchedRoutine.durationMinutes,
        },
        todayKey,
        "completed"
      );
      setCompleted(true);
      showToast(`Completed "${matchedRoutine.title}"`, "success");
      setTimeout(dismiss, 1100);
      return;
    }

    if (matchedHabit) {
      const alreadyDone = state.habitLogs.some(
        (l) => l.habitId === matchedHabit.id && l.dateKey === todayKey && l.completed
      );
      if (!alreadyDone) {
        await toggleHabitForDate(matchedHabit, todayKey);
      }
      setCompleted(true);
      showToast(`Completed "${matchedHabit.title}"`, "success");
      setTimeout(dismiss, 1100);
      return;
    }

    if (matchedTask) {
      await toggleTask(matchedTask.id);
      setCompleted(true);
      showToast(`Completed "${matchedTask.title}"`, "success");
      setTimeout(dismiss, 1100);
      return;
    }

    if (prompt.category === "water") {
      await addWater(250, todayKey);
      setCompleted(true);
      showToast("Logged 250 ml of water", "success");
      setTimeout(dismiss, 1100);
      return;
    }

    setCompleted(true);
    setTimeout(dismiss, 500);
  };

  let actionLabel = "Mark done";
  if (matchedRoutine) actionLabel = "Mark completed";
  else if (matchedHabit) actionLabel = "Complete habit";
  else if (matchedTask) actionLabel = "Complete task";
  else if (prompt.category === "water") actionLabel = "+250 ml water";

  return (
    <div className="px-safe pt-3">
      <div className="surface-elevated animate-sheet-up rounded-2xl border-[var(--accent)] p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              {prompt.category === "water" ? (
                <Droplets size={18} strokeWidth={1.75} />
              ) : (
                <Bell size={18} strokeWidth={1.75} />
              )}
            </span>
            <div className="min-w-0">
              <p className="caption-4 text-[var(--accent)]">From notification</p>
              <p className="title-4 text-[var(--text-primary)]">{prompt.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss notification prompt"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
          >
            <X size={15} strokeWidth={1.75} />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={dismiss}
            className="button-xsm min-h-[36px] rounded-xl bg-[var(--bg-surface-subtle)] px-3 py-1.5 text-[var(--text-secondary)]"
          >
            Dismiss
          </button>
          <button
            type="button"
            onClick={handleQuickAction}
            disabled={completed}
            className="button-xsm transition-surface inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-white hover:bg-[var(--accent-hover)] active:scale-[0.97]"
          >
            <Check size={14} strokeWidth={2.4} />
            <span>{completed ? "Completed" : actionLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
