# FlockLine — Smart Poultry Climate & FCR Platform

FlockLine is a full-stack MERN smart poultry farm management, climate monitoring, and IoT telemetry platform designed for commercial broiler and layer operations. Built as a TypeScript monorepo with React/Vite, Express, MongoDB/Mongoose, bilingual **English + हिंदी** support, and live sensor streaming.

## Production

- Web: https://flock-line.vercel.app
- MongoDB API: https://flockline-api.vercel.app
- Database: MongoDB Atlas (`smart_poultry`)

---

## Key Features

- **Real Data, Zero Mock Rows** — Every screen queries the live Fastify API / MongoDB or renders an honest empty state.
- **IoT-Ready Telemetry** — Provision one-time claim codes, hashed device secrets, and MQTT topic ACLs. Stream temperature, humidity, and ammonia over **MQTT** or **HTTP** (`POST /api/v1/iot/telemetry`) with anti-replay bitmap protection and real-time **Socket.io** broadcasts.
- **Bilingual Experience (EN + हिंदी)** — Instant English / Devanagari Hindi toggle across navigation, forms, and insights.
- **Precision Flock Analytics** — Formula-transparent FCR, EPEF, mortality, feed ledgers, weight sampling uniformity / CV%, and partial sale lots (thinning).
- **Security & Auditability** — Role-based tenant isolation, rotating refresh tokens, AES-256 PII encryption, blind-indexed phone lookups, and a SHA-256 tamper-evident audit hash chain.
- **Authentication Options** — Mobile OTP (dev console / Firebase Phone Auth) and Email OTP (SMTP).
- **Editorial UI & Motion** — Warm off-white (`#F5F3F1`) canvas, deep aubergine shell (`#3C2046`), inset white main panel, peach/orange accents (`#FFDBBA` / `#FBAC73`), smooth Motion animations, and looping product showcase videos on the landing page.

---

## Monorepo Structure

```text
frontend/              React 19 + Vite + React Router + Tailwind CSS v4 + TanStack Query + Motion + Recharts
backend/               Node.js + TypeScript + Express + MongoDB (Mongoose) + Socket.io + MQTT
packages/
  shared/              Domain logic, Zod schemas, FCR/EPEF formulas, anti-replay, LTTB downsampling + unit tests
tools/
  sensor-simulator/    Dev-only IoT telemetry simulator
infra/
  docker-compose.dev.yml   MongoDB replica set, Redis, and EMQX MQTT broker
docs/                  MASTER.md, UI-GUIDE.md, DECISIONS.md, PROGRESS.md, SECURITY.md
start-flockline.bat    One-click Windows launcher for local development
```

---

## Web App Routes (`apps/web/src/app`)

| Route | Description |
|---|---|
| `/` | Landing page with product frame preview, looping IoT & farm videos, and bilingual switch |
| `/login` | Split editorial sign-in with Email OTP and Mobile OTP (Firebase SMS / Dev mode) |
| `/onboarding` | 3-step setup wizard: **Farm → Shed → Batch** |
| `/dashboard` | Farm command center with timeline grid, offline hatched states, and live Socket.io advisory panel |
| `/sheds` | Shed management, 24h climate charts, manual override safety state, and alert thresholds |
| `/batches` | Batch placement, thinning / partial sales, and KPI tiles with formula popovers |
| `/logs` | Touch-friendly stepper daily logs (mortality, feed, expenses) and weight sampling |
| `/alerts` | Real-time alert lifecycle (`triggered → acknowledged → resolved`) |
| `/devices` | **IoT Device Connection Center** (claim codes, MQTT ACLs, HTTP curl examples, revoke) |
| `/profiles` | Age-wise climate & breed curves with draft verification flags |
| `/reports` | CSV export and SHA-256 audit hash chain verifier |
| `/settings` | Profile, EN / हिंदी switch, high-contrast sunlight mode, and logout |

---

## Tech Stack

- **Frontend:** Next.js 15, React 19, TypeScript, Tailwind CSS v4, Motion, TanStack Query, Recharts, Lucide Icons, Socket.io Client, Firebase Auth
- **Backend:** Fastify, TypeScript, MongoDB (Mongoose), Redis, Socket.io, MQTT, Zod, Nodemailer
- **Tooling:** pnpm workspaces, Node.js `>= 22`, Docker Compose

---

## Quick Start

### Prerequisites
- Node.js `>= 22`
- pnpm `>= 10`
- Docker (for MongoDB RS, Redis, and EMQX) or your own MongoDB instance

### 1. Install dependencies
```bash
pnpm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and fill in your secrets:
```bash
cp .env.example .env
```
Create `apps/web/.env.local` for the web client:
```env
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_WS_URL=http://localhost:4000
```

> **Note:** Real `.env` and `.env.local` files are gitignored. Never commit credentials or private keys.

### 3. Start local infrastructure (optional if using hosted DB/Redis)
```bash
pnpm infra:up
```

### 4. Build shared package & run tests
```bash
pnpm build:shared
pnpm test
```

### 5. Start API and Web apps
In separate terminals:
```bash
pnpm dev:api   # http://localhost:4000
pnpm dev:web   # http://localhost:3000
```

On Windows, you can also run `start-flockline.bat`.

### 6. Production build
```bash
pnpm build
```

---

## Testing with the IoT Sensor Simulator

1. Sign in and complete `/onboarding` (create a farm, shed, and batch).
2. Open `/devices` and generate a device claim code to obtain `DEVICE_ID` and `DEVICE_SECRET`.
3. Run the dev simulator:
   ```bash
   DEVICE_ID=dev_xxx DEVICE_SECRET=xxx MODE=normal pnpm sim
   ```

---

## Common Scripts

| Script | Purpose |
|---|---|
| `pnpm dev:api` | Run Fastify API in dev mode |
| `pnpm dev:web` | Run Next.js web app in dev mode |
| `pnpm build` | Build `shared`, `api`, and `web` |
| `pnpm build:web` | Build only the web app |
| `pnpm typecheck` | Run TypeScript typechecking across workspaces |
| `pnpm test` | Run shared domain formula unit tests |
| `pnpm infra:up` / `pnpm infra:down` | Start / stop Docker dev services |
| `pnpm sim` | Start the dev IoT sensor simulator |

---

## Media Assets

- `apps/web/public/images/` — Editorial poultry imagery
- `apps/web/public/media/` — Looping homepage showcase videos (`flockline-device.mp4`, `flockline-farm.mp4`) and their poster images

---

## Documentation

More architectural and design details live in `docs/`:
- `docs/MASTER.md` — System specification & domain formulas
- `docs/UI-GUIDE.md` — Design system tokens, typography, and motion guidelines
- `docs/SECURITY.md` — Security controls, RBAC, and anti-replay design
- `docs/DECISIONS.md` — Key architecture decisions
