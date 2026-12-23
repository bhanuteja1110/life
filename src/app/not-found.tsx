import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center px-4 text-center">
      <div className="surface-card max-w-sm rounded-3xl p-6">
        <p className="caption-3 font-numeric text-[var(--accent)]">404</p>
        <h1 className="heading-5 mt-2 text-[var(--text-primary)]">Screen not found</h1>
        <p className="body-6 mt-2 text-[var(--text-secondary)]">
          This view is not part of Cadence. Return to Today to continue tracking your day.
        </p>
        <Link
          href="/"
          className="button-sm transition-surface mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2 text-white hover:bg-[var(--accent-hover)] active:scale-[0.98]"
        >
          <ArrowLeft size={16} strokeWidth={2} />
          <span>Back to Today</span>
        </Link>
      </div>
    </div>
  );
}
