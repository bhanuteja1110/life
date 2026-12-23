"use client";

import React from "react";
import { cn } from "@/lib/cn";

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}

export function Toggle({ checked, onChange, label, disabled }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "transition-surface relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-[var(--accent)]" : "bg-[var(--bg-surface-hover)]"
      )}
    >
      <span
        className={cn(
          "transition-apple pointer-events-none block h-6 w-6 rounded-full bg-white shadow-xs",
          checked ? "translate-x-5" : "translate-x-0"
        )}
      />
    </button>
  );
}
