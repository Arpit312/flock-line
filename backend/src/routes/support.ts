import crypto from 'node:crypto';
import mongoose from 'mongoose';
import express, { type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import {
  AdminTicketPatchSchema,
  AdminTicketReplySchema,
  CreateCustomerTicketSchema,
  CreateGuestTicketSchema,
  createSupportMatcher,
  CustomerReplySchema,
  getIssueById,
  normalizeQuery,
  redactPii,
  type SupportMatcher,
} from '@poultry/shared';
import { ApiError } from '../lib/errors.js';
import {
  AlertModel,
  BatchModel,
  DeviceModel,
  FarmModel,
  MembershipModel,
  ShedModel,
  SupportAuditModel,
  SupportMessageModel,
  SupportTicketModel,
  UnmatchedSupportQueryModel,
  UserModel,
} from '../models/index.js';
import {
  getSupportBucket,
  saveBufferToGridFs,
  validateAttachmentBuffer,
} from '../services/support-uploads.js';

function makeTicketNumber(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `FL-${year}-${suffix}`;
}

function assertObjectId(id: string | undefined, label = 'ID'): string {
  if (!id || !mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'INVALID_ID', `Invalid ${label}`, `अमान्य ${label}`);
  }
  return id;
}

const PRIORITY_RANK: Record<string, number> = {
  urgent: 4,
  high: 3,
  normal: 2,
  medium: 2,
  low: 1,
};

const guestTicketLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      messageEn: 'Too many guest tickets submitted. Please try again later.',
      messageHi: 'बहुत अधिक टिकट भेजे गए। कृपया थोड़ी देर बाद प्रयास करें।',
    },
  },
});

const supportUploadLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      messageEn: 'Too many file uploads. Please wait a moment.',
      messageHi: 'बहुत अधिक फ़ाइल अपलोड। कृपया प्रतीक्षा करें।',
    },
  },
});

const supportMatchLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

const unmatchedLogLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

const MatchRequestSchema = z
  .object({
    query: z.string().trim().min(1).max(300),
    pageUrl: z.string().max(200).optional(),
  })
  .strict();

const UnmatchedQuerySchema = z
  .object({
    query: z.string().trim().min(2).max(400),
    language: z.enum(['en', 'hi']).default('en'),
    pageUrl: z.string().max(200).optional(),
    topIssueId: z.string().max(80).optional(),
    reason: z.enum(['unmatched', 'unsolved']).default('unmatched'),
  })
  .strict();

const AdminUnmatchedPatchSchema = z
  .object({
    action: z.enum(['approve', 'dismiss']),
    assignedIssueId: z.string().max(80).optional(),
    approvedPhrase: z.string().trim().min(2).max(200).optional(),
  })
  .strict();

let cachedMatcher: SupportMatcher | null = null;
let cachedAt = 0;
const MATCHER_CACHE_TTL_MS = 60_000;

async function getMatcherWithApprovedPhrases(): Promise<SupportMatcher> {
  const now = Date.now();
  if (cachedMatcher && now - cachedAt < MATCHER_CACHE_TTL_MS) {
    return cachedMatcher;
  }
  const approved = await UnmatchedSupportQueryModel.find({
    status: 'approved',
    assignedIssueId: { $ne: '' },
    approvedPhrase: { $ne: '' },
  })
    .select('approvedPhrase assignedIssueId')
    .limit(500)
    .lean<any[]>();
  cachedMatcher = createSupportMatcher(
    approved.map((a) => ({ phrase: a.approvedPhrase, issueId: a.assignedIssueId })),
  );
  cachedAt = now;
  return cachedMatcher;
}

function invalidateMatcherCache() {
  cachedMatcher = null;
  cachedAt = 0;
}

function formatTicket(t: any, includeInternal = false) {
  return {
    id: String(t._id),
    ticketNumber: t.ticketNumber || `FL-${String(t._id).slice(-6).toUpperCase()}`,
    isGuest: Boolean(t.isGuest),
    guestName: t.guestName || '',
    guestContact: includeInternal ? t.guestContact || '' : undefined,
    farmId: t.farmId ? String(t.farmId._id ?? t.farmId) : null,
    farmName: t.farmId?.name ?? '',
    userId: t.userId ? String(t.userId._id ?? t.userId) : null,
    userName: t.isGuest
      ? t.guestName || 'Guest'
      : t.userId?.name || t.userId?.phoneMasked || 'Customer',
    userContact: includeInternal
      ? t.isGuest
        ? t.guestContact || ''
        : t.userId?.phoneMasked || t.userId?.emailMasked || ''
      : undefined,
    category: t.category,
    issueId: t.issueId || '',
    subject: t.subject,
    description: t.description || t.message || '',
    priority: t.priority === 'medium' ? 'normal' : t.priority,
    status: t.status,
    botTranscript: Array.isArray(t.botTranscript) ? t.botTranscript : [],
    context: t.context || {},
    attachments: Array.isArray(t.attachments)
      ? t.attachments.map((a: any) => ({
          fileId: a.fileId,
          filename: a.filename,
          mimeType: a.mimeType,
          kind: a.kind,
          sizeBytes: a.sizeBytes,
          uploadedAt: a.uploadedAt,
        }))
      : [],
    assigneeId: t.assigneeId ? String(t.assigneeId._id ?? t.assigneeId) : null,
    assigneeName: t.assigneeId?.name || '',
    unreadByAdmin: Boolean(t.unreadByAdmin),
    unreadByCustomer: Boolean(t.unreadByCustomer),
    lastActivityAt: t.lastActivityAt || t.updatedAt || t.createdAt,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
    resolvedAt: t.resolvedAt || null,
    closedAt: t.closedAt || null,
  };
}

export function registerSupportRoutes(
  app: any,
  deps: {
    requireAuth: (req: Request) => Promise<{ userId: string; sessionId: string }>;
    requirePlatformAdmin: (req: Request) => Promise<{ userId: string; sessionId: string; adminUser: any }>;
    adminLimiter: any;
  },
) {
  const { requireAuth, requirePlatformAdmin, adminLimiter } = deps;

  // ── 0. Hybrid Matching Engine (public or signed-in context boost) ─────────
  app.post('/api/v1/support/match', supportMatchLimiter, async (req: Request) => {
    const body = MatchRequestSchema.parse(req.body ?? {});
    const matcher = await getMatcherWithApprovedPhrases();

    let context: {
      pageUrl?: string;
      shedCount?: number;
      deviceCount?: number;
      openAlertCount?: number;
    } = { pageUrl: body.pageUrl };

    // Optional real user context boost (never fails for guests)
    try {
      const ctx = await requireAuth(req);
      const memberships = await MembershipModel.find({ userId: ctx.userId, status: 'active' })
        .select('farmId')
        .lean<any[]>();
      const farmIds = memberships.map((m) => m.farmId);
      if (farmIds.length > 0) {
        const [shedCount, deviceCount, openAlertCount] = await Promise.all([
          ShedModel.countDocuments({ farmId: { $in: farmIds }, archivedAt: null }),
          DeviceModel.countDocuments({ farmId: { $in: farmIds }, status: { $ne: 'revoked' } }),
          AlertModel.countDocuments({ farmId: { $in: farmIds }, status: { $in: ['triggered', 'open'] } }),
        ]);
        context = { ...context, shedCount, deviceCount, openAlertCount };
      } else {
        context = { ...context, shedCount: 0, deviceCount: 0, openAlertCount: 0 };
      }
    } catch {
      // guest user — no auth context boost
    }

    const res = matcher.match(body.query, context);
    // Return decision tier and issues ONLY — never expose percentages/scores to users
    return {
      tier: res.tier,
      primary: res.primary,
      topMatches: res.topMatches,
      nextMatches: res.nextMatches,
      showCategories: res.showCategories,
      offerTicket: res.offerTicket,
      latencyMs: res.latencyMs,
    };
  });

  // ── 0b. Redacted Unmatched / Unsolved Query Logging ───────────────────────
  app.post('/api/v1/support/unmatched', unmatchedLogLimiter, async (req: Request, reply: Response) => {
    const body = UnmatchedQuerySchema.parse(req.body ?? {});
    const redacted = redactPii(body.query);
    const norm = normalizeQuery(redacted);
    if (!redacted || !norm) {
      return reply.status(204).send();
    }

    const existing = await UnmatchedSupportQueryModel.findOne({
      normalizedQuery: norm,
      status: 'pending',
    });
    if (existing) {
      existing.occurrences += 1;
      existing.lastSeenAt = new Date();
      await existing.save();
      return reply.status(200).send({ saved: true, id: String(existing._id) });
    }

    const doc = await UnmatchedSupportQueryModel.create({
      redactedQuery: redacted,
      normalizedQuery: norm,
      language: body.language,
      pageUrl: body.pageUrl ?? '',
      topIssueId: body.topIssueId ?? '',
      reason: body.reason,
      status: 'pending',
    });
    return reply.status(201).send({ saved: true, id: String(doc._id) });
  });

  // ── 1. Real Signed-in Diagnostics (only for farms user may access) ────────
  app.get('/api/v1/support/diagnostics', async (req: Request) => {
    const ctx = await requireAuth(req);
    const memberships = await MembershipModel.find({ userId: ctx.userId, status: 'active' })
      .select('farmId role')
      .lean<any[]>();
    const farmIds = memberships.map((m) => m.farmId);
    if (farmIds.length === 0) {
      return {
        hasFarm: false,
        farmCount: 0,
        shedCount: 0,
        activeBatchCount: 0,
        deviceCount: 0,
        onlineDeviceCount: 0,
        lastReadingAt: null,
        summaryEn: 'You have not created a farm yet. Open /onboarding to create your first farm.',
        summaryHi: 'आपने अभी तक कोई फार्म नहीं बनाया है। /onboarding खोलकर पहला फार्म बनाएँ।',
      };
    }

    const [shedCount, activeBatchCount, devices] = await Promise.all([
      ShedModel.countDocuments({ farmId: { $in: farmIds }, archivedAt: null }),
      BatchModel.countDocuments({ farmId: { $in: farmIds }, status: { $ne: 'closed' } }),
      DeviceModel.find({ farmId: { $in: farmIds }, status: { $ne: 'revoked' } })
        .select('status lastSeenAt')
        .lean<any[]>(),
    ]);

    const onlineDeviceCount = devices.filter((d) => d.status === 'online').length;
    const latestSeen = devices
      .map((d) => (d.lastSeenAt ? new Date(d.lastSeenAt).getTime() : 0))
      .reduce((a, b) => Math.max(a, b), 0);

    return {
      hasFarm: true,
      farmCount: farmIds.length,
      shedCount,
      activeBatchCount,
      deviceCount: devices.length,
      onlineDeviceCount,
      lastReadingAt: latestSeen > 0 ? new Date(latestSeen).toISOString() : null,
      summaryEn:
        shedCount === 0
          ? 'Your farm exists, but no sheds are added yet.'
          : activeBatchCount === 0
            ? `You have ${shedCount} shed(s), but no active batch placed.`
            : devices.length === 0
              ? `${shedCount} shed(s), ${activeBatchCount} active batch(es), no Devices paired yet.`
              : `${onlineDeviceCount}/${devices.length} Device(s) currently online.`,
      summaryHi:
        shedCount === 0
          ? 'आपका फार्म बना है, पर अभी कोई शेड नहीं जोड़ा गया है।'
          : activeBatchCount === 0
            ? `आपके ${shedCount} शेड हैं, पर कोई सक्रिय बैच नहीं है।`
            : devices.length === 0
              ? `${shedCount} शेड, ${activeBatchCount} सक्रिय बैच, अभी कोई डिवाइस नहीं जुड़ा है।`
              : `${onlineDeviceCount}/${devices.length} डिवाइस अभी ऑनलाइन हैं।`,
    };
  });

  // ── 2. Guest Ticket (for logged-out users with login issues) ───────────────
  app.post('/api/v1/support/guest-tickets', guestTicketLimiter, async (req: Request, reply: Response) => {
    const body = CreateGuestTicketSchema.parse(req.body ?? {});

    if (body.idempotencyKey) {
      const existing = await SupportTicketModel.findOne({ idempotencyKey: body.idempotencyKey }).lean<any>();
      if (existing) {
        return reply.status(200).send({ ticket: formatTicket(existing), duplicate: true });
      }
    }

    const kbIssue = body.issueId ? getIssueById(body.issueId) : undefined;
    const priority = kbIssue?.priority === 'urgent' ? 'urgent' : 'normal';

    const ticket = await SupportTicketModel.create({
      ticketNumber: makeTicketNumber(),
      isGuest: true,
      guestName: body.guestName,
      guestContact: body.guestContact,
      category: body.category,
      issueId: body.issueId || '',
      subject: body.subject,
      description: body.description,
      message: body.description,
      priority,
      status: 'open',
      context: body.context || {},
      idempotencyKey: body.idempotencyKey || undefined,
      unreadByAdmin: true,
      unreadByCustomer: false,
      lastActivityAt: new Date(),
    });

    await SupportAuditModel.create({
      ticketId: ticket._id,
      actorName: body.guestName,
      action: 'ticket.created_guest',
      summary: `Guest ticket ${ticket.ticketNumber} created`,
    });

    return reply.status(201).send({ ticket: formatTicket(ticket) });
  });

  // ── 3. Authenticated Customer Tickets ──────────────────────────────────────
  app.post('/api/v1/support/tickets', async (req: Request, reply: Response) => {
    const ctx = await requireAuth(req);
    const body = CreateCustomerTicketSchema.parse(req.body ?? {});

    if (body.idempotencyKey) {
      const existing = await SupportTicketModel.findOne({
        idempotencyKey: body.idempotencyKey,
        userId: ctx.userId,
      }).lean<any>();
      if (existing) {
        return reply.status(200).send({ ticket: formatTicket(existing), duplicate: true });
      }
    }

    let farmId: string | null = null;
    if (body.farmId) {
      assertObjectId(body.farmId, 'farmId');
      const mem = await MembershipModel.findOne({
        userId: ctx.userId,
        farmId: body.farmId,
        status: 'active',
      }).lean();
      if (!mem) {
        throw new ApiError(403, 'FORBIDDEN', 'You do not have access to that farm.', 'आपको इस फार्म की अनुमति नहीं है।');
      }
      farmId = body.farmId;
    }

    // Enforce urgent/high priority floor from KB (e.g., audit failure is always high, urgent safety always urgent)
    const kbIssue = body.issueId ? getIssueById(body.issueId) : undefined;
    let priority = body.priority;
    if (kbIssue && (PRIORITY_RANK[kbIssue.priority] ?? 0) > (PRIORITY_RANK[priority] ?? 0)) {
      priority = kbIssue.priority;
    }

    const user = await UserModel.findById(ctx.userId).select('name phoneMasked').lean<any>();
    const ticket = await SupportTicketModel.create({
      ticketNumber: makeTicketNumber(),
      userId: ctx.userId,
      farmId,
      isGuest: false,
      category: body.category,
      issueId: body.issueId || '',
      subject: body.subject,
      description: body.description,
      message: body.description,
      priority,
      status: 'open',
      botTranscript: body.botTranscript || [],
      context: body.context || {},
      idempotencyKey: body.idempotencyKey || undefined,
      unreadByAdmin: true,
      unreadByCustomer: false,
      lastActivityAt: new Date(),
    });

    await SupportAuditModel.create({
      ticketId: ticket._id,
      actorUserId: ctx.userId,
      actorName: user?.name || user?.phoneMasked || 'Customer',
      action: 'ticket.created',
      summary: `Ticket ${ticket.ticketNumber} created (${priority})`,
    });

    return reply.status(201).send({ ticket: formatTicket(ticket) });
  });

  app.get('/api/v1/support/tickets', async (req: Request) => {
    const ctx = await requireAuth(req);
    const tickets = await SupportTicketModel.find({ userId: ctx.userId })
      .populate('farmId', 'name')
      .sort({ lastActivityAt: -1, createdAt: -1 })
      .limit(100)
      .lean<any[]>();
    return { tickets: tickets.map((t) => formatTicket(t, false)) };
  });

  app.get('/api/v1/support/tickets/:ticketId', async (req: Request) => {
    const ctx = await requireAuth(req);
    const { ticketId } = req.params as { ticketId: string };
    assertObjectId(ticketId, 'ticketId');
    const ticket = await SupportTicketModel.findOne({ _id: ticketId, userId: ctx.userId })
      .populate('farmId', 'name')
      .lean<any>();
    if (!ticket) throw new ApiError(404, 'TICKET_NOT_FOUND', 'Ticket not found.', 'टिकट नहीं मिला।');

    // Never expose internal notes to customers!
    const messages = await SupportMessageModel.find({ ticketId, visibility: 'public' })
      .sort({ createdAt: 1 })
      .lean<any[]>();

    if (ticket.unreadByCustomer) {
      await SupportTicketModel.updateOne({ _id: ticketId }, { unreadByCustomer: false });
    }

    return {
      ticket: formatTicket(ticket, false),
      messages: messages.map((m) => ({
        id: String(m._id),
        senderType: m.senderType,
        senderName: m.senderName,
        body: m.body,
        createdAt: m.createdAt,
      })),
    };
  });

  app.post('/api/v1/support/tickets/:ticketId/messages', async (req: Request, reply: Response) => {
    const ctx = await requireAuth(req);
    const { ticketId } = req.params as { ticketId: string };
    assertObjectId(ticketId, 'ticketId');
    const body = CustomerReplySchema.parse(req.body ?? {});

    const ticket = await SupportTicketModel.findOne({ _id: ticketId, userId: ctx.userId });
    if (!ticket) throw new ApiError(404, 'TICKET_NOT_FOUND', 'Ticket not found.', 'टिकट नहीं मिला।');
    const user = await UserModel.findById(ctx.userId).select('name phoneMasked').lean<any>();

    const message = await SupportMessageModel.create({
      ticketId: ticket._id,
      senderType: 'customer',
      senderUserId: ctx.userId,
      senderName: user?.name || user?.phoneMasked || 'Customer',
      visibility: 'public',
      body: body.body,
    });

    ticket.unreadByAdmin = true;
    ticket.lastActivityAt = new Date();
    if (ticket.status === 'waiting_for_customer') ticket.status = 'open';
    await ticket.save();

    return reply.status(201).send({
      message: {
        id: String(message._id),
        senderType: message.senderType,
        senderName: message.senderName,
        body: message.body,
        createdAt: message.createdAt,
      },
    });
  });

  app.post('/api/v1/support/tickets/:ticketId/reopen', async (req: Request) => {
    const ctx = await requireAuth(req);
    const { ticketId } = req.params as { ticketId: string };
    assertObjectId(ticketId, 'ticketId');
    const ticket = await SupportTicketModel.findOne({ _id: ticketId, userId: ctx.userId });
    if (!ticket) throw new ApiError(404, 'TICKET_NOT_FOUND', 'Ticket not found.', 'टिकट नहीं मिला।');
    const prev = ticket.status;
    ticket.status = 'open';
    ticket.resolvedAt = null;
    ticket.closedAt = null;
    ticket.unreadByAdmin = true;
    ticket.lastActivityAt = new Date();
    await ticket.save();

    await SupportAuditModel.create({
      ticketId: ticket._id,
      actorUserId: ctx.userId,
      actorName: 'Customer',
      action: 'ticket.reopened',
      field: 'status',
      fromValue: prev,
      toValue: 'open',
      summary: `Customer reopened ticket (${prev} → open)`,
    });
    return { ticket: formatTicket(ticket, false) };
  });

  // ── 4. Single-file GridFS Attachment Upload & Authorized Download ──────────
  app.post(
    '/api/v1/support/tickets/:ticketId/attachments',
    supportUploadLimiter,
    express.raw({ type: ['image/*', 'video/*', 'application/octet-stream'], limit: '2.5mb' }),
    async (req: Request, reply: Response) => {
      const ctx = await requireAuth(req);
      const { ticketId } = req.params as { ticketId: string };
      assertObjectId(ticketId, 'ticketId');

      const ticket = await SupportTicketModel.findOne({ _id: ticketId, userId: ctx.userId });
      if (!ticket) throw new ApiError(404, 'TICKET_NOT_FOUND', 'Ticket not found.', 'टिकट नहीं मिला।');

      const rawBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const detected = validateAttachmentBuffer(rawBuf, ticket.attachments || []);
      const safeName = `${crypto.randomBytes(8).toString('hex')}.${detected.ext}`;

      const fileId = await saveBufferToGridFs(rawBuf, safeName, detected.mimeType, {
        ticketId: String(ticket._id),
        userId: ctx.userId,
        kind: detected.kind,
      });

      const meta = {
        fileId,
        filename: safeName,
        mimeType: detected.mimeType,
        kind: detected.kind,
        sizeBytes: rawBuf.length,
        uploadedAt: new Date(),
      };
      ticket.attachments.push(meta);
      ticket.unreadByAdmin = true;
      ticket.lastActivityAt = new Date();
      await ticket.save();

      return reply.status(201).send({ attachment: meta });
    },
  );

  app.get('/api/v1/support/tickets/:ticketId/attachments/:fileId', async (req: Request, reply: Response) => {
    const ctx = await requireAuth(req);
    const { ticketId, fileId } = req.params as { ticketId: string; fileId: string };
    assertObjectId(ticketId, 'ticketId');
    assertObjectId(fileId, 'fileId');

    const user = await UserModel.findById(ctx.userId).select('isPlatformAdmin status').lean<any>();
    const isAdmin = Boolean(user && user.status === 'active' && user.isPlatformAdmin);

    const ticket = isAdmin
      ? await SupportTicketModel.findById(ticketId).lean<any>()
      : await SupportTicketModel.findOne({ _id: ticketId, userId: ctx.userId }).lean<any>();
    if (!ticket) throw new ApiError(404, 'TICKET_NOT_FOUND', 'Ticket not found.', 'टिकट नहीं मिला।');

    const att = (ticket.attachments || []).find((a: any) => a.fileId === fileId);
    if (!att) throw new ApiError(404, 'FILE_NOT_FOUND', 'Attachment not found.', 'फ़ाइल नहीं मिली।');

    const bucket = getSupportBucket();
    reply.setHeader('Content-Type', att.mimeType);
    reply.setHeader('Content-Disposition', `inline; filename="${att.filename}"`);
    reply.setHeader('X-Content-Type-Options', 'nosniff');
    bucket.openDownloadStream(new mongoose.Types.ObjectId(fileId)).pipe(reply);
  });

  // ── 5. Platform Admin Support Desk APIs ────────────────────────────────────
  app.get('/api/v1/admin/support', adminLimiter, async (req: Request) => {
    await requirePlatformAdmin(req);
    const { status, priority, category, search } = req.query as {
      status?: string;
      priority?: string;
      category?: string;
      search?: string;
    };

    const filter: Record<string, unknown> = {};
    if (status && status !== 'all') filter.status = status;
    if (priority && priority !== 'all') filter.priority = priority;
    if (category && category !== 'all') filter.category = category;
    if (search && search.trim()) {
      const safe = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { ticketNumber: { $regex: safe, $options: 'i' } },
        { subject: { $regex: safe, $options: 'i' } },
        { guestContact: { $regex: safe, $options: 'i' } },
        { guestName: { $regex: safe, $options: 'i' } },
      ];
    }

    const [tickets, allForStats, admins] = await Promise.all([
      SupportTicketModel.find(filter)
        .populate('userId', 'name phoneMasked emailMasked')
        .populate('farmId', 'name')
        .populate('assigneeId', 'name')
        .sort({ lastActivityAt: -1, createdAt: -1 })
        .limit(200)
        .lean<any[]>(),
      SupportTicketModel.find({})
        .select('status priority category issueId unreadByAdmin')
        .lean<any[]>(),
      UserModel.find({ isPlatformAdmin: true, status: 'active' }).select('name phoneMasked').lean<any[]>(),
    ]);

    // Sort Urgent first, then newest activity
    tickets.sort((a, b) => {
      const pa = a.status === 'resolved' || a.status === 'closed' ? 0 : PRIORITY_RANK[a.priority] ?? 2;
      const pb = b.status === 'resolved' || b.status === 'closed' ? 0 : PRIORITY_RANK[b.priority] ?? 2;
      if (pb !== pa) return pb - pa;
      return new Date(b.lastActivityAt || b.createdAt).getTime() - new Date(a.lastActivityAt || a.createdAt).getTime();
    });

    const byStatus: Record<string, number> = {
      open: 0,
      in_progress: 0,
      waiting_for_customer: 0,
      resolved: 0,
      closed: 0,
    };
    const issueCounts = new Map<string, number>();
    let unreadCount = 0;
    for (const row of allForStats) {
      byStatus[row.status] = (byStatus[row.status] ?? 0) + 1;
      if (row.unreadByAdmin) unreadCount += 1;
      const key = row.issueId || row.category || 'other';
      issueCounts.set(key, (issueCounts.get(key) ?? 0) + 1);
    }
    const topIssues = Array.from(issueCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([key, count]) => ({ key, count }));

    return {
      tickets: tickets.map((t) => formatTicket(t, true)),
      stats: { total: allForStats.length, unreadCount, byStatus, topIssues },
      admins: admins.map((a) => ({ id: String(a._id), name: a.name || a.phoneMasked })),
    };
  });

  app.get('/api/v1/admin/support/:ticketId', adminLimiter, async (req: Request) => {
    await requirePlatformAdmin(req);
    const { ticketId } = req.params as { ticketId: string };
    assertObjectId(ticketId, 'ticketId');
    const ticket = await SupportTicketModel.findById(ticketId)
      .populate('userId', 'name phoneMasked emailMasked')
      .populate('farmId', 'name')
      .populate('assigneeId', 'name')
      .lean<any>();
    if (!ticket) throw new ApiError(404, 'TICKET_NOT_FOUND', 'Ticket not found.', 'टिकट नहीं मिला।');

    if (ticket.unreadByAdmin) {
      await SupportTicketModel.updateOne({ _id: ticketId }, { unreadByAdmin: false });
    }

    const [messages, audits] = await Promise.all([
      SupportMessageModel.find({ ticketId }).sort({ createdAt: 1 }).lean<any[]>(),
      SupportAuditModel.find({ ticketId }).sort({ createdAt: -1 }).limit(100).lean<any[]>(),
    ]);

    return {
      ticket: formatTicket({ ...ticket, unreadByAdmin: false }, true),
      messages: messages.map((m) => ({
        id: String(m._id),
        senderType: m.senderType,
        senderName: m.senderName,
        visibility: m.visibility,
        body: m.body,
        createdAt: m.createdAt,
      })),
      audits: audits.map((a) => ({
        id: String(a._id),
        actorName: a.actorName,
        action: a.action,
        field: a.field,
        fromValue: a.fromValue,
        toValue: a.toValue,
        summary: a.summary,
        createdAt: a.createdAt,
      })),
    };
  });

  app.patch('/api/v1/admin/support/:ticketId', adminLimiter, async (req: Request) => {
    const { userId, adminUser } = await requirePlatformAdmin(req);
    const { ticketId } = req.params as { ticketId: string };
    assertObjectId(ticketId, 'ticketId');
    const body = AdminTicketPatchSchema.parse(req.body ?? {});

    const ticket = await SupportTicketModel.findById(ticketId);
    if (!ticket) throw new ApiError(404, 'TICKET_NOT_FOUND', 'Ticket not found.', 'टिकट नहीं मिला।');

    const actorName = adminUser?.name || adminUser?.phoneMasked || 'Admin';
    const changes: Array<{ field: string; from: string; to: string }> = [];

    if (body.status && body.status !== ticket.status) {
      changes.push({ field: 'status', from: ticket.status, to: body.status });
      ticket.status = body.status;
      if (body.status === 'resolved') ticket.resolvedAt = new Date();
      if (body.status === 'closed') ticket.closedAt = new Date();
      ticket.unreadByCustomer = true;
    }
    if (body.priority && body.priority !== ticket.priority) {
      changes.push({ field: 'priority', from: ticket.priority, to: body.priority });
      ticket.priority = body.priority;
    }
    if (body.assigneeId !== undefined) {
      const next = body.assigneeId ? assertObjectId(body.assigneeId, 'assigneeId') : null;
      const prev = ticket.assigneeId ? String(ticket.assigneeId) : '';
      if ((next ?? '') !== prev) {
        changes.push({ field: 'assigneeId', from: prev || 'unassigned', to: next || 'unassigned' });
        ticket.assigneeId = next;
      }
    }

    ticket.lastActivityAt = new Date();
    await ticket.save();

    for (const c of changes) {
      await SupportAuditModel.create({
        ticketId: ticket._id,
        actorUserId: userId,
        actorName,
        action: `ticket.${c.field}_changed`,
        field: c.field,
        fromValue: c.from,
        toValue: c.to,
        summary: `Changed ${c.field}: ${c.from} → ${c.to}`,
      });
    }

    return { ticket: formatTicket(ticket, true) };
  });

  app.post('/api/v1/admin/support/:ticketId/messages', adminLimiter, async (req: Request, reply: Response) => {
    const { userId, adminUser } = await requirePlatformAdmin(req);
    const { ticketId } = req.params as { ticketId: string };
    assertObjectId(ticketId, 'ticketId');
    const body = AdminTicketReplySchema.parse(req.body ?? {});

    const ticket = await SupportTicketModel.findById(ticketId);
    if (!ticket) throw new ApiError(404, 'TICKET_NOT_FOUND', 'Ticket not found.', 'टिकट नहीं मिला।');

    const senderName = adminUser?.name || adminUser?.phoneMasked || 'Support Team';
    const message = await SupportMessageModel.create({
      ticketId: ticket._id,
      senderType: 'admin',
      senderUserId: userId,
      senderName,
      visibility: body.visibility,
      body: body.body,
    });

    ticket.lastActivityAt = new Date();
    ticket.unreadByAdmin = false;
    if (body.visibility === 'public') {
      ticket.unreadByCustomer = true;
      ticket.adminReply = body.body;
      if (ticket.status === 'open') ticket.status = 'waiting_for_customer';
    }
    await ticket.save();

    await SupportAuditModel.create({
      ticketId: ticket._id,
      actorUserId: userId,
      actorName: senderName,
      action: body.visibility === 'internal' ? 'ticket.internal_note' : 'ticket.public_reply',
      summary: body.visibility === 'internal' ? 'Added internal note' : 'Sent public reply to customer',
    });

    return reply.status(201).send({
      message: {
        id: String(message._id),
        senderType: message.senderType,
        senderName: message.senderName,
        visibility: message.visibility,
        body: message.body,
        createdAt: message.createdAt,
      },
    });
  });

  // ── Admin-only Unmatched Queries Review & Approval ────────────────────────
  app.get('/api/v1/admin/support/unmatched', adminLimiter, async (req: Request) => {
    await requirePlatformAdmin(req);
    const status = String((req.query as any)?.status || 'pending');
    const filter: Record<string, any> = {};
    if (['pending', 'approved', 'dismissed'].includes(status)) {
      filter.status = status;
    }
    const items = await UnmatchedSupportQueryModel.find(filter)
      .sort({ occurrences: -1, lastSeenAt: -1 })
      .limit(200)
      .lean<any[]>();
    return {
      items: items.map((i) => ({
        id: String(i._id),
        redactedQuery: i.redactedQuery,
        normalizedQuery: i.normalizedQuery,
        language: i.language,
        pageUrl: i.pageUrl,
        topIssueId: i.topIssueId,
        reason: i.reason,
        status: i.status,
        assignedIssueId: i.assignedIssueId,
        approvedPhrase: i.approvedPhrase,
        occurrences: i.occurrences,
        lastSeenAt: i.lastSeenAt,
        createdAt: i.createdAt,
      })),
    };
  });

  app.patch('/api/v1/admin/support/unmatched/:id', adminLimiter, async (req: Request) => {
    const { userId } = await requirePlatformAdmin(req);
    const { id } = req.params as { id: string };
    assertObjectId(id, 'unmatchedQueryId');
    const body = AdminUnmatchedPatchSchema.parse(req.body ?? {});

    const doc = await UnmatchedSupportQueryModel.findById(id);
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Unmatched query not found.', 'क्वेरी नहीं मिली।');

    if (body.action === 'approve') {
      if (!body.assignedIssueId || !getIssueById(body.assignedIssueId)) {
        throw new ApiError(400, 'INVALID_ISSUE', 'Valid issue ID required to approve.', 'मान्य समस्या ID चुनें।');
      }
      doc.status = 'approved';
      doc.assignedIssueId = body.assignedIssueId;
      doc.approvedPhrase = redactPii(body.approvedPhrase || doc.redactedQuery);
    } else {
      doc.status = 'dismissed';
    }
    doc.reviewedByUserId = userId;
    doc.reviewedAt = new Date();
    await doc.save();

    invalidateMatcherCache();
    return {
      item: {
        id: String(doc._id),
        status: doc.status,
        assignedIssueId: doc.assignedIssueId,
        approvedPhrase: doc.approvedPhrase,
      },
    };
  });
}
