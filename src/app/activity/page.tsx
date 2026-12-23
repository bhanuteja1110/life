"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { PageLoadingSkeleton } from "@/components/ui/Skeleton";
import { WaterTab } from "@/components/activity/WaterTab";
import { FitnessTab } from "@/components/activity/FitnessTab";
import { MeditationTab } from "@/components/activity/MeditationTab";
import { SleepTab } from "@/components/activity/SleepTab";

type ActivitySection = "water" | "fitness" | "meditation" | "sleep";

function ActivityPageInner() {
  const searchParams = useSearchParams();
  const { isLoading } = useApp();
  const param = searchParams.get("tab");
  const [section, setSection] = useState<ActivitySection>(
    param === "fitness" || param === "meditation" || param === "sleep" ? param : "water"
  );

  useEffect(() => {
    const next = searchParams.get("tab");
    if (next === "water" || next === "fitness" || next === "meditation" || next === "sleep") {
      setSection(next);
    }
  }, [searchParams]);

  if (isLoading) return <PageLoadingSkeleton />;

  return (
    <div className="animate-page-enter space-y-5 py-4">
      <header>
        <h1 className="heading-5 text-[var(--text-primary)]">Health & Activity</h1>
        <p className="caption-2 mt-0.5 text-[var(--text-secondary)]">
          Track hydration, movement, mindfulness, and sleep.
        </p>
      </header>

      <SegmentedControl<ActivitySection>
        value={section}
        onChange={setSection}
        ariaLabel="Health trackers"
        options={[
          { value: "water", label: "Water" },
          { value: "fitness", label: "Fitness" },
          { value: "meditation", label: "Meditate" },
          { value: "sleep", label: "Sleep" },
        ]}
      />

      {section === "water" ? <WaterTab /> : null}
      {section === "fitness" ? <FitnessTab /> : null}
      {section === "meditation" ? <MeditationTab /> : null}
      {section === "sleep" ? <SleepTab /> : null}
    </div>
  );
}

export default function ActivityPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <ActivityPageInner />
    </Suspense>
  );
}
