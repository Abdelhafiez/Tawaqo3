# apps/web — Tawaqo3 frontend

Next.js 16 (App Router, Cache Components), Tailwind 4, next-intl (English + Arabic RTL).
Frontend only: all data comes from the NestJS API (`/api/v1`) through `src/lib/api.ts`.

```bash
pnpm --filter web dev      # http://localhost:3000 → redirects to /en
pnpm --filter web build
pnpm --filter web lint
pnpm --filter web typecheck
```

- **Data:** `src/lib/api.ts` validates every response with the Zod schemas in `@tawaqo3/contracts`.
  While `API_BASE_URL` is unset (or `USE_MOCKS=true`), it serves sample data from `src/lib/mocks/data.ts`.
- **Languages:** copy lives in `messages/en.json` and `messages/ar.json`. Routes are `/en/...` and `/ar/...`;
  the locale is read with `next/root-params` (`src/i18n/request.ts`). Arabic sets `dir="rtl"`.
- **Colours:** home win `home` (green), draw `draw` (yellow), away win `away` (red), defined in `src/app/globals.css`.
- **Pages:** Home (T40), Match `/match/[id]` (T41), Accuracy (T42), How it works (T43).
  League is still a placeholder. Charts on Accuracy are hand-drawn SVG with hover tooltips and a table view.
- **Contracts used:** `FixturesResponse`, `FixtureDetail`, `PredictionHistory`, `AccuracyResponse`
  (the NestJS controllers must return exactly these shapes).
