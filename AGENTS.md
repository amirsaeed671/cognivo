This is a Next.js (App Router) web app, deployed on Vercel. It must work well on phones first and scale up to tablets and desktops — design mobile-first and check both widths.

## Next.js changes between versions — don't trust your training data

Read the `next` version in `package.json` and check the docs bundled at `node_modules/next/dist/docs/` (or https://nextjs.org/docs) before using an API you aren't sure about.

## Commands

```bash
npm run dev          # dev server on http://localhost:3000
npm run build        # production build (what Vercel runs)
npm run lint         # eslint (eslint-config-next)
npm run typecheck    # tsc for the app and tests
npm test             # generator + database (PGlite) tests
```

Run lint, typecheck, tests and build before declaring any task done.

## Structure & conventions

- Routes live in `src/app/` — every `page.tsx` is a route, `layout.tsx` files define shared shells. `(tabs)/` holds the four tab screens and the responsive nav (bottom bar on phones, sidebar on `md+`). Keep non-route code (components, hooks, utils) outside `src/app/`.
- The app is client-rendered behind an anonymous Supabase session (`src/app/providers.tsx`), so pages that use hooks are `"use client"`. Navigation uses `next/link` and `useRouter` / `useParams` / `useSearchParams` from `next/navigation`; use `useGoBack` (`src/lib/navigation.ts`) for back buttons.
- Styling is Tailwind CSS 4. Theme tokens (`bg-surface`, `text-ink`, `bg-brand-light`, …) are defined in `src/app/globals.css` as CSS variables, switched by `prefers-color-scheme`. For inline colours (icon tints) use `colors` from `src/constants/theme.ts`.
- Icons: `<Icon name="…" />` (`src/components/ui/Icon.tsx`, Ionicons via react-icons). Add a name to its map to use a new icon.
- Use `useDialog()` for alerts/confirmations, `storage` (`src/lib/storage.ts`) for per-browser persistence, and `shareText` / `shareImage` (`src/lib/share.ts`) for sharing.
- Environment variables exposed to the browser must start with `NEXT_PUBLIC_`.
- `src/generators/` is pure TypeScript shared with the Supabase Edge Function and tests — no React or browser APIs there.
