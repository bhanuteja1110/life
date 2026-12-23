"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CheckSquare,
  Droplets,
  Footprints,
  Moon,
  Repeat,
  Wind,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { WATER_QUICK_AMOUNTS } from "@/lib/constants";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { RoutineFormSheet } from "@/components/forms/RoutineFormSheet";
import { TaskFormSheet } from "@/components/forms/TaskFormSheet";
import { HabitFormSheet } from "@/components/forms/HabitFormSheet";
import { ActivityFormSheet } from "@/components/forms/ActivityFormSheet";
import { SleepFormSheet } from "@/components/forms/SleepFormSheet";

type ActiveModal = null | "routine" | "task" | "habit" | "activity" | "sleep";

export function QuickAddSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const {
    state,
    todayKey,
    addWater,
    addRoutine,
    addTask,
    addHabit,
    addActivity,
    addSleep,
    showToast,
  } = useApp();

  const [modal, setModal] = useState<ActiveModal>(null);

  const openModal = (target: ActiveModal) => {
    onClose();
    setModal(target);
  };

  const handleQuickWater = async (amount: number) => {
    await addWater(amount, todayKey);
    showToast(`Added ${amount} ml of water`, "success");
    onClose();
  };

  return (
    <>
      <BottomSheet
        open={open}
        onClose={onClose}
        title="Quick add"
        subtitle="Record an entry or create something new."
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
            <div className="mb-3 flex items-center gap-2">
              <Droplets size={18} strokeWidth={1.75} className="text-[var(--water)]" />
              <span className="title-4 text-[var(--text-primary)]">Quick hydration</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {WATER_QUICK_AMOUNTS.map((ml) => (
                <button
                  key={ml}
                  type="button"
                  onClick={() => handleQuickWater(ml)}
                  className="button-sm font-numeric transition-surface min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[var(--water)] hover:bg-[var(--water-soft)] active:scale-[0.98]"
                >
                  +{ml} ml
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => openModal("routine")}
              className="surface-card transition-surface flex flex-col items-start gap-2 rounded-2xl p-4 text-left hover:bg-[var(--bg-surface-subtle)] active:scale-[0.98]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <CalendarClock size={18} strokeWidth={1.75} />
              </span>
              <div>
                <p className="title-4 text-[var(--text-primary)]">Routine</p>
                <p className="caption-5 text-[var(--text-secondary)]">Scheduled activity</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => openModal("task")}
              className="surface-card transition-surface flex flex-col items-start gap-2 rounded-2xl p-4 text-left hover:bg-[var(--bg-surface-subtle)] active:scale-[0.98]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
                <CheckSquare size={18} strokeWidth={1.75} />
              </span>
              <div>
                <p className="title-4 text-[var(--text-primary)]">Task</p>
                <p className="caption-5 text-[var(--text-secondary)]">Study, work, personal</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => openModal("habit")}
              className="surface-card transition-surface flex flex-col items-start gap-2 rounded-2xl p-4 text-left hover:bg-[var(--bg-surface-subtle)] active:scale-[0.98]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--activity-soft)] text-[var(--activity)]">
                <Repeat size={18} strokeWidth={1.75} />
              </span>
              <div>
                <p className="title-4 text-[var(--text-primary)]">Habit</p>
                <p className="caption-5 text-[var(--text-secondary)]">Recurring tracker</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => openModal("activity")}
              className="surface-card transition-surface flex flex-col items-start gap-2 rounded-2xl p-4 text-left hover:bg-[var(--bg-surface-subtle)] active:scale-[0.98]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--activity-soft)] text-[var(--activity)]">
                <Footprints size={18} strokeWidth={1.75} />
              </span>
              <div>
                <p className="title-4 text-[var(--text-primary)]">Walk or exercise</p>
                <p className="caption-5 text-[var(--text-secondary)]">Manual activity log</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                router.push("/activity?tab=meditation");
              }}
              className="surface-card transition-surface flex flex-col items-start gap-2 rounded-2xl p-4 text-left hover:bg-[var(--bg-surface-subtle)] active:scale-[0.98]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--meditation-soft)] text-[var(--meditation)]">
                <Wind size={18} strokeWidth={1.75} />
              </span>
              <div>
                <p className="title-4 text-[var(--text-primary)]">Meditation</p>
                <p className="caption-5 text-[var(--text-secondary)]">Open focus timer</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => openModal("sleep")}
              className="surface-card transition-surface flex flex-col items-start gap-2 rounded-2xl p-4 text-left hover:bg-[var(--bg-surface-subtle)] active:scale-[0.98]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--sleep-soft)] text-[var(--sleep)]">
                <Moon size={18} strokeWidth={1.75} />
              </span>
              <div>
                <p className="title-4 text-[var(--text-primary)]">Sleep log</p>
                <p className="caption-5 text-[var(--text-secondary)]">Bedtime and wake up</p>
              </div>
            </button>
          </div>
        </div>
      </BottomSheet>

      <RoutineFormSheet
        open={modal === "routine"}
        onClose={() => setModal(null)}
        onSave={async (data) => {
          await addRoutine(data);
          showToast("Routine added", "success");
        }}
      />

      <TaskFormSheet
        open={modal === "task"}
        onClose={() => setModal(null)}
        defaultDateKey={todayKey}
        onSave={async (data) => {
          await addTask(data);
          showToast("Task added", "success");
        }}
      />

      <HabitFormSheet
        open={modal === "habit"}
        onClose={() => setModal(null)}
        onSave={async (data) => {
          await addHabit(data);
          showToast("Habit created", "success");
        }}
      />

      <ActivityFormSheet
        open={modal === "activity"}
        onClose={() => setModal(null)}
        defaultDateKey={todayKey}
        onSave={async (data) => {
          await addActivity(data);
          showToast("Activity recorded", "success");
        }}
      />

      <SleepFormSheet
        open={modal === "sleep"}
        onClose={() => setModal(null)}
        defaultDateKey={todayKey}
        defaultBedtime={state.settings.bedtimeTarget}
        defaultWakeTime={state.settings.wakeUpTarget}
        onSave={async (data) => {
          await addSleep(data);
          showToast("Sleep logged", "success");
        }}
      />
    </>
  );
}
