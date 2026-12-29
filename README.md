# FlockLine — Smart Poultry Climate & FCR Platform

FlockLine is a full-stack **MERN** web application for poultry farm management, climate monitoring, daily flock tracking, and IoT telemetry. It supports both **English** and **Hindi (हिंदी)** with a responsive interface built for desktop and mobile devices.

---

## Features

- **Real-Time Farm Operations** — Manage farms, sheds, batches, daily logs, alerts, and breed climate curves backed by MongoDB.
- **IoT Telemetry Support** — Connect field sensor gateways via **HTTP** or **MQTT** with claim-code provisioning, device credentials, and anti-replay protection.
- **Formula-Transparent Analytics** — Track mortality, feed usage, weight uniformity (CV%), thinning/sale lots, FCR, and EPEF.
- **Authentication & Access Control** — Password-based JWT login (Email or Mobile Number), OTP-verified registration, rotating `HttpOnly` refresh cookies, and role-based farm access.
- **Auditability & Export** — CSV log exports and SHA-256 tamper-evident audit hash verification.
- **Bilingual UI (EN + हिंदी)** — Instant language switching and high-contrast sunlight mode for field use.
- **Security Hardened** — Strict Zod input validation, Helmet security headers (CSP, HSTS, `X-Frame-Options: DENY`), CORS origin allow-listing, rate limiting, and `scrypt` password hashing.

---

## Tech Stack (MERN)

- **MongoDB** — Mongoose 9 (MongoDB Atlas or local replica set)
- **Express.js** — Express 5 REST API with Socket.IO and MQTT support
- **React** — React 19, Vite 7, React Router 7, Tailwind CSS v4, TanStack Query, Recharts, Motion
- **Node.js** — Node.js `>= 22`, TypeScript, pnpm workspaces

---

## Project Structure

```text
frontend/              React 19 + Vite SPA (UI, routing, charts, i18n)
backend/               Express 5 + MongoDB + Socket.IO + MQTT API server
packages/shared/       Shared Zod schemas, poultry formulas, and unit tests
tools/sensor-simulator/  Development IoT telemetry simulator
infra/                 Local Docker Compose services (MongoDB, Redis, EMQX)
api/                   Serverless entry wrapper for deployment
```

---

## Application Routes

| Route | Description |
|---|---|
| `/` | Landing page |
| `/login` | Login (Email/Phone + Password) and OTP-verified Register |
| `/onboarding` | Farm → Shed → Batch setup wizard |
| `/dashboard` | Farm overview timeline and advisory panel |
| `/sheds` | Shed management, climate charts, and thresholds |
| `/batches` | Batch tracking, sale lots, and FCR / EPEF KPIs |
| `/logs` | Daily mortality, feed, expense, and weight logs |
| `/alerts` | Alert lifecycle management |
| `/devices` | IoT gateway provisioning and status |
| `/profiles` | Age-wise climate and breed curves |
| `/reports` | CSV export and audit chain verification |
| `/settings` | Profile, language, display mode, and logout |

---

## Getting Started

### Prerequisites
- Node.js `>= 22`
- pnpm `>= 10`
- MongoDB instance (local or hosted)

### 1. Install dependencies
```bash
pnpm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and configure the required values for your environment:
```bash
cp .env.example .env
```

For local frontend development, create `frontend/.env.local` with:
```env
VITE_API_URL=http://localhost:4000
VITE_WS_URL=http://localhost:4000
```

### 3. Run in development
```bash
pnpm dev:api   # Starts backend API on http://localhost:4000
pnpm dev:web   # Starts frontend dev server on http://localhost:3000
```

*(Optional local infrastructure via Docker: `pnpm infra:up` / `pnpm infra:down`)*

### 4. Build and test
```bash
pnpm build     # Builds shared, backend, and frontend
pnpm test      # Runs shared formula unit tests
```

---

## Available Scripts

| Command | Description |
|---|---|
| `pnpm dev:api` | Start Express backend in watch mode |
| `pnpm dev:web` | Start Vite frontend dev server |
| `pnpm build` | Build `shared`, `backend`, and `frontend` |
| `pnpm build:shared` | Build shared domain package |
| `pnpm build:api` | Build backend TypeScript |
| `pnpm build:web` | Build frontend production bundle |
| `pnpm typecheck` | Run TypeScript type checks |
| `pnpm test` | Run unit tests in `packages/shared` |
| `pnpm infra:up` | Start local Docker services |
| `pnpm sim` | Run the dev IoT sensor simulator |

---

## Deployment

- **Frontend:** Static Vite build (`frontend/dist`) with SPA rewrite rules configured in `vercel.json` / `frontend/vercel.json`.
- **Backend:** Express server (`backend/dist/server.js`) with `/health/live` and `/health/ready` endpoints.
- **Blueprint:** `render.yaml` is included for deploying backend and frontend services on Render.
