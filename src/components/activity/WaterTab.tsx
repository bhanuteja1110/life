"use client";

import React, { useMemo, useState } from "react";
import { Droplets, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Bar,
  BarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { WaterEntry } from "@/types";
import { useApp } from "@/context/AppContext";
import { computeDaySummary, computeWeeklyAnalytics } from "@/lib/analytics";
import { WATER_QUICK_AMOUNTS } from "@/lib/constants";
import { formatTime12h } from "@/lib/date";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

export function WaterTab() {
  const {
    state,
    todayKey,
    addWater,
    updateWater,
    removeWater,
    updateSettings,
    showToast,
  } = useApp();

  const [customAmount, setCustomAmount] = useState("");
  const [customError, setCustomError] = useState<string | null>(null);
  const [editingEntry, setEditingEntry] = useState<WaterEntry | null>(null);
  const [editAmountStr, setEditAmountStr] = useState("");
  const [editTimeStr, setEditTimeStr] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<WaterEntry | null>(null);
  const [goalSheetOpen, setGoalSheetOpen] = useState(false);
  const [goalInput, setGoalInput] = useState(String(state.settings.waterGoalMl));

  const todaySummary = useMemo(
    () => computeDaySummary(todayKey, todayKey, state),
    [todayKey, state]
  );

  const weekly = useMemo(
    () => computeWeeklyAnalytics(todayKey, state),
    [todayKey, state]
  );

  const handleQuickAdd = async (ml: number) => {
    await addWater(ml, todayKey);
    showToast(`Added ${ml} ml`, "success");
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customAmount);
    if (!Number.isFinite(val) || val < 10 || val > 5000) {
      setCustomError("Enter an amount between 10 and 5,000 ml.");
      return;
    }
    setCustomError(null);
    await addWater(Math.round(val), todayKey);
    setCustomAmount("");
    showToast(`Added ${Math.round(val)} ml`, "success");
  };

  const openEditEntry = (entry: WaterEntry) => {
    setEditingEntry(entry);
    setEditAmountStr(String(entry.amountMl));
    setEditTimeStr(entry.loggedAt);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    const val = Number(editAmountStr);
    if (!Number.isFinite(val) || val < 10 || val > 5000) return;
    await updateWater({
      ...editingEntry,
      amountMl: Math.round(val),
      loggedAt: editTimeStr || editingEntry.loggedAt,
    });
    setEditingEntry(null);
    showToast("Water entry updated", "success");
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(goalInput);
    if (!Number.isFinite(val) || val < 250 || val > 10000) return;
    await updateSettings({ waterGoalMl: Math.round(val) });
    setGoalSheetOpen(false);
    showToast("Daily water target updated", "success");
  };

  return (
    <div className="space-y-4">
      {/* Main Hydration Progress Card */}
      <section className="surface-card rounded-3xl p-4 min-[375px]:p-5">
        <div className="flex items-center justify-between gap-3 min-[375px]:gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5 min-[375px]:gap-2">
              <span className="caption-3 uppercase tracking-wider text-[var(--water)]">
                Hydration today
              </span>
              <button
                type="button"
                onClick={() => {
                  setGoalInput(String(state.settings.waterGoalMl));
                  setGoalSheetOpen(true);
                }}
                className="caption-4 whitespace-nowrap rounded-full bg-[var(--bg-surface-subtle)] px-2.5 py-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Edit target
              </button>
            </div>

            <div className="space-y-1">
              <p className="heading-5 font-numeric text-[var(--text-primary)]">
                {todaySummary.waterConsumedMl.toLocaleString()} ml
              </p>
              <p className="caption-2 font-numeric text-[var(--text-secondary)]">
                Daily goal: {todaySummary.waterGoalMl.toLocaleString()} ml
              </p>
              <p className="caption-2 font-numeric text-[var(--text-secondary)]">
                {todaySummary.waterRemainingMl === 0
                  ? "Daily target reached"
                  : `Remaining: ${todaySummary.waterRemainingMl.toLocaleString()} ml`}
              </p>
            </div>
          </div>

          <ProgressRing
            value={todaySummary.waterPercent}
            size={100}
            strokeWidth={9}
            color="var(--water)"
          >
            <Droplets size={18} strokeWidth={1.75} className="text-[var(--water)]" />
            <span className="title-4 font-numeric mt-0.5 text-[var(--text-primary)]">
              {todaySummary.waterPercent}%
            </span>
          </ProgressRing>
        </div>

        {/* Quick-add buttons */}
        <div className="mt-5 grid grid-cols-3 gap-1.5 min-[375px]:gap-2">
          {WATER_QUICK_AMOUNTS.map((ml) => (
            <button
              key={ml}
              type="button"
              onClick={() => handleQuickAdd(ml)}
              className="button-sm font-numeric transition-surface min-h-[44px] whitespace-nowrap rounded-xl border border-[var(--border-subtle)] bg-[var(--water-soft)] px-1.5 py-2 text-[var(--water)] hover:opacity-90 active:scale-[0.97] min-[375px]:px-3"
            >
              +{ml} ml
            </button>
          ))}
        </div>

        {/* Custom quantity form */}
        <form onSubmit={handleCustomSubmit} className="mt-3 flex items-center gap-2">
          <input
            type="number"
            inputMode="numeric"
            min={10}
            max={5000}
            value={customAmount}
            onChange={(e) => setCustomAmount(e.target.value)}
            placeholder="Custom amount (ml)"
            aria-label="Custom water amount in milliliters"
            className="body-3 font-numeric min-h-[44px] min-w-0 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)]"
          />
          <button
            type="submit"
            className="button-sm transition-surface inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-[var(--accent)] px-4 py-2 text-white hover:bg-[var(--accent-hover)] active:scale-[0.98]"
          >
            <Plus size={16} strokeWidth={2} />
            <span>Add</span>
          </button>
        </form>
        {customError ? (
          <p className="caption-4 mt-1.5 text-[var(--danger)]">{customError}</p>
        ) : null}

        <p className="caption-5 mt-4 text-[var(--text-tertiary)]">
          Individual hydration needs vary with body size, weather, and activity. Set a personal
          target that suits your day.
        </p>
      </section>

      {/* Today's Entries (Editable / Removable) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="title-3 text-[var(--text-primary)]">Today&apos;s log</h2>
          <span className="caption-4 font-numeric text-[var(--text-secondary)]">
            {todaySummary.waterEntries.length}{" "}
            {todaySummary.waterEntries.length === 1 ? "entry" : "entries"}
          </span>
        </div>

        {todaySummary.waterEntries.length === 0 ? (
          <div className="surface-card rounded-2xl px-4 py-5 text-center">
            <p className="caption-2 text-[var(--text-secondary)]">
              No water recorded yet today. Tap a quick button above to log your first glass.
            </p>
          </div>
        ) : (
          <div className="surface-card divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl">
            {todaySummary.waterEntries.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--water-soft)] text-[var(--water)]">
                    <Droplets size={16} strokeWidth={1.75} />
                  </span>
                  <div>
                    <p className="title-4 font-numeric text-[var(--text-primary)]">
                      {entry.amountMl.toLocaleString()} ml
                    </p>
                    <p className="caption-5 font-numeric text-[var(--text-secondary)]">
                      {formatTime12h(entry.loggedAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditEntry(entry)}
                    aria-label={`Edit ${entry.amountMl} ml water entry`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
                  >
                    <Pencil size={15} strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(entry)}
                    aria-label={`Delete ${entry.amountMl} ml water entry`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                  >
                    <Trash2 size={15} strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 7-Day Hydration History Chart */}
      <section className="surface-card rounded-2xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="title-3 text-[var(--text-primary)]">Last 7 days</h2>
            <p className="caption-5 font-numeric text-[var(--text-secondary)]">
              {weekly.avgWaterMl > 0
                ? `Average ${weekly.avgWaterMl.toLocaleString()} ml on logged days`
                : "Daily hydration history"}
            </p>
          </div>
        </div>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weekly.days} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--text-tertiary)", fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--text-tertiary)", fontSize: 11 }}
              />
              <Tooltip
                cursor={{ fill: "var(--bg-surface-subtle)" }}
                contentStyle={{
                  backgroundColor: "var(--bg-surface-elevated)",
                  borderColor: "var(--border-strong)",
                  borderRadius: "12px",
                  fontSize: "12px",
                }}
                formatter={(val: number) => [`${val.toLocaleString()} ml`, "Water"]}
              />
              <ReferenceLine
                y={state.settings.waterGoalMl}
                stroke="var(--water)"
                strokeDasharray="4 4"
                strokeOpacity={0.6}
              />
              <Bar dataKey="waterMl" fill="var(--water)" radius={[6, 6, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Edit Water Entry Sheet */}
      <BottomSheet
        open={Boolean(editingEntry)}
        onClose={() => setEditingEntry(null)}
        title="Edit water entry"
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label htmlFor="edit-water-ml" className="title-4 mb-1.5 block text-[var(--text-primary)]">
              Amount (ml)
            </label>
            <input
              id="edit-water-ml"
              type="number"
              inputMode="numeric"
              min={10}
              max={5000}
              value={editAmountStr}
              onChange={(e) => setEditAmountStr(e.target.value)}
              className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
              required
            />
          </div>
          <div>
            <label htmlFor="edit-water-time" className="title-4 mb-1.5 block text-[var(--text-primary)]">
              Time
            </label>
            <input
              id="edit-water-time"
              type="time"
              value={editTimeStr}
              onChange={(e) => setEditTimeStr(e.target.value)}
              className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingEntry(null)}
              className="button-sm min-h-[44px] rounded-xl bg-[var(--bg-surface-subtle)] px-4 py-2 text-[var(--text-primary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="button-sm min-h-[44px] rounded-xl bg-[var(--accent)] px-5 py-2 text-white"
            >
              Save
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Edit Daily Water Target Sheet */}
      <BottomSheet
        open={goalSheetOpen}
        onClose={() => setGoalSheetOpen(false)}
        title="Daily water target"
        subtitle="Set a target that matches your routine and climate."
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <div>
            <label htmlFor="water-goal-input" className="title-4 mb-1.5 block text-[var(--text-primary)]">
              Target (ml)
            </label>
            <input
              id="water-goal-input"
              type="number"
              inputMode="numeric"
              step={100}
              min={250}
              max={10000}
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              className="body-3 font-numeric min-h-[44px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[var(--text-primary)]"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setGoalSheetOpen(false)}
              className="button-sm min-h-[44px] rounded-xl bg-[var(--bg-surface-subtle)] px-4 py-2 text-[var(--text-primary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="button-sm min-h-[44px] rounded-xl bg-[var(--accent)] px-5 py-2 text-white"
            >
              Save target
            </button>
          </div>
        </form>
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Remove water entry?"
        description={
          deleteTarget
            ? `Delete the ${deleteTarget.amountMl} ml entry recorded at ${formatTime12h(
                deleteTarget.loggedAt
              )}?`
            : ""
        }
        confirmLabel="Remove"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          await removeWater(deleteTarget.id);
          setDeleteTarget(null);
          showToast("Water entry removed");
        }}
      />
    </div>
  );
}
