"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { PageLoadingSkeleton } from "@/components/ui/Skeleton";
import { AnalyticsTab } from "@/components/insights/AnalyticsTab";
import { CalendarHistoryTab } from "@/components/insights/CalendarHistoryTab";

type InsightsSection = "overview" | "calendar";

function InsightsPageInner() {
  const searchParams = useSearchParams();
  const { isLoading } = useApp();
  const param = searchParams.get("tab");
  const [section, setSection] = useState<InsightsSection>(
    param === "calendar" ? "calendar" : "overview"
  );

  useEffect(() => {
    const next = searchParams.get("tab");
    if (next === "calendar" || next === "overview") {
      setSection(next);
    }
  }, [searchParams]);

  if (isLoading) return <PageLoadingSkeleton />;

  return (
    <div className="animate-page-enter space-y-5 py-4">
      <header>
        <h1 className="heading-5 text-[var(--text-primary)]">Insights & History</h1>
        <p className="caption-2 mt-0.5 text-[var(--text-secondary)]">
          Understand your consistency from your recorded daily data.
        </p>
      </header>

      <SegmentedControl<InsightsSection>
        value={section}
        onChange={setSection}
        ariaLabel="Insights sections"
        options={[
          { value: "overview", label: "Analytics" },
          { value: "calendar", label: "Calendar" },
        ]}
      />

      {section === "overview" ? <AnalyticsTab /> : <CalendarHistoryTab />}
    </div>
  );
}

export default function InsightsPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <InsightsPageInner />
    </Suspense>
  );
}
