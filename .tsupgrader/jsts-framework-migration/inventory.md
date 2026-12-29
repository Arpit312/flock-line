# MERN Migration Inventory

## Source State

- Repository: TypeScript pnpm monorepo
- Frontend: Next.js 15 App Router, React 19, TanStack Query, Motion, Recharts
- Backend: Fastify 5, Socket.io, Mongoose 8, MongoDB Atlas
- Shared package: Zod domain schemas and farm KPI formulas
- Frontend route files: 12
- Backend route declarations: 41
- API source files: 10
- Package scripts: `dev`, `dev:api`, `dev:web`, `build:shared`, `build:api`, `build:web`, `build`, `typecheck`, `test`

## Repository Packages

- `apps/web`: Next.js web application
- `apps/api`: Fastify API
- `packages/shared`: framework-independent formulas and schemas
- `tools/sensor-simulator`: IoT simulator
- `infra/docker-compose.dev.yml`: local MongoDB/Redis/MQTT infrastructure

## Source Baseline

- Last GitHub commit: `e329444`
- MongoDB readiness: `/health/ready` returns `db: connected`
- Web production URL: https://flock-line.vercel.app
- API production URL: https://flockline-api.vercel.app
- Baseline status: pristine source tree; runtime validation plan will capture the machine-readable source result before edits

## Contract Changes

| Contract | Source value | Target value | Why required | Alternatives considered | Validation evidence | Approval status |
|---|---|---|---|---|---|---|
| Frontend framework | Next.js 15 App Router | React 19 + Vite | User requested conversion to MERN | Keep Next.js and call it React would not meet MERN structure | Production build, route probes, and browser flow | approved change |
| Backend framework | Fastify 5 | Express 5 | User requested conversion to MERN | Fastify is compatible with MongoDB but is not Express | API builds and representative health/routes | approved change |
| Package folders | `apps/web`, `apps/api` | `frontend`, `backend` | Professional top-level MERN structure requested | Preserve aliases, but would remain monorepo-oriented | Build and run commands validated | approved change |
| Node runtime | Node 22+ | Node 22+ | No runtime change required | None | Package engines and build remain Node 22+ | preserved |
| MongoDB | MongoDB Atlas + Mongoose | MongoDB Atlas + Mongoose | Preserve database | No ORM rewrite needed | `/health/ready` proves database connectivity | preserved |
