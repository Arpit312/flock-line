# SECURITY.md — Security Implementation Inventory

| Control (`MASTER.md` §7) | Implementation Location | Notes |
|---|---|---|
| Mobile OTP (6-digit CSPRNG, HMAC stored, 5m TTL, single-use, max 5 attempts) | `apps/api/src/modules/auth.ts` | Escalating cooldowns; identical responses for existing/new numbers; `OTP_DEV_CONSOLE` refused in prod |
| JWT Access (15m) + Refresh rotation with reuse detection | `apps/api/src/modules/auth.ts` | Reusing a revoked refresh token revokes the entire session family + writes audit event |
| Field-level PII encryption (AES-256-GCM) + HMAC blind index for phone | `apps/api/src/lib/crypto.ts` | Mobile numbers never stored plaintext or logged |
| Tenant isolation & centralized RBAC policy | `apps/api/src/lib/policy.ts` | Deny-by-default; `farmId` verified against live `memberships` on every request |
| Input validation (strict Zod) & NoSQL sanitization | `apps/api/src/lib/validate.ts` | Unknown keys rejected on mutations |
| Immutable per-farm audit hash chain | `apps/api/src/lib/audit.ts` | SHA-256 chain with monotonic `seq` + verifier endpoint |
| IoT device credentials & topic ACL | `apps/api/src/modules/devices.ts` | Claim codes single-use; device secret hashed with SHA-256/scrypt; revocable remotely |
| Security headers & CORS allowlist | `apps/api/src/server.ts` | `@fastify/helmet` + `@fastify/cors` + `@fastify/rate-limit` |
| Error format & redaction | `apps/api/src/server.ts` | Structured `{error:{code,messageEn,messageHi,requestId}}`; PII redacted in pino logs |
