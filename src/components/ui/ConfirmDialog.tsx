"use client";

import React from "react";
import { BottomSheet } from "./BottomSheet";

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  busy = false,
}: ConfirmDialogProps) {
  return (
    <BottomSheet open={open} onClose={onClose} title={title} maxWidthClass="max-w-sm">
      <p className="body-6 text-[var(--text-secondary)]">{description}</p>
      <div className="mt-6 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="button-sm transition-surface min-h-[44px] rounded-xl bg-[var(--bg-surface-subtle)] px-4 py-2 text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] active:scale-[0.98]"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className={`button-sm transition-surface min-h-[44px] rounded-xl px-4 py-2 text-white active:scale-[0.98] disabled:opacity-50 ${
            destructive
              ? "bg-[var(--danger)] hover:opacity-90"
              : "bg-[var(--accent)] hover:bg-[var(--accent-hover)]"
          }`}
        >
          {busy ? "Working..." : confirmLabel}
        </button>
      </div>
    </BottomSheet>
  );
}
