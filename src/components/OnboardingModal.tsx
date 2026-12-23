"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronRight, Moon, Sun, Monitor } from "lucide-react";
import type { ThemeMode } from "@/types";
import { useApp } from "@/context/AppContext";
import { EXAMPLE_HABITS, EXAMPLE_ROUTINES } from "@/lib/constants";
import { formatTime12h } from "@/lib/date";
import { cn } from "@/lib/cn";

export function OnboardingModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { state, updateSettings, addRoutinesBatch, addHabitsBatch, showToast } = useApp();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [name, setName] = useState(state.settings.name);
  const [theme, setTheme] = useState<ThemeMode>(state.settings.theme);
  const [wakeUpTarget, setWakeUpTarget] = useState(state.settings.wakeUpTarget);
  const [bedtimeTarget, setBedtimeTarget] = useState(state.settings.bedtimeTarget);
  const [waterGoalMl, setWaterGoalMl] = useState(String(state.settings.waterGoalMl));
  const [walkingGoalMinutes, setWalkingGoalMinutes] = useState(
    String(state.settings.walkingGoalMinutes)
  );
  const [meditationGoalMinutes, setMeditationGoalMinutes] = useState(
    String(state.settings.meditationGoalMinutes)
  );
  const [selectedRoutines, setSelectedRoutines] = useState<string[]>([]);
  const [selectedHabits, setSelectedHabits] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!open || !mounted) return null;

  const toggleRoutine = (key: string) => {
    setSelectedRoutines((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const toggleHabit = (key: string) => {
    setSelectedHabits((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSkip = async () => {
    await updateSettings({ onboardingCompleted: true });
    onClose();
  };

  const handleThemePick = async (next: ThemeMode) => {
    setTheme(next);
    await updateSettings({ theme: next });
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      const parsedWater = Math.max(500, Math.min(8000, Number(waterGoalMl) || 2200));
      const parsedWalk = Math.max(5, Math.min(300, Number(walkingGoalMinutes) || 30));
      const parsedMed = Math.max(1, Math.min(180, Number(meditationGoalMinutes) || 10));

      await updateSettings({
        name: name.trim(),
        theme,
        wakeUpTarget,
        bedtimeTarget,
        waterGoalMl: parsedWater,
        walkingGoalMinutes: parsedWalk,
        meditationGoalMinutes: parsedMed,
        onboardingCompleted: true,
      });

      if (selectedRoutines.length > 0) {
        const toAdd = EXAMPLE_ROUTINES.filter((r) => selectedRoutines.includes(r.key)).map((r) => ({
          title: r.title,
          description: r.description,
          category: r.category,
          startTime: r.startTime,
          durationMinutes: r.durationMinutes,
          repeatType: r.repeatType,
          customDays: [0, 1, 2, 3, 4, 5, 6] as Array<0 | 1 | 2 | 3 | 4 | 5 | 6>,
          reminderEnabled: false,
          isActive: true,
        }));
        await addRoutinesBatch(toAdd);
      }

      if (selectedHabits.length > 0) {
        const toAdd = EXAMPLE_HABITS.filter((h) => selectedHabits.includes(h.key)).map((h) => ({
          title: h.title,
          category: h.category,
          frequency: h.frequency,
          selectedDays: h.selectedDays,
          weeklyTarget: h.weeklyTarget,
          isActive: true,
        }));
        await addHabitsBatch(toAdd);
      }

      showToast("Personal setup saved", "success");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Personal setup"
    >
      <div className="surface-elevated animate-sheet-up flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl sm:rounded-3xl">
        <div className="flex shrink-0 items-center justify-between px-4 pt-5 pb-3 min-[375px]:px-6">
          <div className="flex items-center gap-2">
            {[1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={cn(
                  "h-1.5 rounded-full transition-surface",
                  idx === step
                    ? "w-8 bg-[var(--accent)]"
                    : idx < step
                      ? "w-4 bg-[var(--accent)]/50"
                      : "w-4 bg-[var(--bg-surface-hover)]"
                )}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={handleSkip}
            className="button-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Skip setup
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 min-[375px]:px-6">
          {step === 1 ? (
            <div className="space-y-6">
              <div>
                <p className="caption-3 uppercase tracking-wider text-[var(--accent)]">
                  Welcome to Cadence
                </p>
                <h1 className="heading-5 mt-1 text-[var(--text-primary)]">
                  A calm daily companion for your routines and health
                </h1>
                <p className="body-6 mt-2 text-[var(--text-secondary)]">
                  Everything stays privately on your device with no account required. Set a few
                  preferences or skip straight to Today.
                </p>
              </div>

              <div>
                <label htmlFor="ob-name" className="title-4 mb-1.5 block text-[var(--text-primary)]">
                  Preferred name (optional)
                </label>
                <input
                  id="ob-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Used for your daily greeting"
                  className="body-3 min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
                />
              </div>

              <div>
                <span className="title-4 mb-2 block text-[var(--text-primary)]">Appearance</span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { value: "system", label: "System", icon: Monitor },
                      { value: "light", label: "Light", icon: Sun },
                      { value: "dark", label: "Dark", icon: Moon },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = theme === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleThemePick(opt.value)}
                        className={cn(
                          "button-sm transition-surface flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl border p-2 active:scale-[0.98]",
                          active
                            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
                        )}
                      >
                        <Icon size={18} strokeWidth={1.75} />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-4">
              <div>
                <h2 className="heading-5 text-[var(--text-primary)]">Set your daily targets</h2>
                <p className="body-6 mt-1 text-[var(--text-secondary)]">
                  Adjust these anytime in Settings. Individual hydration and rest needs vary.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
                <div className="min-w-0">
                  <label htmlFor="ob-wake" className="title-4 mb-1.5 block text-[var(--text-primary)]">
                    Wake up target
                  </label>
                  <input
                    id="ob-wake"
                    type="time"
                    value={wakeUpTarget}
                    onChange={(e) => setWakeUpTarget(e.target.value)}
                    className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
                  />
                </div>
                <div className="min-w-0">
                  <label htmlFor="ob-bed" className="title-4 mb-1.5 block text-[var(--text-primary)]">
                    Bedtime target
                  </label>
                  <input
                    id="ob-bed"
                    type="time"
                    value={bedtimeTarget}
                    onChange={(e) => setBedtimeTarget(e.target.value)}
                    className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ob-water" className="title-4 mb-1.5 block text-[var(--text-primary)]">
                  Daily water target (ml)
                </label>
                <input
                  id="ob-water"
                  type="number"
                  inputMode="numeric"
                  step={100}
                  min={500}
                  max={8000}
                  value={waterGoalMl}
                  onChange={(e) => setWaterGoalMl(e.target.value)}
                  className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
                />
                <p className="caption-5 mt-1 text-[var(--text-tertiary)]">
                  Hydration needs vary by body size, climate, and activity level.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
                <div className="min-w-0">
                  <label htmlFor="ob-walk" className="title-4 mb-1.5 block text-[var(--text-primary)]">
                    Movement goal (min)
                  </label>
                  <input
                    id="ob-walk"
                    type="number"
                    inputMode="numeric"
                    min={5}
                    max={300}
                    value={walkingGoalMinutes}
                    onChange={(e) => setWalkingGoalMinutes(e.target.value)}
                    className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label htmlFor="ob-med" className="title-4 mb-1.5 block text-[var(--text-primary)]">
                    Meditation goal (min)
                  </label>
                  <input
                    id="ob-med"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={180}
                    value={meditationGoalMinutes}
                    onChange={(e) => setMeditationGoalMinutes(e.target.value)}
                    className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
                  />
                </div>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              <div>
                <h2 className="heading-5 text-[var(--text-primary)]">Optional starting ideas</h2>
                <p className="body-6 mt-1 text-[var(--text-secondary)]">
                  Pick any examples you want to start with, or leave everything unselected to build
                  from scratch.
                </p>
              </div>

              <div>
                <p className="caption-3 mb-2 uppercase tracking-wider text-[var(--text-tertiary)]">
                  Example daily routines
                </p>
                <div className="space-y-1.5">
                  {EXAMPLE_ROUTINES.slice(0, 6).map((item) => {
                    const checked = selectedRoutines.includes(item.key);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggleRoutine(item.key)}
                        className={cn(
                          "transition-surface flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left active:scale-[0.99]",
                          checked
                            ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]"
                        )}
                      >
                        <div className="min-w-0">
                          <p className="title-4 text-[var(--text-primary)]">{item.title}</p>
                          <p className="caption-5 font-numeric text-[var(--text-secondary)]">
                            {formatTime12h(item.startTime)}
                            {item.durationMinutes ? ` · ${item.durationMinutes} min` : ""}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border",
                            checked
                              ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                              : "border-[var(--border-strong)]"
                          )}
                        >
                          {checked ? <Check size={14} strokeWidth={2.5} /> : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="caption-3 mb-2 uppercase tracking-wider text-[var(--text-tertiary)]">
                  Example habits
                </p>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLE_HABITS.map((item) => {
                    const checked = selectedHabits.includes(item.key);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggleHabit(item.key)}
                        className={cn(
                          "caption-1 transition-surface inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1.5 active:scale-[0.98]",
                          checked
                            ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                            : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
                        )}
                      >
                        {checked ? <Check size={14} strokeWidth={2.25} /> : null}
                        <span>{item.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-4 py-4 pb-safe min-[375px]:px-6">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="button-sm transition-surface min-h-[44px] rounded-xl bg-[var(--bg-surface-subtle)] px-4 py-2 text-[var(--text-primary)] active:scale-[0.98]"
            >
              Back
            </button>
          ) : (
            <span />
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="button-sm transition-surface inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-5 py-2 text-white hover:bg-[var(--accent-hover)] active:scale-[0.98]"
            >
              <span>Continue</span>
              <ChevronRight size={16} strokeWidth={2} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              disabled={saving}
              className="button-sm transition-surface min-h-[44px] rounded-xl bg-[var(--accent)] px-5 py-2 text-white hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:opacity-50"
            >
              {saving ? "Setting up..." : "Start tracking"}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
