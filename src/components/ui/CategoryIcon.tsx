"use client";

import React from "react";
import {
  AlarmClock,
  Bell,
  BookOpen,
  Briefcase,
  Droplets,
  Dumbbell,
  Footprints,
  Heart,
  Moon,
  Sparkles,
  Sun,
  Sunset,
  User,
  Wind,
} from "lucide-react";
import type { ReminderCategory, RoutineCategory, TaskCategory } from "@/types";
import { ROUTINE_CATEGORY_MAP } from "@/lib/constants";
import { cn } from "@/lib/cn";

export function CategoryIcon({
  category,
  size = 18,
  className,
}: {
  category: RoutineCategory;
  size?: number;
  className?: string;
}) {
  const props = { size, strokeWidth: 1.75, className };
  switch (category) {
    case "morning":
      return <Sun {...props} />;
    case "health":
      return <Heart {...props} />;
    case "fitness":
      return <Dumbbell {...props} />;
    case "hydration":
      return <Droplets {...props} />;
    case "meditation":
      return <Wind {...props} />;
    case "study":
      return <BookOpen {...props} />;
    case "work":
      return <Briefcase {...props} />;
    case "personal":
      return <User {...props} />;
    case "evening":
      return <Sunset {...props} />;
    case "sleep":
      return <Moon {...props} />;
  }
}

export function CategoryBadge({
  category,
  size = "md",
}: {
  category: RoutineCategory;
  size?: "sm" | "md";
}) {
  const meta = ROUTINE_CATEGORY_MAP[category];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-xl",
        meta.accentBg,
        meta.accentText,
        size === "sm" ? "h-8 w-8 rounded-lg" : "h-10 w-10 rounded-xl"
      )}
      aria-hidden="true"
    >
      <CategoryIcon category={category} size={size === "sm" ? 16 : 18} />
    </span>
  );
}

export function TaskCategoryIcon({
  category,
  size = 16,
  className,
}: {
  category: TaskCategory;
  size?: number;
  className?: string;
}) {
  const props = { size, strokeWidth: 1.75, className };
  switch (category) {
    case "study":
      return <BookOpen {...props} />;
    case "work":
      return <Briefcase {...props} />;
    case "personal":
      return <User {...props} />;
    case "daily":
      return <Sparkles {...props} />;
  }
}

export function ReminderCategoryIcon({
  category,
  size = 18,
  className,
}: {
  category: ReminderCategory;
  size?: number;
  className?: string;
}) {
  const props = { size, strokeWidth: 1.75, className };
  switch (category) {
    case "wakeup":
      return <AlarmClock {...props} />;
    case "water":
      return <Droplets {...props} />;
    case "walking":
      return <Footprints {...props} />;
    case "meditation":
      return <Wind {...props} />;
    case "exercise":
      return <Dumbbell {...props} />;
    case "study":
      return <BookOpen {...props} />;
    case "work":
      return <Briefcase {...props} />;
    case "habit":
      return <Sparkles {...props} />;
    case "sleep":
      return <Moon {...props} />;
    case "custom":
      return <Bell {...props} />;
  }
}
