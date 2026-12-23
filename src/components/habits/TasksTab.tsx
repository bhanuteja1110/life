"use client";

import React, { useMemo, useState } from "react";
import { Check, CheckSquare, Pencil, Plus, Trash2 } from "lucide-react";
import type { PersonalTask, TaskCategory } from "@/types";
import { useApp } from "@/context/AppContext";
import { TASK_CATEGORIES, TASK_PRIORITIES } from "@/lib/constants";
import { formatDateShort, formatTime12h } from "@/lib/date";
import { TaskCategoryIcon } from "@/components/ui/CategoryIcon";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { TaskFormSheet } from "@/components/forms/TaskFormSheet";
import { cn } from "@/lib/cn";

type ScopeFilter = "today" | "upcoming" | "completed" | "all";

export function TasksTab() {
  const { state, todayKey, addTask, updateTask, toggleTask, removeTask, showToast } = useApp();

  const [scope, setScope] = useState<ScopeFilter>("today");
  const [categoryFilter, setCategoryFilter] = useState<TaskCategory | "all">("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<PersonalTask | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PersonalTask | null>(null);

  const filteredTasks = useMemo(() => {
    return state.tasks
      .filter((t) => {
        if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
        if (scope === "today") return t.dateKey === todayKey;
        if (scope === "upcoming") return t.dateKey > todayKey && !t.completed;
        if (scope === "completed") return t.completed;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (a.dateKey !== b.dateKey) return a.dateKey.localeCompare(b.dateKey);
        if (a.time && b.time) return a.time.localeCompare(b.time);
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [state.tasks, scope, categoryFilter, todayKey]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="caption-4 text-[var(--text-secondary)]">
          Lightweight personal study and work tasks
        </p>
        <button
          type="button"
          onClick={() => {
            setEditingTask(null);
            setFormOpen(true);
          }}
          className="button-xsm transition-surface inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-white hover:bg-[var(--accent-hover)] active:scale-[0.97]"
        >
          <Plus size={14} strokeWidth={2.2} />
          <span>New task</span>
        </button>
      </div>

      {/* Scope chips */}
      <div className="no-scrollbar scroll-fade-x flex items-center gap-1.5 overflow-x-auto pr-5 pb-1">
        {(
          [
            { value: "today", label: "Today" },
            { value: "upcoming", label: "Upcoming" },
            { value: "completed", label: "Completed" },
            { value: "all", label: "All" },
          ] as const
        ).map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setScope(item.value)}
            className={cn(
              "caption-1 transition-surface shrink-0 rounded-full border px-3 py-1.5 active:scale-[0.97]",
              scope === item.value
                ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Category filter */}
      <div className="no-scrollbar scroll-fade-x flex items-center gap-1.5 overflow-x-auto pr-5">
        <button
          type="button"
          onClick={() => setCategoryFilter("all")}
          className={cn(
            "caption-4 transition-surface shrink-0 rounded-lg px-2.5 py-1",
            categoryFilter === "all"
              ? "bg-[var(--bg-surface-hover)] text-[var(--text-primary)]"
              : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
          )}
        >
          All categories
        </button>
        {TASK_CATEGORIES.map((c) => (
          <button
            key={c.value}
            type="button"
            onClick={() => setCategoryFilter(c.value)}
            className={cn(
              "caption-4 transition-surface shrink-0 rounded-lg px-2.5 py-1",
              categoryFilter === c.value
                ? "bg-[var(--bg-surface-hover)] text-[var(--text-primary)]"
                : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
            )}
          >
            {c.label}
          </button>
        ))}
      </div>

      {filteredTasks.length === 0 ? (
        <EmptyState
          icon={<CheckSquare size={22} strokeWidth={1.75} />}
          title="No tasks here"
          description="Add focused study, work, or personal tasks to keep daily commitments clear."
          action={
            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setFormOpen(true);
              }}
              className="button-sm transition-surface min-h-[42px] rounded-xl bg-[var(--accent)] px-4 py-2 text-white hover:bg-[var(--accent-hover)]"
            >
              Add task
            </button>
          }
        />
      ) : (
        <div className="surface-card divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl">
          {filteredTasks.map((task) => {
            const priorityMeta = TASK_PRIORITIES.find((p) => p.value === task.priority);
            return (
              <div key={task.id} className="flex items-start gap-3 px-4 py-3.5">
                <button
                  type="button"
                  onClick={() => toggleTask(task.id)}
                  aria-label={
                    task.completed ? `Mark ${task.title} incomplete` : `Complete ${task.title}`
                  }
                  className={cn(
                    "transition-surface mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border active:scale-[0.92]",
                    task.completed
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                  )}
                >
                  {task.completed ? <Check size={14} strokeWidth={2.5} /> : null}
                </button>

                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "title-4 line-clamp-2 break-words text-[var(--text-primary)]",
                      task.completed && "line-through opacity-60"
                    )}
                  >
                    {task.title}
                  </p>
                  {task.description ? (
                    <p className="caption-5 mt-0.5 text-[var(--text-secondary)]">
                      {task.description}
                    </p>
                  ) : null}
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="caption-5 inline-flex items-center gap-1 text-[var(--text-secondary)]">
                      <TaskCategoryIcon category={task.category} size={12} />
                      <span className="capitalize">{task.category}</span>
                    </span>
                    <span className="caption-5 font-numeric text-[var(--text-tertiary)]">
                      {task.dateKey === todayKey ? "Today" : formatDateShort(task.dateKey)}
                      {task.time ? ` · ${formatTime12h(task.time)}` : ""}
                    </span>
                    {priorityMeta ? (
                      <span
                        className={cn("caption-5 rounded-full px-2 py-0.5", priorityMeta.className)}
                      >
                        {priorityMeta.label}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTask(task);
                      setFormOpen(true);
                    }}
                    aria-label={`Edit ${task.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)]"
                  >
                    <Pencil size={15} strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(task)}
                    aria-label={`Delete ${task.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                  >
                    <Trash2 size={15} strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TaskFormSheet
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingTask(null);
        }}
        defaultDateKey={todayKey}
        initial={editingTask}
        onSave={async (data, existing) => {
          if (existing) {
            await updateTask({ ...existing, ...data });
            showToast("Task updated", "success");
          } else {
            await addTask(data);
            showToast("Task added", "success");
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete task?"
        description={deleteTarget ? `Permanently delete "${deleteTarget.title}"?` : ""}
        confirmLabel="Delete task"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          await removeTask(deleteTarget.id);
          setDeleteTarget(null);
          showToast("Task deleted");
        }}
      />
    </div>
  );
}
