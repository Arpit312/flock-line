import { AuditLogModel } from '../models/index.js';
import { sha256 } from './crypto.js';

export interface AuditInput {
  farmId: string;
  actorUserId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
}

/** Append an entry to the per-farm tamper-evident SHA-256 hash chain */
export async function appendAuditLog(input: AuditInput): Promise<void> {
  const last = await AuditLogModel.findOne({ farmId: input.farmId })
    .sort({ seq: -1 })
    .lean<{ seq: number; hash: string } | null>();

  const seq = last ? last.seq + 1 : 1;
  const prevHash = last ? last.hash : 'GENESIS';
  const payload = JSON.stringify({
    farmId: input.farmId,
    seq,
    actorUserId: input.actorUserId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    summary: input.summary,
    prevHash,
  });
  const hash = sha256(payload);

  await AuditLogModel.create({
    farmId: input.farmId,
    seq,
    actorUserId: input.actorUserId,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    summary: input.summary,
    prevHash,
    hash,
  });
}

/** Verify the entire hash chain for a farm */
export async function verifyFarmAuditChain(farmId: string): Promise<{
  valid: boolean;
  totalRecords: number;
  brokenAtSeq: number | null;
}> {
  const records = await AuditLogModel.find({ farmId }).sort({ seq: 1 }).lean<any[]>();
  let expectedPrev = 'GENESIS';
  for (let i = 0; i < records.length; i++) {
    const r = records[i]!;
    if (r.seq !== i + 1 || r.prevHash !== expectedPrev) {
      return { valid: false, totalRecords: records.length, brokenAtSeq: r.seq };
    }
    const payload = JSON.stringify({
      farmId: String(r.farmId),
      seq: r.seq,
      actorUserId: r.actorUserId ? String(r.actorUserId) : null,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId ?? null,
      summary: r.summary,
      prevHash: r.prevHash,
    });
    if (sha256(payload) !== r.hash) {
      return { valid: false, totalRecords: records.length, brokenAtSeq: r.seq };
    }
    expectedPrev = r.hash;
  }
  return { valid: true, totalRecords: records.length, brokenAtSeq: null };
}
