# Household Collaboration App

Mobile-first web app for a two-person household to track chores, records, and score reports. The current implementation is a local Supabase-integrated version, not a public deployment.

## Current State

- Next.js App Router, React, TypeScript, Tailwind CSS, and Phosphor Icons.
- Supabase email-and-password authentication with one-time email confirmation for registration.
- Password reset uses Supabase recovery links and PKCE session exchange.
- PostgreSQL persistence is defined by `supabase/migrations/`.
- Household-scoped RLS, RPC transactions, and private Realtime broadcast are part of the schema.
- Main product routes are Today, Chores, and History; recording a chore opens from the floating add button.

## Local Setup

Install dependencies:

```bash
npm install
```

Create `.env.local` from `.env.example` and fill the Supabase public values:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Run the app:

```bash
npm run dev
```

Validate before handoff:

```bash
npm run lint
npm run build
```

## Supabase Notes

The schema source of truth is `supabase/migrations/20260715090000_initial_household_schema.sql`. Do not edit an applied migration; add a forward migration with a UTC timestamp prefix.

Supabase Auth redirect URLs must include the local app URLs for:

- `/auth/confirm-signup`
- `/auth/reset-password`

The older `/auth/callback` route remains in the tree for compatibility with earlier magic-link experiments, but the current login flow uses password sign-in.

## Project Documentation

- `AGENTS.md`: rules for AI coding agents working in this repository.
- `docs/architecture.md`: current architecture, data model, auth flow, and verification notes.
- `supabase-implementation-plan.md`: historical implementation plan; use it for context only, not as the current state source.
