# Project Rules

## Scope

- Build a mobile-first household collaboration web app.
- The current milestone upgrades the frontend demo to a locally integrated Supabase persistence version.
- Supabase provides email-and-password authentication, PostgreSQL persistence, household-scoped RLS, RPC transactions, and Realtime synchronization.
- Do not add public deployment, domains, CI/CD, third-party authentication providers, or unrelated backend services until explicitly approved.

## Product Behavior

- The primary navigation has three destinations: Today, Chores, and History.
- Today only shows today's member scores and today's completed records.
- Recording a chore is a dedicated flow opened from the floating add button, not a section on Today.
- A record selects one chore and one or more household members. The chore points are divided equally between the selected members.
- A record stores chore and score snapshots. Editing or deleting a chore must not change historical records.
- Chores supports in-memory create, read, update, and delete operations for the frontend demo.
- History combines the record list and score reporting, including member and period filters.

## Stack

- Next.js App Router with TypeScript.
- React client components only where interaction requires them.
- Tailwind CSS may be used for utilities, but reusable visual tokens belong in `app/globals.css`.
- Use Phosphor Icons as the only icon family.

## Structure

- `app/`: routes, layouts, and global styles.
- `components/`: reusable UI and product components.
- `lib/`: types, mock data, and framework-independent helpers.
- `lib/supabase/`: Supabase browser/server clients and session helpers.
- `lib/data/`: page-facing data access interfaces and Supabase implementations.
- `supabase/migrations/`: database schema, constraints, RLS, RPC, Realtime authorization, and triggers; migrations are the schema source of truth.
- `supabase/tests/`: transactional SQL tests for database permissions and business invariants.
- `docs/`: project-facing current-state documentation; use lowercase kebab-case filenames and label historical plans clearly.
- Use kebab-case filenames and PascalCase React component names.
- Keep mock data isolated from UI components so a later data layer can replace it without rewriting screens.
- Name migrations with a UTC timestamp prefix and a concise snake_case purpose; never edit an applied migration, add a forward migration instead.
- Name SQL tests with a two-digit execution-order prefix and a concise snake_case purpose.

## UI Conventions

- Design mobile-first for 360-430px viewports, with a readable desktop preview shell.
- Minimum interactive target size is 44px.
- Use warm neutral surfaces, thin borders, minimal shadows, and two consistent member colors.
- Do not use gradients, neon colors, glassmorphism, emojis, generic three-card layouts, or decorative status dots.
- Color cannot be the only way to distinguish members; always include names or initials.
- Respect reduced-motion preferences.

## Engineering Discipline

- Keep TypeScript strict and avoid `any`.
- Do not put secrets or environment-specific values in source code.
- Run `npm run lint` and `npm run build` after implementation.
- Visually verify the page at a mobile viewport before delivery.
