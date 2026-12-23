# life

**Cadence — Personal Life & Health Tracker**

An independent, offline-first personal life and health companion designed for iPhone (iOS 16.4+ Home Screen PWA) and modern browsers.

## Features

- **Today Dashboard**: Time-based greeting, circular progress ring, chronological daily schedule with quick-complete and skip-for-today actions, separate Today's Tasks section, and quick health glance tiles.
- **Habits, Routine Builder & Tasks**: Custom habits with non-punitive streaks and 7-day/30-day history, weekday/weekend/custom routine schedules with reordering, and a lightweight task manager.
- **Health & Activity Trackers**: Customizable water tracker with editable entries and 7-day trends, manual walking and fitness logger, distraction-free meditation countdown timer, and manual sleep tracker with accurate midnight-crossing calculations.
- **Insights & Calendar History**: Daily, weekly, and monthly factual analytics plus an immutable monthly calendar history view.
- **Reliable iPhone Push Notifications**: Standards-based Web Push (RFC 8291 `aes128gcm` + RFC 8292 VAPID) backed by Supabase Postgres, Row Level Security, `pg_cron` + `pg_net`, and Edge Functions, with deep-linking and 1-tap task completion.
- **Offline-First & Private**: All personal health and habit records stay locally in IndexedDB with validated JSON export/import backups.

## Tech Stack

- Next.js (App Router), TypeScript, Tailwind CSS
- Lucide icons, Recharts, IndexedDB (`idb`)
- Supabase (Postgres, RLS, `pg_cron`, `pg_net`, Vault, Edge Functions)
- Vitest + `fake-indexeddb`

## Getting Started

1. Install dependencies:

```bash
npm install
```

2. Copy `.env.example` to `.env.local` and configure your public Supabase & VAPID values:

```bash
cp .env.example .env.local
```

3. Run locally:

```bash
npm run dev
```

4. Run tests and production build:

```bash
npm test
npm run typecheck
npm run build
```
