"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { PageLoadingSkeleton } from "@/components/ui/Skeleton";
import { HabitsTab } from "@/components/habits/HabitsTab";
import { RoutineBuilderTab } from "@/components/habits/RoutineBuilderTab";
import { TasksTab } from "@/components/habits/TasksTab";

type HabitsSection = "habits" | "routine" | "tasks";

function HabitsPageInner() {
  const searchParams = useSearchParams();
  const { isLoading } = useApp();
  const initialTab = searchParams.get("tab");
  const [section, setSection] = useState<HabitsSection>(
    initialTab === "routine" || initialTab === "tasks" ? initialTab : "habits"
  );

  useEffect(() => {
    const param = searchParams.get("tab");
    if (param === "routine" || param === "tasks" || param === "habits") {
      setSection(param);
    }
  }, [searchParams]);

  if (isLoading) return <PageLoadingSkeleton />;

  return (
    <div className="animate-page-enter space-y-5 py-4">
      <header>
        <h1 className="heading-5 text-[var(--text-primary)]">Habits & Routines</h1>
        <p className="caption-2 mt-0.5 text-[var(--text-secondary)]">
          Manage recurring habits, daily schedules, and personal tasks.
        </p>
      </header>

      <SegmentedControl<HabitsSection>
        value={section}
        onChange={setSection}
        ariaLabel="Habits sections"
        options={[
          { value: "habits", label: "Habits" },
          { value: "routine", label: "Routines" },
          { value: "tasks", label: "Tasks" },
        ]}
      />

      {section === "habits" ? <HabitsTab /> : null}
      {section === "routine" ? <RoutineBuilderTab /> : null}
      {section === "tasks" ? <TasksTab /> : null}
    </div>
  );
}

export default function HabitsPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <HabitsPageInner />
    </Suspense>
  );
}
