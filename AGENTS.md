# Project Rules

## Scope

- Build a mobile-first household collaboration web app.
- The current milestone is a frontend-only visual demo using mock data.
- Do not add backend services, authentication providers, database schemas, or deployment configuration until they are explicitly approved.

## Stack

- Next.js App Router with TypeScript.
- React client components only where interaction requires them.
- Tailwind CSS may be used for utilities, but reusable visual tokens belong in `app/globals.css`.
- Use Phosphor Icons as the only icon family.

## Structure

- `app/`: routes, layouts, and global styles.
- `components/`: reusable UI and product components.
- `lib/`: types, mock data, and framework-independent helpers.
- Use kebab-case filenames and PascalCase React component names.
- Keep mock data isolated from UI components so a later data layer can replace it without rewriting screens.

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
