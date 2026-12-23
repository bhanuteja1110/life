"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  CheckCircle2,
  Plus,
  Settings,
  Sun,
  WifiOff,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { formatTime12h } from "@/lib/date";
import { cn } from "@/lib/cn";
import { QuickAddSheet } from "./QuickAddSheet";
import { OnboardingModal } from "./OnboardingModal";
import { NotificationActionBanner } from "./NotificationActionBanner";

const NAV_ITEMS = [
  { href: "/", label: "Today", icon: Sun },
  { href: "/habits", label: "Habits", icon: CheckCircle2 },
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/insights", label: "Insights", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    state,
    isLoading,
    isOffline,
    activeReminder,
    dismissActiveReminder,
    toast,
    showToast,
  } = useApp();

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [onboardingDismissedLocally, setOnboardingDismissedLocally] = useState(false);

  // Listen for Service Worker notification click deep-links & subscription rotation events
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      if (!event.data || typeof event.data !== "object") return;
      if (event.data.type === "CADENCE_NOTIFICATION_CLICK" && typeof event.data.url === "string") {
        router.push(event.data.url);
      } else if (event.data.type === "CADENCE_PUSH_SUBSCRIPTION_CHANGED") {
        showToast("Notification subscription changed. Open Notifications to reconnect.");
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [router, showToast]);

  const showOnboarding =
    !isLoading && !state.settings.onboardingCompleted && !onboardingDismissedLocally;

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col bg-[var(--bg-canvas)] sm:max-w-[560px]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>

      {/* Offline subtle status strip */}
      {isOffline ? (
        <div className="pt-safe px-safe pt-2">
          <div className="caption-4 flex items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-center text-[var(--text-secondary)]">
            <WifiOff size={14} strokeWidth={1.75} className="shrink-0" />
            <span>Offline mode. All changes save locally on this device.</span>
          </div>
        </div>
      ) : null}

      {/* Active in-app reminder banner */}
      {activeReminder ? (
        <div className="px-safe pt-3">
          <div className="surface-elevated animate-sheet-up flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <Bell size={18} strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="caption-4 font-numeric text-[var(--accent)]">
                  Reminder · {formatTime12h(activeReminder.time)}
                </p>
                <p className="title-4 line-clamp-2 break-words text-[var(--text-primary)]">
                  {activeReminder.title}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissActiveReminder}
              aria-label="Dismiss reminder"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
            >
              <X size={16} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      ) : null}

      {/* Notification click deep-link completion prompt */}
      <Suspense fallback={null}>
        <NotificationActionBanner />
      </Suspense>

      {/* Main screen content */}
      <main id="main-content" className="pb-tabbar pt-safe px-safe flex-1">
        {children}
      </main>

      {/* Subtle Toast feedback */}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed right-0 left-0 z-40 flex justify-center px-4"
          style={{ bottom: "calc(92px + env(safe-area-inset-bottom))" }}
        >
          <div
            className={cn(
              "animate-sheet-up caption-1 surface-elevated rounded-full px-4 py-2",
              toast.tone === "error"
                ? "border-[var(--danger)] text-[var(--danger)]"
                : "text-[var(--text-primary)]"
            )}
          >
            {toast.text}
          </div>
        </div>
      ) : null}

      {/* Native-feeling iOS Bottom Tab Dock + Integrated Quick Add (+) */}
      <div
        className="pointer-events-none fixed right-0 bottom-0 left-0 z-30 mx-auto max-w-[480px] sm:max-w-[560px]"
        style={{
          paddingBottom: "max(10px, env(safe-area-inset-bottom))",
          paddingLeft: "max(8px, env(safe-area-inset-left))",
          paddingRight: "max(8px, env(safe-area-inset-right))",
        }}
      >
        <div className="flex items-center gap-1.5 min-[360px]:gap-2 min-[360px]:px-1">
          <nav
            aria-label="Primary navigation"
            className="surface-glass pointer-events-auto grid min-w-0 flex-1 grid-cols-5 items-center rounded-2xl border border-[var(--border-subtle)] px-1 py-1.5 shadow-lg"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "transition-surface flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-xl px-0.5 py-1 active:scale-[0.95] min-[360px]:min-h-[46px]",
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
                  )}
                >
                  <Icon size={18} strokeWidth={active ? 2.1 : 1.75} className="shrink-0 min-[360px]:h-[19px] min-[360px]:w-[19px]" />
                  <span className="max-w-full truncate text-[10px] leading-tight font-medium min-[360px]:text-xs min-[360px]:leading-4">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            aria-label="Quick add"
            className="pointer-events-auto transition-surface flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] text-white shadow-lg hover:bg-[var(--accent-hover)] active:scale-[0.95] min-[360px]:h-[56px] min-[360px]:w-[56px]"
          >
            <Plus size={22} strokeWidth={2.2} className="min-[360px]:h-6 min-[360px]:w-6" />
          </button>
        </div>
      </div>

      <QuickAddSheet open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />

      <OnboardingModal
        open={showOnboarding}
        onClose={() => setOnboardingDismissedLocally(true)}
      />
    </div>
  );
}
