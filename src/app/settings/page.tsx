"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  ChevronRight,
  Download,
  Monitor,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import type { BackupPayload, ThemeMode } from "@/types";
import { useApp } from "@/context/AppContext";
import {
  createBackupPayload,
  validateBackupPayload,
  type BackupSummary,
} from "@/lib/backup";
import { PageLoadingSkeleton } from "@/components/ui/Skeleton";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { OnboardingModal } from "@/components/OnboardingModal";
import { cn } from "@/lib/cn";

export default function SettingsPage() {
  const {
    state,
    todayKey,
    isLoading,
    updateSettings,
    importBackup,
    clearAllData,
    showToast,
  } = useApp();

  // Profile & Goals local form state
  const [name, setName] = useState(state.settings.name);
  const [wakeUpTarget, setWakeUpTarget] = useState(state.settings.wakeUpTarget);
  const [bedtimeTarget, setBedtimeTarget] = useState(state.settings.bedtimeTarget);
  const [waterGoal, setWaterGoal] = useState(String(state.settings.waterGoalMl));
  const [walkingGoal, setWalkingGoal] = useState(String(state.settings.walkingGoalMinutes));
  const [meditationGoal, setMeditationGoal] = useState(String(state.settings.meditationGoalMinutes));

  const [isStandalonePwa, setIsStandalonePwa] = useState(false);

  // Backup import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingBackup, setPendingBackup] = useState<{
    payload: BackupPayload;
    summary: BackupSummary;
  } | null>(null);
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);
  const [clearAllOpen, setClearAllOpen] = useState(false);
  const [reopenOnboarding, setReopenOnboarding] = useState(false);

  useEffect(() => {
    setName(state.settings.name);
    setWakeUpTarget(state.settings.wakeUpTarget);
    setBedtimeTarget(state.settings.bedtimeTarget);
    setWaterGoal(String(state.settings.waterGoalMl));
    setWalkingGoal(String(state.settings.walkingGoalMinutes));
    setMeditationGoal(String(state.settings.meditationGoalMinutes));
  }, [state.settings]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
      setIsStandalonePwa(standalone);
    }
  }, []);

  if (isLoading) return <PageLoadingSkeleton />;

  const handleSaveProfileAndGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings({
      name: name.trim(),
      wakeUpTarget,
      bedtimeTarget,
      waterGoalMl: Math.max(250, Math.min(10000, Number(waterGoal) || state.settings.waterGoalMl)),
      walkingGoalMinutes: Math.max(
        5,
        Math.min(300, Number(walkingGoal) || state.settings.walkingGoalMinutes)
      ),
      meditationGoalMinutes: Math.max(
        1,
        Math.min(180, Number(meditationGoal) || state.settings.meditationGoalMinutes)
      ),
    });
    showToast("Personal targets saved", "success");
  };

  const handleExportBackup = () => {
    const payload = createBackupPayload(state);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cadence-backup-${todayKey}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Backup exported as JSON", "success");
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const check = validateBackupPayload(parsed);
      if (!check.valid) {
        setImportError(check.errors.join(" "));
        return;
      }
      setPendingBackup({ payload: check.payload, summary: check.summary });
    } catch {
      setImportError("Could not read file. Select a valid Cadence JSON backup file.");
    }
  };

  const handleMergeImport = async () => {
    if (!pendingBackup) return;
    await importBackup(pendingBackup.payload.data, "merge");
    setPendingBackup(null);
    showToast("Backup merged with existing data", "success");
  };

  const handleReplaceImport = async () => {
    if (!pendingBackup) return;
    await importBackup(pendingBackup.payload.data, "replace");
    setConfirmReplaceOpen(false);
    setPendingBackup(null);
    showToast("Backup restored", "success");
  };

  return (
    <div className="animate-page-enter space-y-6 py-4">
      <header>
        <h1 className="heading-5 text-[var(--text-primary)]">Settings</h1>
        <p className="caption-2 mt-0.5 text-[var(--text-secondary)]">
          Personalize your goals, appearance, reminders, and local backups.
        </p>
      </header>

      {/* Appearance */}
      <section className="surface-card space-y-3 rounded-3xl p-5">
        <h2 className="title-3 text-[var(--text-primary)]">Appearance</h2>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { value: "system", label: "System", icon: Monitor },
              { value: "light", label: "Light", icon: Sun },
              { value: "dark", label: "Dark", icon: Moon },
            ] as Array<{ value: ThemeMode; label: string; icon: typeof Sun }>
          ).map((opt) => {
            const Icon = opt.icon;
            const active = state.settings.theme === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => updateSettings({ theme: opt.value })}
                className={cn(
                  "button-sm transition-surface flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl border p-2 active:scale-[0.98]",
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
                )}
              >
                <Icon size={17} strokeWidth={1.75} />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Personal Profile & Daily Targets */}
      <section className="surface-card rounded-3xl p-4 min-[375px]:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="title-3 text-[var(--text-primary)]">Personalization & goals</h2>
          <button
            type="button"
            onClick={() => setReopenOnboarding(true)}
            className="caption-4 whitespace-nowrap text-[var(--accent)]"
          >
            Run setup guide
          </button>
        </div>

        <form onSubmit={handleSaveProfileAndGoals} className="space-y-4">
          <div>
            <label htmlFor="set-name" className="title-4 mb-1.5 block text-[var(--text-primary)]">
              Name or greeting
            </label>
            <input
              id="set-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Optional first name"
              className="body-3 min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
            <div className="min-w-0">
              <label htmlFor="set-wake" className="title-4 mb-1.5 block text-[var(--text-primary)]">
                Wake up target
              </label>
              <input
                id="set-wake"
                type="time"
                value={wakeUpTarget}
                onChange={(e) => setWakeUpTarget(e.target.value)}
                className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="set-bed" className="title-4 mb-1.5 block text-[var(--text-primary)]">
                Bedtime target
              </label>
              <input
                id="set-bed"
                type="time"
                value={bedtimeTarget}
                onChange={(e) => setBedtimeTarget(e.target.value)}
                className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 items-end gap-3 min-[360px]:grid-cols-3 min-[360px]:gap-2.5">
            <div className="min-w-0">
              <label htmlFor="set-water" className="caption-1 mb-1.5 block whitespace-nowrap text-[var(--text-primary)]">
                Water (ml)
              </label>
              <input
                id="set-water"
                type="number"
                inputMode="numeric"
                min={250}
                max={10000}
                step={100}
                value={waterGoal}
                onChange={(e) => setWaterGoal(e.target.value)}
                className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="set-walk" className="caption-1 mb-1.5 block whitespace-nowrap text-[var(--text-primary)]">
                Walk (min)
              </label>
              <input
                id="set-walk"
                type="number"
                inputMode="numeric"
                min={5}
                max={300}
                value={walkingGoal}
                onChange={(e) => setWalkingGoal(e.target.value)}
                className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="set-med" className="caption-1 mb-1.5 block whitespace-nowrap text-[var(--text-primary)]">
                Meditate (m)
              </label>
              <input
                id="set-med"
                type="number"
                inputMode="numeric"
                min={1}
                max={180}
                value={meditationGoal}
                onChange={(e) => setMeditationGoal(e.target.value)}
                className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="title-4 text-[var(--text-primary)]">Week starts on</span>
            <div className="flex gap-1.5">
              {(
                [
                  { value: 1, label: "Monday" },
                  { value: 0, label: "Sunday" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateSettings({ weekStartsOn: opt.value })}
                  className={cn(
                    "caption-1 transition-surface rounded-xl border px-3 py-1.5",
                    state.settings.weekStartsOn === opt.value
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="button-sm transition-surface min-h-[44px] w-full rounded-xl bg-[var(--accent)] px-4 py-2 text-white hover:bg-[var(--accent-hover)] active:scale-[0.98]"
          >
            Save profile & targets
          </button>
        </form>
      </section>

      {/* Push Notifications & Smart Reminders Entry */}
      <section className="surface-card rounded-3xl p-5">
        <Link
          href="/notifications"
          className="transition-surface flex items-center justify-between gap-3 active:scale-[0.99]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Bell size={20} strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <h2 className="title-3 text-[var(--text-primary)]">Notifications & reminders</h2>
              <p className="caption-2 mt-0.5 text-[var(--text-secondary)]">
                {state.settings.pushEnabled
                  ? `iPhone push active · ${state.reminders.filter((r) => r.enabled).length} scheduled`
                  : "Set up lock screen push reminders & schedules"}
              </p>
            </div>
          </div>
          <ChevronRight size={18} strokeWidth={1.75} className="shrink-0 text-[var(--text-tertiary)]" />
        </Link>
      </section>

      {/* Data, Privacy & Backup */}
      <section className="surface-card space-y-4 rounded-3xl p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--activity-soft)] text-[var(--activity)]">
            <ShieldCheck size={20} strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="title-3 text-[var(--text-primary)]">Private local storage</h2>
            <p className="caption-2 mt-0.5 text-[var(--text-secondary)]">
              All records live offline in IndexedDB on this device. No account, no cloud tracking,
              and completely independent of other apps.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExportBackup}
            className="button-sm transition-surface inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] active:scale-[0.98]"
          >
            <Download size={16} strokeWidth={1.75} />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="button-sm transition-surface inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] active:scale-[0.98]"
          >
            <Upload size={16} strokeWidth={1.75} />
            <span>Import JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Import backup JSON file"
          />
        </div>

        {importError ? (
          <div className="caption-1 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-[var(--danger)]">
            {importError}
          </div>
        ) : null}

        <div className="border-t border-[var(--border-subtle)] pt-3">
          <button
            type="button"
            onClick={() => setClearAllOpen(true)}
            className="button-sm transition-surface flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--danger-soft)] px-4 py-2 text-[var(--danger)] active:scale-[0.98]"
          >
            <Trash2 size={16} strokeWidth={1.75} />
            <span>Delete all personal data</span>
          </button>
        </div>
      </section>

      {/* iPhone Add to Home Screen Guide */}
      <section className="surface-card space-y-2 rounded-3xl p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone size={18} strokeWidth={1.75} className="text-[var(--accent)]" />
            <h2 className="title-3 text-[var(--text-primary)]">iPhone app experience</h2>
          </div>
          {isStandalonePwa ? (
            <span className="caption-4 rounded-full bg-[var(--activity-soft)] px-2.5 py-0.5 text-[var(--activity)]">
              Installed
            </span>
          ) : null}
        </div>
        <p className="caption-2 text-[var(--text-secondary)]">
          For the native full screen experience on iPhone: open Cadence in Safari, tap the Share
          icon, and choose Add to Home Screen. It launches full screen and works offline.
        </p>
      </section>

      {/* Import Preview Sheet (Protects existing records) */}
      <BottomSheet
        open={Boolean(pendingBackup)}
        onClose={() => setPendingBackup(null)}
        title="Review backup file"
        subtitle="Choose how to restore this validated backup without losing data unintentionally."
      >
        {pendingBackup ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[var(--bg-surface-subtle)] p-4">
              <p className="caption-2 font-numeric text-[var(--text-secondary)]">
                Routines: <strong className="text-[var(--text-primary)]">{pendingBackup.summary.routinesCount}</strong>
              </p>
              <p className="caption-2 font-numeric text-[var(--text-secondary)]">
                Habits: <strong className="text-[var(--text-primary)]">{pendingBackup.summary.habitsCount}</strong>
              </p>
              <p className="caption-2 font-numeric text-[var(--text-secondary)]">
                Tasks: <strong className="text-[var(--text-primary)]">{pendingBackup.summary.tasksCount}</strong>
              </p>
              <p className="caption-2 font-numeric text-[var(--text-secondary)]">
                Water logs: <strong className="text-[var(--text-primary)]">{pendingBackup.summary.waterLogsCount}</strong>
              </p>
              <p className="caption-2 font-numeric text-[var(--text-secondary)]">
                Activities: <strong className="text-[var(--text-primary)]">{pendingBackup.summary.activitiesCount}</strong>
              </p>
              <p className="caption-2 font-numeric text-[var(--text-secondary)]">
                Sleep logs: <strong className="text-[var(--text-primary)]">{pendingBackup.summary.sleepLogsCount}</strong>
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleMergeImport}
                className="button-sm transition-surface min-h-[48px] w-full rounded-xl bg-[var(--accent)] px-4 py-2 text-white hover:bg-[var(--accent-hover)]"
              >
                Merge with existing data (Recommended)
              </button>
              <button
                type="button"
                onClick={() => setConfirmReplaceOpen(true)}
                className="button-sm transition-surface min-h-[48px] w-full rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-2 text-[var(--danger)]"
              >
                Replace all existing data
              </button>
            </div>
          </div>
        ) : null}
      </BottomSheet>

      <ConfirmDialog
        open={confirmReplaceOpen}
        onClose={() => setConfirmReplaceOpen(false)}
        title="Replace all existing data?"
        description="This overwrites all routines, habits, health logs, and history currently stored on this device with the imported backup."
        confirmLabel="Yes, replace data"
        destructive
        onConfirm={handleReplaceImport}
      />

      <ConfirmDialog
        open={clearAllOpen}
        onClose={() => setClearAllOpen(false)}
        title="Delete all personal data?"
        description="This permanently erases all routines, tasks, habits, hydration, movement, meditation, sleep records, and settings from this device. Export a JSON backup first if you want a copy."
        confirmLabel="Delete everything"
        destructive
        onConfirm={async () => {
          await clearAllData();
          setClearAllOpen(false);
          showToast("All personal data cleared");
        }}
      />

      <OnboardingModal open={reopenOnboarding} onClose={() => setReopenOnboarding(false)} />
    </div>
  );
}
