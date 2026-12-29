# FlockLine MERN Migration — Status

**Last checked:** 30 December 2026  
**Overall status:** **Complete (code, builds, and local smoke tests passing)**

This note records the completed MERN migration (`frontend/`, `backend/`, `packages/shared/`), all bugs fixed, and remaining platform configuration items.

## Current project layout

| Area | Location | Technology |
|---|---|---|
| Frontend | [`frontend/`](./frontend/) | React 19, Vite 7, React Router 7, Tailwind CSS v4, TypeScript |
| Backend | [`backend/`](./backend/) | Node.js, Express 5, TypeScript, Mongoose 8, MongoDB, Socket.IO |
| Shared domain code | [`packages/shared/`](./packages/shared/) | Shared Zod schemas, FCR/EPEF formulas, anti-replay, LTTB |
| Root serverless bridge | [`api/index.ts`](./api/index.ts) | Vercel serverless wrapper for `@poultry/backend` |
| Local infrastructure | [`infra/`](./infra/) | MongoDB, Redis, and MQTT development services |
| IoT simulator | [`tools/sensor-simulator/`](./tools/sensor-simulator/) | Sensor simulator |

## Bugs fixed in this pass

1. **Frontend Vite types (`frontend/src/vite-env.d.ts`)** — Added `/// <reference types="vite/client" />` and typed `ImportMetaEnv` for `VITE_API_URL`, `VITE_WS_URL`, and `VITE_FIREBASE_*`. `pnpm --filter @poultry/frontend build` (`tsc -b && vite build`) now passes cleanly with 0 errors.
2. **SPA route 404s on Vercel** — Added SPA `rewrites` to both [`frontend/vercel.json`](./frontend/vercel.json) and root [`vercel.json`](./vercel.json) so direct navigation and refreshes on `/dashboard`, `/login`, `/sheds`, `/batches`, `/logs`, `/alerts`, `/devices`, `/profiles`, `/reports`, `/settings`, and `/onboarding` serve `index.html`.
3. **Google Fonts in Vite frontend** — Added `Inter`, `Instrument Sans`, `JetBrains Mono`, and `Noto Sans Devanagari` font links in [`frontend/index.html`](./frontend/index.html) and defined `--font-*` CSS variables in [`frontend/src/app/globals.css`](./frontend/src/app/globals.css).
4. **Removed Fastify dependency** — Removed unused `fastify` from [`backend/package.json`](./backend/package.json) and synced `pnpm-lock.yaml` (`-46` packages).
5. **Fixed `clearCookie` infinite recursion** — Removed the recursive `reply.clearCookie` override in [`backend/src/server.ts`](./backend/src/server.ts) and used native Express `res.cookie` / `res.clearCookie` / `res.setHeader`.
6. **Fixed cookie `maxAge` units** — Updated `setAuthCookies` in [`backend/src/server.ts`](./backend/src/server.ts) from seconds to milliseconds (`15 * 60 * 1000` and `30 * 24 * 60 * 60 * 1000`), and matched `clearCookie` attributes on `/api/v1/auth/logout`.
7. **Moved Express global error handler after all routes** — Express 5 requires error middleware after routes; added a bilingual JSON 404 handler and moved the global error handler to the end of `initializeApp()`.
8. **Restored per-route OTP rate limiting** — Replaced ignored Fastify `{ config: { rateLimit } }` objects with real `express-rate-limit` middlewares (`otpRequestLimiter`: 5/min, `otpVerifyLimiter`: 10/min) and enabled `app.set('trust proxy', 1)`.
9. **Added API root route (`GET /`)** — Returns a clean JSON status payload pointing to `/health/live`, `/health/ready`, and `/api/v1/version`.
10. **Updated Render Blueprint** — Updated [`render.yaml`](./render.yaml) to target `@poultry/backend` and `@poultry/frontend` (static SPA with `/* -> /index.html` rewrite and `VITE_*` env vars).

## Verification results

- `pnpm install --no-frozen-lockfile` — passed (`-46` Fastify packages removed).
- `pnpm build` (`@poultry/shared` + `@poultry/backend` + `@poultry/frontend`) — passed with 0 errors.
- `pnpm test` (`@poultry/shared`) — **10/10 tests passed**.
- Local Express smoke test (`node backend/dist/server.js`):
  - `GET /` → **200** JSON status
  - `GET /health/live` → **200** JSON ok
  - `GET /health/ready` → **200** JSON ready (`db: connected`)
  - `GET /nonexistent` → **404** JSON
  - `POST /api/v1/auth/logout` → **200** `{ ok: true }` with proper expired `Set-Cookie` headers
  - `POST /api/v1/auth/otp/request` (invalid body) → **400** JSON validation error
  - `GET /api/v1/me` (unauthenticated) → **401** JSON unauthorized

## External dashboard action items (manual)

- [ ] **Vercel Frontend Env Vars**: Add `VITE_API_URL`, `VITE_WS_URL`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID` in the Vercel frontend project settings and redeploy.
- [ ] **Firebase Authorized Domains**: Ensure your deployed frontend domain (e.g. `flock-line.vercel.app`) is listed under Firebase Console → Authentication → Settings → Authorized domains.
- [ ] **Realtime Socket.IO note**: Vercel serverless Functions do not maintain long-lived WebSocket connections; for persistent Socket.IO/MQTT streams, host `backend/` on a persistent Node service (e.g. Render via `render.yaml`).
