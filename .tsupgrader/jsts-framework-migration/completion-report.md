# Migration incomplete

## Summary

The project has a partial MERN conversion. It is **not complete** and must not be treated as fully migrated or production-ready:

- Frontend: React 19 + Vite + React Router
- Backend: Node.js + TypeScript + Express
- Database: MongoDB Atlas + Mongoose
- Real-time: Socket.io
- IoT: MQTT/HTTP telemetry
- Shared package: Zod schemas and farm KPI formulas

## Contract Changes

| Contract | Source value | Target value | Why required | Alternatives considered | Validation evidence | Approval status |
|---|---|---|---|---|---|---|
| Frontend framework | Next.js 15 | React 19 + Vite | Explicit MERN conversion | Next.js retained React but did not provide a standard MERN SPA structure | 6/6 standalone runtime assertions pass, including Vite home route | approved change |
| Backend framework | Fastify 5 | Express 5 | Explicit MERN conversion | Fastify compatibility layer was rejected for a real Express stack | Express build and live health/ready probes pass | approved change |
| Package folders | `apps/web`, `apps/api` | `frontend`, `backend` | Professional top-level MERN structure | Nested pnpm app folders were not suitable for the requested layout | pnpm workspace builds pass | approved change |
| Node runtime | Node 22+ | Node 22+ | No runtime change required | None | Existing package engines and build remain valid | preserved |
| Database | MongoDB Atlas/Mongoose | MongoDB Atlas/Mongoose | Preserve MongoDB data | No database rewrite required | `/health/ready` reports `db: connected` | preserved |

## Validation

- Source baseline: 6 passed, 0 failed
- Earlier target standalone validation: 6 passed, 0 failed, but this result predates the latest Vite environment edits
- Current full `pnpm build`: fails because Vite `ImportMeta.env` types are missing
- Local frontend: Vite HTTP 200 before final environment-variable edits
- Local backend: `/health/live` HTTP 200
- Local MongoDB readiness: `/health/ready` HTTP 200 with `db: connected`
- Production frontend home: HTTP 200, but `/dashboard` and `/login` return HTTP 404
- Production API `/health/ready`: HTTP 200 with `db: connected`
- Source framework references remaining in backend dependencies: Fastify is still present, and the backend uses a transitional compatibility wrapper
- GitHub: migration is not committed or pushed

## Blockers

1. Fix the current Vite TypeScript build.
2. Configure SPA fallback and validate direct navigation for all routes.
3. Set the missing `VITE_FIREBASE_*` variables and redeploy the latest frontend.
4. Fix Express cookie clearing and verify error middleware and route rate limits.
5. Validate Socket.IO behavior on the deployed serverless API.
6. Re-run runtime validation against the final tree and only then report completion.
