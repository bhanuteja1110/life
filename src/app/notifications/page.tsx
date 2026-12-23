"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  Clock,
  Globe,
  Info,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Share,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  ReminderCategory,
  ReminderFrequency,
  ReminderItem,
  ReminderLinkedEntityType,
  Weekday,
} from "@/types";
import { useApp } from "@/context/AppContext";
import {
  EXAMPLE_PUSH_REMINDERS,
  REMINDER_CATEGORIES,
  WEEKDAYS,
} from "@/lib/constants";
import { formatTime12h } from "@/lib/date";
import {
  detectPushEnvironment,
  fetchPushStatus,
  type PushEnvironment,
  type PushServerStatus,
} from "@/lib/push";
import { PageLoadingSkeleton } from "@/components/ui/Skeleton";
import { Toggle } from "@/components/ui/Toggle";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ReminderCategoryIcon } from "@/components/ui/CategoryIcon";
import { cn } from "@/lib/cn";

export default function NotificationsPage() {
  const {
    state,
    isLoading,
    updateSettings,
    addReminder,
    addRemindersBatch,
    updateReminder,
    removeReminder,
    enablePushNotifications,
    disablePushNotifications,
    sendTestPush,
    syncPushNow,
    showToast,
  } = useApp();

  const [env, setEnv] = useState<PushEnvironment>(() => detectPushEnvironment());
  const [serverStatus, setServerStatus] = useState<PushServerStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState<"enable" | "test" | "disable" | "sync" | null>(
    null
  );
  const [feedbackBanner, setFeedbackBanner] = useState<{
    tone: "success" | "error" | "info";
    text: string;
  } | null>(null);
  const [confirmDisableOpen, setConfirmDisableOpen] = useState(false);

  // Reminder create/edit modal state
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState<ReminderItem | null>(null);
  const [remCategory, setRemCategory] = useState<ReminderCategory>("wakeup");
  const [remTitle, setRemTitle] = useState("Wake up");
  const [remMessage, setRemMessage] = useState("Time to wake up.");
  const [remTime, setRemTime] = useState("06:00");
  const [remFrequency, setRemFrequency] = useState<ReminderFrequency>("daily");
  const [remDays, setRemDays] = useState<Weekday[]>([0, 1, 2, 3, 4, 5, 6]);
  const [remLinkedValue, setRemLinkedValue] = useState<string>("");
  const [remEnabled, setRemEnabled] = useState(true);
  const [remFormError, setRemFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ReminderItem | null>(null);
  const [examplesOpen, setExamplesOpen] = useState(false);
  const [selectedExamples, setSelectedExamples] = useState<string[]>(
    EXAMPLE_PUSH_REMINDERS.map((e) => e.key)
  );

  const refreshStatus = useCallback(async () => {
    setEnv(detectPushEnvironment());
    setStatusLoading(true);
    try {
      const next = await fetchPushStatus({
        deviceId: state.settings.pushDeviceId,
        deviceToken: state.settings.pushDeviceToken,
      });
      setServerStatus(next);
    } finally {
      setStatusLoading(false);
    }
  }, [state.settings.pushDeviceId, state.settings.pushDeviceToken]);

  useEffect(() => {
    if (!isLoading) {
      void refreshStatus();
    }
  }, [isLoading, refreshStatus]);

  if (isLoading) return <PageLoadingSkeleton />;

  const isSubscribed = Boolean(
    state.settings.pushEnabled &&
      env.permission === "granted" &&
      (serverStatus === null || serverStatus.subscribed)
  );

  const handleEnable = async () => {
    setActionBusy("enable");
    setFeedbackBanner(null);
    try {
      const res = await enablePushNotifications();
      setEnv(detectPushEnvironment());
      if (res.ok) {
        setFeedbackBanner({
          tone: "success",
          text: `Push notifications enabled for ${res.timezone || env.timezone}. ${res.syncedCount ?? 0} reminder schedules synced.`,
        });
        showToast("Push notifications enabled", "success");
        await refreshStatus();
      } else {
        setFeedbackBanner({
          tone: "error",
          text: res.error || "Unable to enable push notifications.",
        });
      }
    } finally {
      setActionBusy(null);
    }
  };

  const handleSendTest = async () => {
    setActionBusy("test");
    setFeedbackBanner(null);
    try {
      const res = await sendTestPush();
      if (res.delivered) {
        setFeedbackBanner({
          tone: "success",
          text: `Test notification accepted by push service (HTTP ${res.httpStatus ?? 201}). It should arrive shortly.`,
        });
        showToast("Test notification sent", "success");
      } else {
        setFeedbackBanner({
          tone: "error",
          text:
            res.error ||
            "Test notification could not be delivered. Check your connection or reconnect notifications.",
        });
      }
      await refreshStatus();
    } finally {
      setActionBusy(null);
    }
  };

  const handleDisable = async () => {
    setActionBusy("disable");
    setFeedbackBanner(null);
    try {
      const res = await disablePushNotifications();
      setConfirmDisableOpen(false);
      setEnv(detectPushEnvironment());
      if (res.ok) {
        setFeedbackBanner({
          tone: "info",
          text: "Push notifications disabled and removed from the server. In app reminders remain configurable below.",
        });
        showToast("Push notifications disabled");
      } else {
        setFeedbackBanner({
          tone: "error",
          text: res.error || "Local push disabled, but server cleanup returned an error.",
        });
      }
      await refreshStatus();
    } finally {
      setActionBusy(null);
    }
  };

  const handleManualSync = async () => {
    setActionBusy("sync");
    try {
      const res = await syncPushNow();
      if (res.ok) {
        showToast("Reminders synced with server", "success");
      } else {
        setFeedbackBanner({
          tone: "error",
          text: res.error || "Could not sync reminders right now.",
        });
      }
      await refreshStatus();
    } finally {
      setActionBusy(null);
    }
  };

  const openNewReminder = () => {
    const first = REMINDER_CATEGORIES[0];
    setEditingReminder(null);
    setRemCategory(first.value);
    setRemTitle(first.defaultTitle);
    setRemMessage(first.defaultMessage);
    setRemTime(first.defaultTime);
    setRemFrequency("daily");
    setRemDays([0, 1, 2, 3, 4, 5, 6]);
    setRemLinkedValue("");
    setRemEnabled(true);
    setRemFormError(null);
    setReminderModalOpen(true);
  };

  const openEditReminder = (rem: ReminderItem) => {
    setEditingReminder(rem);
    setRemCategory(rem.category);
    setRemTitle(rem.title);
    setRemMessage(rem.message || rem.title);
    setRemTime(rem.time);
    setRemFrequency(rem.frequency ?? (rem.days.length === 7 ? "daily" : "weekly"));
    setRemDays(rem.days.length > 0 ? rem.days : [0, 1, 2, 3, 4, 5, 6]);
    setRemLinkedValue(
      rem.linkedEntityType && rem.linkedEntityId
        ? `${rem.linkedEntityType}::${rem.linkedEntityId}`
        : ""
    );
    setRemEnabled(rem.enabled);
    setRemFormError(null);
    setReminderModalOpen(true);
  };

  const handleCategoryPick = (cat: ReminderCategory) => {
    setRemCategory(cat);
    if (!editingReminder) {
      const meta = REMINDER_CATEGORIES.find((c) => c.value === cat);
      if (meta) {
        setRemTitle(meta.defaultTitle);
        setRemMessage(meta.defaultMessage);
        setRemTime(meta.defaultTime);
      }
    }
  };

  const handleFrequencyChange = (next: ReminderFrequency) => {
    setRemFrequency(next);
    if (next === "daily") {
      setRemDays([0, 1, 2, 3, 4, 5, 6]);
    } else if (remDays.length === 7) {
      setRemDays([1, 2, 3, 4, 5]);
    }
  };

  const handleSaveReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = remTitle.trim();
    const message = remMessage.trim() || title;
    if (!title) {
      setRemFormError("Enter a reminder title.");
      return;
    }
    if (remDays.length === 0) {
      setRemFormError("Select at least one repeating weekday.");
      return;
    }

    let linkedEntityType: ReminderLinkedEntityType | undefined;
    let linkedEntityId: string | undefined;
    if (remLinkedValue.includes("::")) {
      const [eType, eId] = remLinkedValue.split("::");
      linkedEntityType = eType as ReminderLinkedEntityType;
      linkedEntityId = eId;
    }

    if (editingReminder) {
      await updateReminder({
        ...editingReminder,
        title,
        message,
        category: remCategory,
        frequency: remFrequency,
        time: remTime,
        days: remDays,
        linkedEntityType,
        linkedEntityId,
        enabled: remEnabled,
      });
      showToast("Reminder updated", "success");
    } else {
      await addReminder({
        title,
        message,
        category: remCategory,
        frequency: remFrequency,
        time: remTime,
        days: remDays,
        linkedEntityType,
        linkedEntityId,
        enabled: remEnabled,
      });
      showToast("Reminder scheduled", "success");
    }
    setReminderModalOpen(false);
  };

  const handleAddStarterReminders = async () => {
    const chosen = EXAMPLE_PUSH_REMINDERS.filter((e) => selectedExamples.includes(e.key));
    if (chosen.length === 0) return;
    await addRemindersBatch(
      chosen.map((e) => ({
        title: e.title,
        message: e.message,
        category: e.category,
        frequency: e.frequency,
        time: e.time,
        days: e.days,
        enabled: true,
      }))
    );
    setExamplesOpen(false);
    showToast(`Added ${chosen.length} starter reminders`, "success");
  };

  const permissionLabel = env.iosInstallRequired
    ? "Home Screen required"
    : env.permission === "granted"
      ? "Allowed"
      : env.permission === "denied"
        ? "Blocked"
        : env.permission === "default"
          ? "Not enabled"
          : "Unsupported";

  const permissionBadgeTone =
    env.permission === "granted" && !env.iosInstallRequired
      ? "bg-[var(--activity-soft)] text-[var(--activity)]"
      : env.permission === "denied" || env.permission === "unsupported"
        ? "bg-[var(--danger-soft)] text-[var(--danger)]"
        : "bg-[var(--warning-soft)] text-[var(--warning)]";

  return (
    <div className="animate-page-enter space-y-5 py-4">
      {/* Header */}
      <header className="flex items-center gap-3">
        <Link
          href="/settings"
          aria-label="Back to Settings"
          className="surface-card transition-surface flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-primary)] active:scale-[0.95]"
        >
          <ArrowLeft size={18} strokeWidth={1.75} />
        </Link>
        <div className="min-w-0">
          <h1 className="heading-5 text-[var(--text-primary)]">Notifications</h1>
          <p className="caption-2 text-[var(--text-secondary)]">
            Lock screen & closed app reminders for iPhone and web.
          </p>
        </div>
      </header>

      {/* Feedback Banner */}
      {feedbackBanner ? (
        <div
          role="status"
          className={cn(
            "caption-1 rounded-2xl border px-4 py-3",
            feedbackBanner.tone === "success" &&
              "border-[var(--activity)] bg-[var(--activity-soft)] text-[var(--activity)]",
            feedbackBanner.tone === "error" &&
              "border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]",
            feedbackBanner.tone === "info" &&
              "border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]"
          )}
        >
          {feedbackBanner.text}
        </div>
      ) : null}

      {/* iPhone Home Screen Install Banner (Highlighted automatically when on iOS Safari tab) */}
      {env.iosInstallRequired ? (
        <section className="surface-card space-y-3 rounded-3xl border-[var(--accent)] p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Smartphone size={20} strokeWidth={1.75} />
            </span>
            <div>
              <h2 className="title-3 text-[var(--text-primary)]">
                Add to Home Screen first on iPhone
              </h2>
              <p className="caption-2 mt-1 text-[var(--text-secondary)]">
                iOS 16.4 and later only delivers Web Push notifications to web apps installed on
                your Home Screen.
              </p>
            </div>
          </div>

          <ol className="space-y-2 rounded-2xl bg-[var(--bg-surface-subtle)] p-4">
            <li className="caption-1 flex items-center gap-2.5 text-[var(--text-primary)]">
              <span className="caption-3 font-numeric flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface)]">
                1
              </span>
              <span>Open Cadence in Safari over HTTPS.</span>
            </li>
            <li className="caption-1 flex items-center gap-2.5 text-[var(--text-primary)]">
              <span className="caption-3 font-numeric flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface)]">
                2
              </span>
              <span className="inline-flex items-center gap-1">
                Tap the <Share size={14} strokeWidth={2} className="inline text-[var(--accent)]" />{" "}
                Share button at the bottom of Safari.
              </span>
            </li>
            <li className="caption-1 flex items-center gap-2.5 text-[var(--text-primary)]">
              <span className="caption-3 font-numeric flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface)]">
                3
              </span>
              <span>
                Choose <strong>Add to Home Screen</strong>, then launch Cadence from its Home
                Screen icon to enable notifications.
              </span>
            </li>
          </ol>
        </section>
      ) : null}

      {/* Pre-Permission Value Explanation & Primary Controls Card */}
      <section className="surface-card space-y-4 rounded-3xl p-4 min-[375px]:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Bell size={20} strokeWidth={1.75} />
            </span>
            <div>
              <h2 className="title-3 text-[var(--text-primary)]">Push notifications</h2>
              <p className="caption-2 mt-0.5 text-[var(--text-secondary)]">
                Receive timely prompts for water, walks, meditation, habits, and bedtime even when
                Cadence is closed or your screen is locked.
              </p>
            </div>
          </div>
        </div>

        {/* Status Overview Grid */}
        <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-[var(--bg-surface-subtle)] p-3.5">
          <div>
            <p className="caption-5 text-[var(--text-secondary)]">Permission</p>
            <span
              className={cn(
                "caption-3 mt-1 inline-flex rounded-full px-2.5 py-0.5",
                permissionBadgeTone
              )}
            >
              {permissionLabel}
            </span>
          </div>
          <div>
            <p className="caption-5 text-[var(--text-secondary)]">Server schedule</p>
            <p className="title-4 mt-1 text-[var(--text-primary)]">
              {statusLoading
                ? "Checking..."
                : isSubscribed
                  ? `Active (${serverStatus?.syncedReminderCount ?? 0})`
                  : "Not connected"}
            </p>
          </div>
          <div className="col-span-2 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5">
            <span className="caption-4 inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <Globe size={14} strokeWidth={1.75} />
              Local timezone
            </span>
            <span className="caption-3 font-numeric text-[var(--text-primary)]">
              {env.timezone}
            </span>
          </div>
        </div>

        {/* Privacy Note */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-3">
          <ShieldCheck size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-[var(--activity)]" />
          <p className="caption-5 text-[var(--text-secondary)]">
            Privacy preserved: only your push endpoint, timezone, and active reminder schedule are
            stored on Supabase to deliver alerts. Water totals, habits, workouts, and sleep logs
            stay exclusively on your device.
          </p>
        </div>

        {/* Permission Denied / Unsupported Graceful Instructions */}
        {env.permission === "denied" ? (
          <div className="space-y-1.5 rounded-2xl border border-[var(--danger)] bg-[var(--danger-soft)] p-4">
            <p className="title-4 text-[var(--danger)]">Notifications are blocked</p>
            <p className="caption-2 text-[var(--text-primary)]">
              On iPhone, open <strong>Settings → Notifications → Cadence</strong> and turn on{" "}
              <strong>Allow Notifications</strong>. On desktop browsers, open site permissions next
              to the address bar and allow Notifications, then reload.
            </p>
            <p className="caption-5 text-[var(--text-secondary)]">
              In app reminders remain active whenever Cadence is open.
            </p>
          </div>
        ) : null}

        {!env.supportsPushManager || !env.supportsNotifications ? (
          <div className="space-y-1 rounded-2xl border border-[var(--warning)] bg-[var(--warning-soft)] p-4">
            <p className="title-4 text-[var(--warning)]">Web Push unavailable in this browser</p>
            <p className="caption-2 text-[var(--text-primary)]">
              Use Safari on iOS 16.4+ added to your Home Screen, or a modern HTTPS desktop browser,
              to receive lock screen push notifications. In app reminders still work below.
            </p>
          </div>
        ) : null}

        {/* Action Buttons */}
        <div className="space-y-2.5">
          {!isSubscribed ? (
            <button
              type="button"
              onClick={handleEnable}
              disabled={actionBusy !== null || env.iosInstallRequired || !env.canSubscribe}
              className="button-sm transition-surface flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-white hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:opacity-45"
            >
              <Bell size={17} strokeWidth={2} />
              <span>
                {actionBusy === "enable" ? "Enabling notifications..." : "Enable Notifications"}
              </span>
            </button>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2">
                <button
                  type="button"
                  onClick={handleSendTest}
                  disabled={actionBusy !== null}
                  className="button-sm transition-surface inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--accent)] px-3 py-2 text-white hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:opacity-50"
                >
                  <Send size={15} strokeWidth={2} />
                  <span>{actionBusy === "test" ? "Sending..." : "Test Notification"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleManualSync}
                  disabled={actionBusy !== null}
                  className="button-sm transition-surface inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] active:scale-[0.98] disabled:opacity-50"
                >
                  <RefreshCw size={15} strokeWidth={1.75} />
                  <span>{actionBusy === "sync" ? "Syncing..." : "Sync now"}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDisableOpen(true)}
                disabled={actionBusy !== null}
                className="button-sm transition-surface flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-2 text-[var(--danger)] active:scale-[0.98]"
              >
                <BellOff size={16} strokeWidth={1.75} />
                <span>Disable Notifications</span>
              </button>
            </div>
          )}
        </div>

        {/* In-App Fallback Switch */}
        <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
          <div>
            <p className="title-4 text-[var(--text-primary)]">In app reminders</p>
            <p className="caption-5 text-[var(--text-secondary)]">
              Always works locally while Cadence is open, even offline
            </p>
          </div>
          <Toggle
            checked={state.settings.inAppRemindersEnabled}
            onChange={(checked) => updateSettings({ inAppRemindersEnabled: checked })}
            label="In app reminders"
          />
        </div>

        {/* Honest Delivery Limitations Notice */}
        <div className="flex items-start gap-2 text-[var(--text-tertiary)]">
          <Info size={14} strokeWidth={1.75} className="mt-0.5 shrink-0" />
          <p className="caption-5">
            Delivery timing depends on internet connectivity, Apple Push Service, iOS Focus modes,
            Low Power Mode, and your device notification settings.
          </p>
        </div>
      </section>

      {/* Smart Reminder Schedules */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="title-2 text-[var(--text-primary)]">Scheduled reminders</h2>
            <p className="caption-4 text-[var(--text-secondary)]">
              Synced automatically in your local timezone
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setExamplesOpen(true)}
              className="button-xsm transition-surface min-h-[36px] shrink-0 whitespace-nowrap rounded-full bg-[var(--bg-surface-subtle)] px-3 py-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Examples
            </button>
            <button
              type="button"
              onClick={openNewReminder}
              className="button-xsm transition-surface inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-white hover:bg-[var(--accent-hover)] active:scale-[0.97]"
            >
              <Plus size={14} strokeWidth={2.2} />
              <span>Add</span>
            </button>
          </div>
        </div>

        {state.reminders.length === 0 ? (
          <div className="surface-card flex flex-col items-center rounded-2xl px-6 py-7 text-center">
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]">
              <Clock size={20} strokeWidth={1.75} />
            </span>
            <p className="title-3 text-[var(--text-primary)]">No reminders scheduled yet</p>
            <p className="body-6 mt-1 max-w-xs text-[var(--text-secondary)]">
              Add reminders for wake up, hydration, walks, workouts, meditation, study, or bedtime.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={openNewReminder}
                className="button-sm min-h-[42px] rounded-xl bg-[var(--accent)] px-4 py-2 text-white"
              >
                Create reminder
              </button>
              <button
                type="button"
                onClick={() => setExamplesOpen(true)}
                className="button-sm min-h-[42px] rounded-xl bg-[var(--bg-surface-subtle)] px-4 py-2 text-[var(--text-primary)]"
              >
                Use starter examples
              </button>
            </div>
          </div>
        ) : (
          <div className="surface-card divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl">
            {[...state.reminders]
              .sort((a, b) => a.time.localeCompare(b.time))
              .map((rem) => (
                <div
                  key={rem.id}
                  className={cn(
                    "space-y-2.5 px-3.5 py-3.5 min-[375px]:px-4",
                    !rem.enabled && "opacity-60"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]">
                        <ReminderCategoryIcon category={rem.category} size={17} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="title-4 font-numeric shrink-0 text-[var(--text-primary)]">
                            {formatTime12h(rem.time)}
                          </span>
                          <span className="title-4 line-clamp-2 break-words text-[var(--text-primary)]">
                            {rem.title}
                          </span>
                        </div>
                        {rem.message && rem.message !== rem.title ? (
                          <p className="caption-2 mt-0.5 break-words text-[var(--text-secondary)]">
                            {rem.message}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <Toggle
                      checked={rem.enabled}
                      onChange={(enabled) => updateReminder({ ...rem, enabled })}
                      label={`Toggle ${rem.title}`}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pl-12">
                    <p className="caption-5 text-[var(--text-tertiary)]">
                      {rem.days.length === 7
                        ? "Daily"
                        : rem.days.map((d) => WEEKDAYS[d].short).join(", ")}
                    </p>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditReminder(rem)}
                        aria-label={`Edit ${rem.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
                      >
                        <Pencil size={15} strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(rem)}
                        aria-label={`Delete ${rem.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                      >
                        <Trash2 size={15} strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>

      {/* iPhone Setup Reference Card (Always available for users visiting from desktop/iOS) */}
      {!env.iosInstallRequired ? (
        <section className="surface-card space-y-2 rounded-2xl p-4">
          <div className="flex items-center gap-2">
            <Smartphone size={16} strokeWidth={1.75} className="text-[var(--accent)]" />
            <h3 className="title-4 text-[var(--text-primary)]">Using Cadence on iPhone</h3>
          </div>
          <p className="caption-2 text-[var(--text-secondary)]">
            On iPhone (iOS 16.4+), open Cadence over HTTPS in Safari, tap{" "}
            <strong>Share → Add to Home Screen</strong>, launch from the Home Screen icon, and tap{" "}
            <strong>Enable Notifications</strong>.
          </p>
        </section>
      ) : null}

      {/* Recent Server Delivery Status */}
      {serverStatus && serverStatus.recentDeliveries.length > 0 ? (
        <section className="surface-card space-y-2.5 rounded-2xl p-4">
          <h3 className="title-4 text-[var(--text-primary)]">Recent delivery log</h3>
          <div className="divide-y divide-[var(--border-subtle)]">
            {serverStatus.recentDeliveries.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="caption-1 truncate text-[var(--text-primary)]">{log.title}</p>
                  {log.error_message ? (
                    <p className="caption-5 truncate text-[var(--danger)]">{log.error_message}</p>
                  ) : null}
                </div>
                <span
                  className={cn(
                    "caption-5 shrink-0 rounded-full px-2.5 py-0.5 capitalize",
                    log.status === "sent" && "bg-[var(--activity-soft)] text-[var(--activity)]",
                    log.status === "retry_scheduled" &&
                      "bg-[var(--warning-soft)] text-[var(--warning)]",
                    (log.status === "failed" || log.status === "expired_subscription") &&
                      "bg-[var(--danger-soft)] text-[var(--danger)]",
                    log.status === "pending" && "bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
                  )}
                >
                  {log.status.replace("_", " ")}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Add / Edit Smart Reminder Sheet */}
      <BottomSheet
        open={reminderModalOpen}
        onClose={() => setReminderModalOpen(false)}
        title={editingReminder ? "Edit reminder" : "New reminder"}
        subtitle="Delivered in your local timezone even when Cadence is closed."
      >
        <form onSubmit={handleSaveReminder} className="space-y-4">
          {remFormError ? (
            <div className="caption-1 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-[var(--danger)]">
              {remFormError}
            </div>
          ) : null}

          <div>
            <span className="title-4 mb-2 block text-[var(--text-primary)]">Category</span>
            <div className="grid grid-cols-2 gap-2">
              {REMINDER_CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => handleCategoryPick(cat.value)}
                  className={cn(
                    "caption-1 transition-surface flex min-h-[38px] min-w-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-left active:scale-[0.98] max-[359px]:text-xs min-[375px]:gap-2 min-[375px]:px-3",
                    remCategory === cat.value
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
                  )}
                >
                  <ReminderCategoryIcon category={cat.value} size={15} />
                  <span className="truncate">{cat.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="push-rem-title" className="title-4 mb-1.5 block text-[var(--text-primary)]">
              Reminder title
            </label>
            <input
              id="push-rem-title"
              type="text"
              maxLength={120}
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
              placeholder="Morning walk, Drink water, Meditation"
              className="body-3 min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
              required
            />
          </div>

          <div>
            <label htmlFor="push-rem-msg" className="title-4 mb-1.5 block text-[var(--text-primary)]">
              Notification message
            </label>
            <input
              id="push-rem-msg"
              type="text"
              maxLength={240}
              value={remMessage}
              onChange={(e) => setRemMessage(e.target.value)}
              placeholder="Your morning walk is waiting."
              className="body-3 min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
            <div className="min-w-0">
              <label htmlFor="push-rem-time" className="title-4 mb-1.5 block text-[var(--text-primary)]">
                Time
              </label>
              <input
                id="push-rem-time"
                type="time"
                value={remTime}
                onChange={(e) => setRemTime(e.target.value)}
                className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
                required
              />
            </div>

            <div>
              <span className="title-4 mb-1.5 block text-[var(--text-primary)]">Frequency</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(["daily", "weekly"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => handleFrequencyChange(f)}
                    className={cn(
                      "button-sm min-h-[44px] rounded-xl border capitalize",
                      remFrequency === f
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
                    )}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <span className="title-4 mb-2 block text-[var(--text-primary)]">Repeating weekdays</span>
            <div className="grid grid-cols-7 gap-1 min-[375px]:gap-1.5">
              {WEEKDAYS.map((wd) => {
                const active = remDays.includes(wd.value);
                return (
                  <button
                    key={wd.value}
                    type="button"
                    onClick={() => {
                      const next = remDays.includes(wd.value)
                        ? remDays.filter((d) => d !== wd.value)
                        : [...remDays, wd.value].sort();
                      setRemDays(next);
                      setRemFrequency(next.length === 7 ? "daily" : "weekly");
                    }}
                    aria-label={wd.full}
                    aria-pressed={active}
                    className={cn(
                      "button-sm mx-auto flex aspect-square w-full max-w-[40px] items-center justify-center rounded-full border",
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
          </div>

          {/* Optional link to specific Routine or Habit for 1-tap completion when tapping notification */}
          {state.routines.length > 0 || state.habits.length > 0 ? (
            <div>
              <label htmlFor="push-rem-link" className="title-4 mb-1.5 block text-[var(--text-primary)]">
                Link to routine or habit (optional)
              </label>
              <select
                id="push-rem-link"
                value={remLinkedValue}
                onChange={(e) => setRemLinkedValue(e.target.value)}
                className="body-3 min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
              >
                <option value="">Open category section automatically</option>
                {state.routines.length > 0 ? (
                  <optgroup label="Routines">
                    {state.routines.map((r) => (
                      <option key={r.id} value={`routine::${r.id}`}>
                        Routine: {r.title}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {state.habits.length > 0 ? (
                  <optgroup label="Habits">
                    {state.habits.map((h) => (
                      <option key={h.id} value={`habit::${h.id}`}>
                        Habit: {h.title}
                      </option>
                    ))}
                  </optgroup>
                ) : null}
              </select>
            </div>
          ) : null}

          <div className="flex items-center justify-between rounded-2xl bg-[var(--bg-surface-subtle)] px-4 py-3">
            <span className="title-4 text-[var(--text-primary)]">Enabled</span>
            <Toggle checked={remEnabled} onChange={setRemEnabled} label="Reminder enabled" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReminderModalOpen(false)}
              className="button-sm min-h-[44px] rounded-xl bg-[var(--bg-surface-subtle)] px-4 py-2 text-[var(--text-primary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="button-sm inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-5 py-2 text-white"
            >
              <CheckCircle2 size={16} strokeWidth={2} />
              <span>{editingReminder ? "Save changes" : "Save reminder"}</span>
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Starter Example Reminders Picker */}
      <BottomSheet
        open={examplesOpen}
        onClose={() => setExamplesOpen(false)}
        title="Starter reminders"
        subtitle="Select any example reminders to add and customize anytime."
      >
        <div className="space-y-2">
          {EXAMPLE_PUSH_REMINDERS.map((item) => {
            const selected = selectedExamples.includes(item.key);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  setSelectedExamples((prev) =>
                    prev.includes(item.key)
                      ? prev.filter((k) => k !== item.key)
                      : [...prev, item.key]
                  )
                }
                className={cn(
                  "transition-surface flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left",
                  selected
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]"
                )}
              >
                <div className="min-w-0 pr-3">
                  <p className="title-4 font-numeric text-[var(--text-primary)]">
                    {formatTime12h(item.time)} — {item.title}
                  </p>
                  <p className="caption-5 text-[var(--text-secondary)]">{item.message}</p>
                </div>
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border",
                    selected
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--border-strong)]"
                  )}
                >
                  {selected ? <Check size={14} strokeWidth={2.5} /> : null}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-5 flex items-center justify-between">
          <span className="caption-2 text-[var(--text-secondary)]">
            {selectedExamples.length} selected
          </span>
          <button
            type="button"
            disabled={selectedExamples.length === 0}
            onClick={handleAddStarterReminders}
            className="button-sm inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-5 py-2 text-white disabled:opacity-40"
          >
            <Sparkles size={16} strokeWidth={1.75} />
            <span>Add selected</span>
          </button>
        </div>
      </BottomSheet>

      <ConfirmDialog
        open={confirmDisableOpen}
        onClose={() => setConfirmDisableOpen(false)}
        title="Disable push notifications?"
        description="This unsubscribes this device and removes your scheduled push reminders from the notification server. Your local routines and health records stay untouched."
        confirmLabel="Disable notifications"
        destructive
        busy={actionBusy === "disable"}
        onConfirm={handleDisable}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete reminder?"
        description={deleteTarget ? `Remove "${deleteTarget.title}" from your reminders?` : ""}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          await removeReminder(deleteTarget.id);
          setDeleteTarget(null);
          showToast("Reminder deleted");
        }}
      />
    </div>
  );
}
