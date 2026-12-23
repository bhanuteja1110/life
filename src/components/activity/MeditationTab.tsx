"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  Wind,
} from "lucide-react";
import type { MeditationSession } from "@/types";
import { useApp } from "@/context/AppContext";
import {
  computeDaySummary,
  computeWeeklyAnalytics,
  getRecentActivityLabel,
} from "@/lib/analytics";
import { MEDITATION_PRESETS } from "@/lib/constants";
import { formatTimerClock } from "@/lib/date";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { cn } from "@/lib/cn";

type TimerStatus = "idle" | "running" | "paused" | "completed";

export function MeditationTab() {
  const { state, todayKey, addMeditation, removeMeditation, showToast } = useApp();

  const [selectedMinutes, setSelectedMinutes] = useState<number>(
    state.settings.meditationGoalMinutes || 10
  );
  const [customMinInput, setCustomMinInput] = useState("");
  const [status, setStatus] = useState<TimerStatus>("idle");
  const [remainingSeconds, setRemainingSeconds] = useState<number>(selectedMinutes * 60);
  const [focusMode, setFocusMode] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MeditationSession | null>(null);

  const startedAtRef = useRef<string | null>(null);
  const endTimestampRef = useRef<number | null>(null);
  const plannedSecondsRef = useRef<number>(selectedMinutes * 60);

  const todaySummary = useMemo(
    () => computeDaySummary(todayKey, todayKey, state),
    [todayKey, state]
  );

  const weekly = useMemo(
    () => computeWeeklyAnalytics(todayKey, state),
    [todayKey, state]
  );

  const saveCompletedSession = useCallback(
    async (actualSeconds: number, completedFull: boolean) => {
      const safeActual = Math.max(1, Math.round(actualSeconds));
      const recordedMinutes = Math.max(1, Math.round(safeActual / 60));
      const endedAt = new Date().toISOString();
      await addMeditation({
        dateKey: todayKey,
        plannedMinutes: Math.round(plannedSecondsRef.current / 60),
        actualSeconds: safeActual,
        durationMinutes: recordedMinutes,
        completed: completedFull,
        startedAt: startedAtRef.current || endedAt,
        endedAt,
      });
      showToast(`Recorded ${recordedMinutes} min meditation`, "success");
    },
    [addMeditation, todayKey, showToast]
  );

  // Wall-clock accurate countdown loop
  useEffect(() => {
    if (status !== "running") return;

    const tick = () => {
      if (!endTimestampRef.current) return;
      const msLeft = endTimestampRef.current - Date.now();
      const secsLeft = Math.max(0, Math.ceil(msLeft / 1000));
      setRemainingSeconds(secsLeft);

      if (secsLeft <= 0) {
        endTimestampRef.current = null;
        setStatus("completed");
        setFocusMode(false);
        void saveCompletedSession(plannedSecondsRef.current, true);
      }
    };

    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [status, saveCompletedSession]);

  const selectPreset = (mins: number) => {
    if (status === "running") return;
    setSelectedMinutes(mins);
    plannedSecondsRef.current = mins * 60;
    setRemainingSeconds(mins * 60);
    setStatus("idle");
  };

  const applyCustomMinutes = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customMinInput);
    if (!Number.isFinite(val) || val < 1 || val > 120) return;
    const rounded = Math.round(val);
    selectPreset(rounded);
    setCustomMinInput("");
  };

  const handleStart = () => {
    const total = status === "idle" || status === "completed" ? selectedMinutes * 60 : remainingSeconds;
    if (status === "idle" || status === "completed") {
      plannedSecondsRef.current = selectedMinutes * 60;
      startedAtRef.current = new Date().toISOString();
      setRemainingSeconds(total);
    }
    endTimestampRef.current = Date.now() + total * 1000;
    setStatus("running");
  };

  const handlePause = () => {
    if (endTimestampRef.current) {
      const secsLeft = Math.max(0, Math.ceil((endTimestampRef.current - Date.now()) / 1000));
      setRemainingSeconds(secsLeft);
    }
    endTimestampRef.current = null;
    setStatus("paused");
  };

  const handleReset = () => {
    endTimestampRef.current = null;
    startedAtRef.current = null;
    plannedSecondsRef.current = selectedMinutes * 60;
    setRemainingSeconds(selectedMinutes * 60);
    setStatus("idle");
    setFocusMode(false);
  };

  const handleCompleteNow = async () => {
    const elapsed = Math.max(0, plannedSecondsRef.current - remainingSeconds);
    endTimestampRef.current = null;
    setFocusMode(false);
    setStatus("completed");
    setRemainingSeconds(0);
    await saveCompletedSession(elapsed > 0 ? elapsed : plannedSecondsRef.current, elapsed >= plannedSecondsRef.current);
  };

  const progressPercent =
    plannedSecondsRef.current > 0
      ? Math.round(((plannedSecondsRef.current - remainingSeconds) / plannedSecondsRef.current) * 100)
      : 0;

  const sortedHistory = useMemo(
    () =>
      [...state.meditations].sort(
        (a, b) => b.dateKey.localeCompare(a.dateKey) || b.endedAt.localeCompare(a.endedAt)
      ),
    [state.meditations]
  );

  // Minimal Distraction-Free Full-Screen Timer Overlay
  if (focusMode && typeof document !== "undefined") {
    return createPortal(
      <div className="fixed inset-0 z-[100] flex flex-col items-center justify-between gap-4 overflow-y-auto overscroll-contain bg-[var(--bg-canvas)] px-safe py-5 pt-safe pb-safe min-[480px]:py-8">
        <div className="flex w-full max-w-md shrink-0 items-center justify-between">
          <span className="caption-3 text-[var(--text-secondary)]">Meditation</span>
          <button
            type="button"
            onClick={() => setFocusMode(false)}
            aria-label="Exit focus screen"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]"
          >
            <Minimize2 size={18} strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex shrink-0 flex-col items-center">
          <ProgressRing
            value={progressPercent}
            size={212}
            strokeWidth={8}
            className="max-h-[46dvh] max-w-[46dvh]"
            color="var(--meditation)"
          >
            <span className="heading-3 font-numeric text-[var(--text-primary)]">
              {formatTimerClock(remainingSeconds)}
            </span>
            <span className="caption-4 mt-1.5 text-[var(--text-tertiary)]">
              {status === "running" ? "In session" : "Paused"}
            </span>
          </ProgressRing>
        </div>

        <div className="flex w-full max-w-xs shrink-0 items-center justify-center gap-3">
          {status === "running" ? (
            <button
              type="button"
              onClick={handlePause}
              className="button-md transition-surface inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--bg-surface-subtle)] px-5 text-[var(--text-primary)] active:scale-[0.98]"
            >
              <Pause size={18} strokeWidth={2} />
              <span>Pause</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStart}
              className="button-md transition-surface inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--meditation)] px-5 text-white active:scale-[0.98]"
            >
              <Play size={18} strokeWidth={2} />
              <span>Resume</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCompleteNow}
            aria-label="Complete session"
            className="button-md transition-surface inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-[var(--text-primary)] active:scale-[0.98]"
          >
            <Check size={18} strokeWidth={2} />
            <span>Finish</span>
          </button>
        </div>
      </div>,
      document.body
    );
  }

  return (
    <div className="space-y-4">
      {/* Main Minimal Timer Card */}
      <section className="surface-card flex flex-col items-center rounded-3xl p-4 text-center min-[375px]:p-6">
        <div className="flex w-full items-center justify-between">
          <span className="caption-3 uppercase tracking-wider text-[var(--meditation)]">
            Timer
          </span>
          {status === "running" || status === "paused" ? (
            <button
              type="button"
              onClick={() => setFocusMode(true)}
              className="caption-4 inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface-subtle)] px-3 py-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Maximize2 size={13} strokeWidth={1.75} />
              <span>Focus view</span>
            </button>
          ) : (
            <span className="caption-4 font-numeric text-[var(--text-secondary)]">
              Goal {state.settings.meditationGoalMinutes} min
            </span>
          )}
        </div>

        <div className="my-6">
          <ProgressRing
            value={progressPercent}
            size={196}
            strokeWidth={8}
            color="var(--meditation)"
          >
            <span className="heading-3 font-numeric text-[var(--text-primary)]">
              {formatTimerClock(remainingSeconds)}
            </span>
            <span className="caption-4 mt-1 text-[var(--text-tertiary)]">
              {status === "idle"
                ? `${selectedMinutes} min session`
                : status === "running"
                  ? "In progress"
                  : status === "paused"
                    ? "Paused"
                    : "Session complete"}
            </span>
          </ProgressRing>
        </div>

        {/* Duration presets when idle or completed */}
        {status === "idle" || status === "completed" ? (
          <div className="mb-5 w-full space-y-3">
            <div className="grid grid-cols-3 gap-1.5 min-[360px]:grid-cols-6">
              {MEDITATION_PRESETS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => selectPreset(mins)}
                  className={cn(
                    "button-sm font-numeric transition-surface min-h-[40px] rounded-xl border active:scale-[0.96]",
                    selectedMinutes === mins
                      ? "border-[var(--meditation)] bg-[var(--meditation-soft)] text-[var(--meditation)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
                  )}
                >
                  {mins}m
                </button>
              ))}
            </div>
            <form onSubmit={applyCustomMinutes} className="flex items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={120}
                value={customMinInput}
                onChange={(e) => setCustomMinInput(e.target.value)}
                placeholder="Custom min (1 to 120)"
                aria-label="Custom meditation minutes"
                className="body-3 font-numeric min-h-[44px] min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-1.5 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
              />
              <button
                type="submit"
                className="button-sm min-h-[44px] shrink-0 rounded-xl bg-[var(--bg-surface-subtle)] px-4 text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
              >
                Set
              </button>
            </form>
          </div>
        ) : null}

        {/* Timer Controls */}
        <div className="flex w-full items-center justify-center gap-2.5">
          {status === "idle" || status === "completed" ? (
            <button
              type="button"
              onClick={handleStart}
              className="button-md transition-surface inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--meditation)] px-5 text-white hover:opacity-90 active:scale-[0.98]"
            >
              <Play size={18} strokeWidth={2} />
              <span>{status === "completed" ? "Start another session" : "Start session"}</span>
            </button>
          ) : null}

          {status === "running" ? (
            <>
              <button
                type="button"
                onClick={handlePause}
                className="button-md transition-surface inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--bg-surface-subtle)] px-5 text-[var(--text-primary)] active:scale-[0.98]"
              >
                <Pause size={18} strokeWidth={2} />
                <span>Pause</span>
              </button>
              <button
                type="button"
                onClick={handleCompleteNow}
                className="button-sm transition-surface inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-[var(--text-primary)] active:scale-[0.98]"
              >
                <Check size={17} strokeWidth={2} />
                <span>Complete</span>
              </button>
            </>
          ) : null}

          {status === "paused" ? (
            <>
              <button
                type="button"
                onClick={handleReset}
                aria-label="Reset timer"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] active:scale-[0.95]"
              >
                <RotateCcw size={18} strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="button-md transition-surface inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--meditation)] px-5 text-white active:scale-[0.98]"
              >
                <Play size={18} strokeWidth={2} />
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={handleCompleteNow}
                className="button-sm transition-surface inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-[var(--text-primary)] active:scale-[0.98]"
              >
                <Check size={17} strokeWidth={2} />
                <span>Save</span>
              </button>
            </>
          ) : null}
        </div>
      </section>

      {/* Daily & Weekly Totals */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="surface-card rounded-2xl p-3.5">
          <p className="caption-5 text-[var(--text-secondary)]">Today</p>
          <p className="title-2 font-numeric mt-0.5 text-[var(--text-primary)]">
            {todaySummary.meditationMinutes}m
          </p>
        </div>
        <div className="surface-card rounded-2xl p-3.5">
          <p className="caption-5 text-[var(--text-secondary)]">This week</p>
          <p className="title-2 font-numeric mt-0.5 text-[var(--text-primary)]">
            {weekly.totalMeditationMinutes}m
          </p>
        </div>
        <div className="surface-card rounded-2xl p-3.5">
          <p className="caption-5 text-[var(--text-secondary)]">Days (7d)</p>
          <p className="title-2 font-numeric mt-0.5 text-[var(--text-primary)]">
            {weekly.meditationDaysCount}/7
          </p>
        </div>
      </section>

      {/* Session History */}
      <section className="space-y-2.5">
        <h2 className="title-3 text-[var(--text-primary)]">Session history</h2>
        {sortedHistory.length === 0 ? (
          <div className="surface-card rounded-2xl px-4 py-5 text-center">
            <p className="caption-2 text-[var(--text-secondary)]">
              Completed sessions appear here automatically.
            </p>
          </div>
        ) : (
          <div className="surface-card divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl">
            {sortedHistory.slice(0, 20).map((session) => (
              <div key={session.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--meditation-soft)] text-[var(--meditation)]">
                    <Wind size={16} strokeWidth={1.75} />
                  </span>
                  <div>
                    <p className="title-4 font-numeric text-[var(--text-primary)]">
                      {session.durationMinutes} min session
                    </p>
                    <p className="caption-5 text-[var(--text-secondary)]">
                      {getRecentActivityLabel(session.dateKey, todayKey)} ·{" "}
                      {session.completed ? "Completed" : `Planned ${session.plannedMinutes} min`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(session)}
                  aria-label="Delete meditation session"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                >
                  <Trash2 size={15} strokeWidth={1.75} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete session?"
        description="Remove this meditation session from your history?"
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          await removeMeditation(deleteTarget.id);
          setDeleteTarget(null);
          showToast("Session deleted");
        }}
      />
    </div>
  );
}
