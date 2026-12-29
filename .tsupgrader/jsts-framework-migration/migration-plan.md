# MERN Migration Plan

## Contract Changes

| Contract | Source value | Target value | Why required | Alternatives considered | Validation evidence | Approval status |
|---|---|---|---|---|---|---|
| Frontend framework | Next.js 15 | React 19 + Vite | MERN frontend stack | Next.js remains a React framework but is not the requested MERN structure | Pending target build/runtime validation | approved change |
| Backend framework | Fastify 5 | Express 5 | MERN backend stack | Fastify routes could remain, but target explicitly requires Express | Pending endpoint and build validation | approved change |
| Folder structure | `apps/*` | `frontend/*`, `backend/*` | User requested professional MERN folders | pnpm workspaces with aliases, but less clear | Pending clean build/run validation | approved change |
| Database | MongoDB/Mongoose | MongoDB/Mongoose | Preserve working database | No alternative database is needed | Source and target readiness evidence | preserved |

## Work Items

1. Establish source runtime baseline and inventory.
2. Create top-level `frontend` and `backend` workspaces while preserving `packages/shared`.
3. Replace Next.js routing with React Router in Vite.
4. Convert Next.js layout/pages/components to React route modules.
5. Replace Fastify route registration with Express/Mongoose routes and middleware.
6. Preserve Socket.io, JWT/cookie auth, MongoDB models, telemetry, audit, and OTA-style device behavior.
7. Restore environment/configuration, CORS, health endpoints, and deployment settings.
8. Remove Next/Fastify source dependencies and complete runtime validation.
9. Commit and push the MERN structure, then deploy frontend and backend.

Status: in progress.
