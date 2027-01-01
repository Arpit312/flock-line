import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'node:http';
import dns from 'node:dns';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import mqtt from 'mqtt';
import { Server as SocketServer } from 'socket.io';
import { z, ZodError } from 'zod';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import {
  ActuatorCommandSchema,
  computeBatchDayAge,
  computeUniformity,
  CreateBatchSchema,
  CreateClaimCodeSchema,
  CreateFarmSchema,
  CreateLogEntrySchema,
  CreateProfileSchema,
  CreateSaleLotSchema,
  CreateShedSchema,
  CreateWeightSampleSchema,
  DeviceClaimSchema,
  lttbDownsample,
  OtpRequestSchema,
  OtpVerifySchema,
  SyncLogsBatchSchema,
  TelemetryPayloadSchema,
  ThresholdOverrideSchema,
} from '@poultry/shared';
import { env } from './config/env.js';
import {
  encryptPii,
  generateClaimCode,
  generateOtp,
  hashOtp,
  hashPassword,
  maskPhone,
  phoneBlindIndex,
  randomToken,
  sha256,
  timingSafeHexEqual,
  verifyPassword,
} from './lib/crypto.js';
import { ApiError, formatError } from './lib/errors.js';
import {
  DEVICE_MANAGE_ROLES,
  MANAGE_ROLES,
  READ_ROLES,
  requireFarmRole,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  WRITE_LOG_ROLES,
} from './lib/policy.js';
import { appendAuditLog, verifyFarmAuditChain } from './lib/audit.js';
import { isEmailOtpConfigured, maskEmail, sendOtpEmail } from './lib/mailer.js';
import {
  AlertModel,
  AuditLogModel,
  BatchModel,
  ClaimCodeModel,
  ControlActionModel,
  DeviceModel,
  FarmModel,
  LogEntryModel,
  MembershipModel,
  OrganisationModel,
  OtpChallengeModel,
  ProfileModel,
  ReadingModel,
  SaleLotModel,
  SessionModel,
  ShedModel,
  SupportTicketModel,
  ThresholdModel,
  UserModel,
  WeightSampleModel,
} from './models/index.js';
import { computeBatchKpis } from './services/kpi.js';
import { ingestTelemetry } from './services/telemetry.js';

const app: any = express();
const server = http.createServer(app);
app.disable('x-powered-by');
app.set('trust proxy', 1);

const otpRequestLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      messageEn: 'Too many OTP requests. Please wait a minute.',
      messageHi: 'बहुत अधिक OTP अनुरोध। कृपया एक मिनट प्रतीक्षा करें।',
    },
  },
});

const otpVerifyLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      messageEn: 'Too many verification attempts. Please wait a minute.',
      messageHi: 'बहुत अधिक सत्यापन प्रयास। कृपया एक मिनट प्रतीक्षा करें।',
    },
  },
});

const refreshLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      messageEn: 'Too many session refresh attempts.',
      messageHi: 'बहुत अधिक सेशन रिफ्रेश प्रयास।',
    },
  },
});

const iotClaimLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      messageEn: 'Too many device claim attempts.',
      messageHi: 'बहुत अधिक डिवाइस क्लेम प्रयास।',
    },
  },
});

const iotTelemetryLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      messageEn: 'Telemetry rate limit exceeded.',
      messageHi: 'टेलीमेट्री दर सीमा समाप्त।',
    },
  },
});

const adminLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: {
      code: 'RATE_LIMITED',
      messageEn: 'Too many admin requests. Please slow down.',
      messageHi: 'बहुत अधिक एडमिन अनुरोध। कृपया प्रतीक्षा करें।',
    },
  },
});

// Strict Zod schemas for Admin APIs
const CreateOrganisationSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    code: z.string().trim().min(2).max(24).regex(/^[a-zA-Z0-9_-]+$/),
    contactEmail: z.string().email().max(160).optional().or(z.literal('')),
    contactPhone: z.string().max(24).optional(),
    city: z.string().max(80).optional(),
    state: z.string().max(80).optional(),
    notes: z.string().max(500).optional(),
  })
  .strict();

const UpdateOrganisationSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    contactEmail: z.string().email().max(160).optional().or(z.literal('')),
    contactPhone: z.string().max(24).optional(),
    city: z.string().max(80).optional(),
    state: z.string().max(80).optional(),
    status: z.enum(['active', 'suspended']).optional(),
    notes: z.string().max(500).optional(),
  })
  .strict();

const UpdateAdminUserSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    status: z.enum(['active', 'suspended']).optional(),
    isPlatformAdmin: z.boolean().optional(),
    membershipId: z.string().optional(),
    role: z.enum(['owner', 'manager', 'worker', 'vet', 'integrator_staff', 'installer', 'admin']).optional(),
  })
  .strict();

const UpdateAdminProfileSchema = z
  .object({
    verified: z.boolean(),
    sourceNote: z.string().max(300).optional(),
  })
  .strict();

const CreateSupportTicketSchema = z
  .object({
    subject: z.string().trim().min(3).max(120),
    message: z.string().trim().min(5).max(2000),
    category: z.enum(['device', 'account', 'climate', 'technical', 'other']).optional(),
    priority: z.enum(['low', 'medium', 'high']).optional(),
  })
  .strict();

const UpdateSupportTicketSchema = z
  .object({
    status: z.enum(['open', 'in_progress', 'resolved']).optional(),
    priority: z.enum(['low', 'medium', 'high']).optional(),
    adminReply: z.string().max(2000).optional(),
  })
  .strict();

// Strict Zod schemas for auth & profile routes
const LoginBodySchema = z
  .object({
    identifier: z.string().min(3).max(160).optional(),
    email: z.string().min(3).max(160).optional(),
    phone: z.string().min(10).max(20).optional(),
    password: z.string().min(1).max(128),
  })
  .strict();

const RegisterBodySchema = z
  .object({
    mode: z.enum(['email', 'phone']).optional(),
    email: z.string().email().max(160).optional(),
    phone: z.string().min(10).max(20).optional(),
    name: z.string().max(80).optional(),
    password: z.string().min(6).max(128),
    otp: z.string().regex(/^\d{6}$/),
    language: z.enum(['hi', 'en']).optional(),
  })
  .strict();

const EmailOtpRequestSchema = z
  .object({
    email: z.string().email().max(160),
    language: z.enum(['hi', 'en']).optional(),
  })
  .strict();

const PatchMeSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    language: z.enum(['hi', 'en']).optional(),
  })
  .strict();

function assertValidObjectId(id: string | undefined, label = 'ID'): string {
  if (!id || !mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'INVALID_ID', `Invalid ${label}`, `अमान्य ${label}`);
  }
  return id;
}

/** Neutralize spreadsheet formula injection (CWE-1236) before CSV quoting */
function safeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return JSON.stringify(neutralized);
}

function wrapRouteHandler(handler: (req: Request, reply: Response) => Promise<unknown> | unknown) {
  return async (req: Request, reply: Response, next: NextFunction) => {
    (req as Request & { id: string }).id = String(req.headers['x-request-id'] ?? randomToken(8));
    try {
      const result = await handler(req, reply);
      if (result !== undefined && result !== reply && !reply.headersSent) {
        reply.json(result);
      }
    } catch (err) {
      next(err);
    }
  };
}

const rawExpressMiddlewares = new Set<unknown>([
  otpRequestLimiter,
  otpVerifyLimiter,
  refreshLimiter,
  iotClaimLimiter,
  iotTelemetryLimiter,
  adminLimiter,
]);

(['get', 'post', 'put', 'patch', 'delete'] as const).forEach((method) => {
  const original = app[method].bind(app);
  (app as any)[method] = (path: string, ...handlers: unknown[]) => {
    const callbacks = handlers
      .filter((handler) => typeof handler === 'function')
      .map((handler) => {
        if (rawExpressMiddlewares.has(handler) || (handler as Function).length >= 3) {
          return handler;
        }
        return wrapRouteHandler(handler as (req: Request, reply: Response) => unknown);
      });
    return original(path, ...callbacks);
  };
});

// Helper to extract authenticated user from Bearer header or HttpOnly cookie
async function requireAuth(req: Request) {
  const authHeader = req.headers.authorization;
  let token = '';
  if (authHeader?.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (req.cookies?.fl_access) {
    token = req.cookies.fl_access;
  }
  if (!token) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required', 'प्रमाणीकरण आवश्यक है');
  }
  const ctx = await verifyAccessToken(token);
  const session = await SessionModel.findOne({ _id: ctx.sessionId, userId: ctx.userId, revoked: false }).lean<any>();
  if (!session) {
    throw new ApiError(401, 'SESSION_REVOKED', 'Session revoked or expired', 'सत्र रद्द या समाप्त हो गया है');
  }
  return ctx;
}

function setAuthCookies(reply: Response, accessToken: string, refreshToken: string) {
  const secure = env.NODE_ENV === 'production';
  reply.cookie('fl_access', accessToken, {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
    maxAge: 15 * 60 * 1000,
  });
  reply.cookie('fl_refresh', refreshToken, {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/api/v1/auth',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

const DEMO_EMAIL = (process.env.DEMO_EMAIL ?? 'demo@flockline.app').trim().toLowerCase();
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'FlockLine@123';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL ?? 'admin@flockline.app').trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'Admin@FlockLine123';

/** Strict backend guard — EVERY /api/v1/admin/* route MUST call this */
async function requirePlatformAdmin(req: Request) {
  const ctx = await requireAuth(req);
  const user = await UserModel.findById(ctx.userId).lean<any>();
  if (!user || user.status !== 'active' || user.isPlatformAdmin !== true) {
    throw new ApiError(
      403,
      'ADMIN_REQUIRED',
      'Platform administrator privileges required.',
      'इस कार्य के लिए एडमिन अनुमति आवश्यक है।',
    );
  }
  return { ...ctx, adminUser: user };
}

function normalizeLoginIdentifier(raw: string): { kind: 'email' | 'phone'; canonical: string; hash: string; masked: string } | null {
  const value = raw.trim();
  if (!value) return null;
  if (value.includes('@')) {
    const email = value.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
    return {
      kind: 'email',
      canonical: `email:${email}`,
      hash: phoneBlindIndex(`email:${email}`),
      masked: maskEmail(email),
    };
  }
  const digits = value.replace(/\D/g, '');
  const ten = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (ten.length !== 10) return null;
  const phone = `+91${ten}`;
  return {
    kind: 'phone',
    canonical: phone,
    hash: phoneBlindIndex(phone),
    masked: maskPhone(phone),
  };
}

async function issueUserSessionResponse(user: any, req: Request, reply: Response) {
  const familyId = randomToken(16);
  const refreshToken = await signRefreshToken({ userId: String(user._id), familyId });
  const session = await SessionModel.create({
    userId: user._id,
    familyId,
    refreshTokenHash: sha256(refreshToken),
    userAgent: req.headers['user-agent'] ?? '',
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  });

  const accessToken = await signAccessToken({ userId: String(user._id), sessionId: String(session._id) });
  setAuthCookies(reply, accessToken, refreshToken);

  const memberships = await MembershipModel.find({ userId: user._id, status: 'active' })
    .populate('farmId', 'name village district state tz')
    .lean<any[]>();

  return {
    accessToken,
    user: {
      id: String(user._id),
      name: user.name,
      phoneMasked: user.phoneMasked,
      language: user.language,
      isPlatformAdmin: Boolean(user.isPlatformAdmin),
    },
    farms: memberships
      .filter((m) => m.farmId)
      .map((m) => {
        const f = m.farmId as unknown as { _id: string; name: string; village?: string; district?: string; state?: string; tz: string };
        return {
          id: String(f._id),
          name: f.name,
          village: f.village,
          district: f.district,
          state: f.state,
          tz: f.tz,
          role: m.role,
          permission: m.permission,
        };
      }),
  };
}

async function ensureDemoUser() {
  const identifier = `email:${DEMO_EMAIL}`;
  const demoHash = phoneBlindIndex(identifier);
  let user = await UserModel.findOne({ phoneHash: demoHash });
  if (!user) {
    user = await UserModel.create({
      phoneEncrypted: encryptPii(identifier),
      phoneHash: demoHash,
      phoneMasked: maskEmail(DEMO_EMAIL),
      emailHash: demoHash,
      emailMasked: maskEmail(DEMO_EMAIL),
      passwordHash: hashPassword(DEMO_PASSWORD),
      name: 'Demo Farmer',
      language: 'en',
      status: 'active',
    });
  } else {
    let dirty = false;
    if (!user.passwordHash || !verifyPassword(DEMO_PASSWORD, user.passwordHash)) {
      user.passwordHash = hashPassword(DEMO_PASSWORD);
      dirty = true;
    }
    if (!user.emailHash) {
      user.emailHash = demoHash;
      user.emailMasked = maskEmail(DEMO_EMAIL);
      dirty = true;
    }
    if (user.status !== 'active') {
      user.status = 'active';
      dirty = true;
    }
    if (!user.name) {
      user.name = 'Demo Farmer';
      dirty = true;
    }
    if (dirty) await user.save();
  }

  // Ensure demo account has at least one active farm so every app page works out of the box
  const membership = await MembershipModel.findOne({ userId: user._id, status: 'active' }).lean();
  if (!membership) {
    const farm = await FarmModel.create({
      name: 'FlockLine Demo Farm',
      village: 'Demo Nagar',
      district: 'Pune',
      state: 'Maharashtra',
      tz: 'Asia/Kolkata',
    });
    await MembershipModel.create({
      userId: user._id,
      farmId: farm._id,
      role: 'owner',
      permission: 'operator',
      status: 'active',
    });
  }
  return user;
}

async function ensureAdminUser() {
  const identifier = `email:${ADMIN_EMAIL}`;
  const adminHash = phoneBlindIndex(identifier);
  let user = await UserModel.findOne({ phoneHash: adminHash });
  if (!user) {
    user = await UserModel.create({
      phoneEncrypted: encryptPii(identifier),
      phoneHash: adminHash,
      phoneMasked: maskEmail(ADMIN_EMAIL),
      emailHash: adminHash,
      emailMasked: maskEmail(ADMIN_EMAIL),
      passwordHash: hashPassword(ADMIN_PASSWORD),
      isPlatformAdmin: true,
      name: 'Platform Admin',
      language: 'en',
      status: 'active',
    });
  } else {
    let dirty = false;
    if (!user.passwordHash || !verifyPassword(ADMIN_PASSWORD, user.passwordHash)) {
      user.passwordHash = hashPassword(ADMIN_PASSWORD);
      dirty = true;
    }
    if (!user.isPlatformAdmin) {
      user.isPlatformAdmin = true;
      dirty = true;
    }
    if (user.status !== 'active') {
      user.status = 'active';
      dirty = true;
    }
    if (dirty) await user.save();
  }
  return user;
}

let initialized = false;

export async function initializeApp() {
  if (initialized) return app;
  initialized = true;
  const allowedOrigins = (env.ALLOWED_ORIGIN ?? env.WEB_ORIGIN)
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter((s) => s && s !== '*');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          connectSrc: ["'self'", ...allowedOrigins],
          frameAncestors: ["'none'"],
        },
      },
      frameguard: { action: 'deny' },
      hsts: { maxAge: 31536000, includeSubDomains: true },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );
  app.use(cors({
    origin: allowedOrigins,
    credentials: true,
  }));
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(rateLimit({
    windowMs: 60 * 1000,
    limit: 120,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  }));

  // Connect MongoDB (non-blocking retry warning if local DB isn't started yet)
  let dbConnected = false;
  try {
    if (env.MONGODB_URI.startsWith('mongodb+srv://')) {
      // Fix for ISP/Windows DNS servers that refuse MongoDB Atlas SRV lookups
      dns.setServers(['8.8.8.8', '1.1.1.1']);
    }
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    dbConnected = true;
    console.info('✅ Connected to MongoDB');
    try {
      await ensureDemoUser();
      await ensureAdminUser();
      console.info(`✅ Demo account ready: ${DEMO_EMAIL}`);
      console.info(`✅ Platform Admin account ready: ${ADMIN_EMAIL}`);
    } catch (seedErr) {
      console.warn('⚠️ Account seed skipped:', (seedErr as Error).message);
    }
  } catch (err) {
    console.warn(
      `⚠️ MongoDB not reachable: ${(err as Error).message}. /health/ready will report 503.`,
    );
  }

  mongoose.connection.on('connected', () => {
    dbConnected = true;
  });
  mongoose.connection.on('disconnected', () => {
    dbConnected = false;
  });

  // Socket.io Real-time Gateway
  const io = new SocketServer(server, {
    cors: {
      origin: env.WEB_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = (socket.handshake.auth?.token as string | undefined) ?? '';
      if (!token) return next(new Error('Unauthorized'));
      const ctx = await verifyAccessToken(token);
      socket.data.userId = ctx.userId;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('farm:join', async (farmId: string) => {
      try {
        if (!farmId || !socket.data.userId) return;
        await requireFarmRole(socket.data.userId, farmId, READ_ROLES);
        socket.join(`farm:${farmId}`);
        // Send live snapshot on join
        const devices = await DeviceModel.find({ farmId })
          .select('deviceId shedId name status lastSeenAt lastReading')
          .lean<any[]>();
        socket.emit('farm:snapshot', { farmId, devices });
      } catch {
        socket.emit('error', { code: 'FORBIDDEN' });
      }
    });
  });

  // Optional MQTT Broker Subscription (IoT Telemetry Bridge)
  if (env.MQTT_ENABLED) {
    const mqttClient = mqtt.connect(env.MQTT_URL, {
      username: env.MQTT_USERNAME || undefined,
      password: env.MQTT_PASSWORD || undefined,
      reconnectPeriod: 5000,
    });
    mqttClient.on('connect', () => {
      console.info('✅ Connected to MQTT broker');
      mqttClient.subscribe('$share/ingest/farm/+/shed/+/device/+/telemetry', { qos: 1 });
    });
    mqttClient.on('message', async (_topic, message) => {
      try {
        const json = JSON.parse(message.toString('utf8'));
        const parsed = TelemetryPayloadSchema.safeParse(json);
        if (!parsed.success) return;
        await ingestTelemetry(parsed.data, 'mqtt', io);
      } catch (e) {
        console.warn('MQTT message ingest error', (e as Error).message);
      }
    });
  }

  // ── Health & Version ───────────────────────────────────────────────────────
  app.get('/', async () => ({
    status: 'ok',
    service: 'flockline-api',
    health: { live: '/health/live', ready: '/health/ready' },
    version: '/api/v1/version',
  }));
  app.get('/health/live', async () => ({ status: 'ok', service: 'flockline-api', ts: new Date().toISOString() }));
  app.get('/health/ready', async (_req, reply) => {
    const ready = dbConnected && mongoose.connection.readyState === 1;
    return reply.status(ready ? 200 : 503).send({
      status: ready ? 'ready' : 'degraded',
      db: ready ? 'connected' : 'disconnected',
      mqtt: env.MQTT_ENABLED ? 'enabled' : 'disabled_http_ready',
    });
  });
  app.get('/api/v1/version', async () => ({ apiVersion: '1.0.0', minAppVersion: '1.0.0', product: 'FlockLine' }));

  // Guard middleware for DB-backed routes
  app.use((req: Request, _reply: Response, next: NextFunction) => {
    if (req.url.startsWith('/api/v1/') && !req.url.startsWith('/api/v1/version')) {
      if (!dbConnected || mongoose.connection.readyState !== 1) {
        throw new ApiError(
          503,
          'DB_UNAVAILABLE',
          'Database is not connected. Start MongoDB (`pnpm infra:up`) or check MONGODB_URI.',
          'डेटाबेस कनेक्ट नहीं है। कृपया MongoDB चालू करें।',
        );
      }
    }
    next();
  });

  // ── AUTH ROUTES ────────────────────────────────────────────────────────────
  // Fixed Password Login (Email OR Mobile Number + Password — no OTP needed!)
  app.post('/api/v1/auth/login', otpVerifyLimiter, async (req: Request, reply: Response) => {
    const body = LoginBodySchema.parse(req.body ?? {});
    const rawIdentifier = String(body.identifier ?? body.email ?? body.phone ?? '').trim();
    const password = body.password;

    if (!rawIdentifier || !password) {
      throw new ApiError(
        400,
        'MISSING_CREDENTIALS',
        'Please enter your email/mobile number and password.',
        'कृपया ईमेल/मोबाइल नंबर और पासवर्ड दर्ज करें।',
      );
    }

    const parsed = normalizeLoginIdentifier(rawIdentifier);
    if (!parsed) {
      throw new ApiError(
        400,
        'INVALID_IDENTIFIER',
        'Enter a valid email address or 10-digit mobile number.',
        'कृपया वैध ईमेल पता या 10 अंकों का मोबाइल नंबर दर्ज करें।',
      );
    }

    // Always guarantee the fixed demo & platform admin accounts exist and work
    const isDemoLogin =
      parsed.kind === 'email' && rawIdentifier.toLowerCase() === DEMO_EMAIL && password === DEMO_PASSWORD;
    const isAdminLogin =
      parsed.kind === 'email' && rawIdentifier.toLowerCase() === ADMIN_EMAIL && password === ADMIN_PASSWORD;
    let user = isAdminLogin
      ? await ensureAdminUser()
      : isDemoLogin
        ? await ensureDemoUser()
        : await UserModel.findOne({ $or: [{ phoneHash: parsed.hash }, { emailHash: parsed.hash }] });

    if (!user || (!isDemoLogin && !isAdminLogin && !verifyPassword(password, user.passwordHash))) {
      throw new ApiError(
        401,
        'INVALID_CREDENTIALS',
        'Invalid email/mobile number or password.',
        'ईमेल/मोबाइल नंबर या पासवर्ड गलत है।',
      );
    }

    if (user.status !== 'active') {
      throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'Account is suspended.', 'अकाउंट निलंबित है।');
    }

    user.lastLoginAt = new Date();
    await user.save();

    return issueUserSessionResponse(user, req, reply);
  });

  // Register New User (Email OR Mobile Number + Password + OTP verification)
  app.post('/api/v1/auth/register', otpVerifyLimiter, async (req: Request, reply: Response) => {
    const body = RegisterBodySchema.parse(req.body ?? {});

    const mode = body.mode === 'phone' ? 'phone' : 'email';
    const password = body.password;
    const otp = body.otp.trim();
    const name = (body.name ?? '').trim();

    if (password.length < 6) {
      throw new ApiError(
        400,
        'WEAK_PASSWORD',
        'Password must be at least 6 characters.',
        'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।',
      );
    }
    if (!/^\d{6}$/.test(otp)) {
      throw new ApiError(400, 'INVALID_OTP', 'Enter a valid 6-digit OTP.', 'वैध 6-अंकों का OTP दर्ज करें।');
    }

    const rawId = mode === 'email' ? String(body.email ?? '') : String(body.phone ?? '');
    const parsed = normalizeLoginIdentifier(rawId);
    if (!parsed || parsed.kind !== mode) {
      throw new ApiError(
        400,
        'INVALID_IDENTIFIER',
        mode === 'email' ? 'Enter a valid email address.' : 'Enter a valid 10-digit mobile number.',
        mode === 'email' ? 'वैध ईमेल पता दर्ज करें।' : 'वैध 10 अंकों का मोबाइल नंबर दर्ज करें।',
      );
    }

    const challenge = await OtpChallengeModel.findOne({ phoneHash: parsed.hash, used: false }).sort({ createdAt: -1 });
    if (!challenge || challenge.expiresAt < new Date()) {
      throw new ApiError(400, 'OTP_EXPIRED', 'OTP expired or not found. Please request a new OTP.', 'OTP समाप्त हो गया है या नहीं मिला। कृपया नया OTP मांगें।');
    }
    if (challenge.attempts >= challenge.maxAttempts) {
      throw new ApiError(429, 'OTP_LOCKED', 'Too many wrong attempts. Request a new OTP.', 'बहुत अधिक गलत प्रयास। नया OTP मांगें।');
    }
    const expectedHash = hashOtp(parsed.canonical, otp);
    if (!timingSafeHexEqual(expectedHash, challenge.otpHash)) {
      challenge.attempts += 1;
      await challenge.save();
      throw new ApiError(400, 'OTP_MISMATCH', 'Incorrect OTP.', 'गलत OTP।');
    }

    challenge.used = true;
    await challenge.save();

    let user = await UserModel.findOne({ $or: [{ phoneHash: parsed.hash }, { emailHash: parsed.hash }] });
    if (user && user.passwordHash) {
      throw new ApiError(
        409,
        'ACCOUNT_EXISTS',
        'An account already exists with this email/mobile. Please sign in with your password.',
        'इस ईमेल/मोबाइल से अकाउंट पहले से मौजूद है। कृपया पासवर्ड से लॉगिन करें।',
      );
    }

    const passwordHash = hashPassword(password);
    if (!user) {
      user = await UserModel.create({
        phoneEncrypted: encryptPii(parsed.canonical),
        phoneHash: parsed.hash,
        phoneMasked: parsed.masked,
        emailHash: mode === 'email' ? parsed.hash : null,
        emailMasked: mode === 'email' ? parsed.masked : '',
        passwordHash,
        name,
        language: body.language ?? 'en',
        lastLoginAt: new Date(),
      });
    } else {
      user.passwordHash = passwordHash;
      if (name && !user.name) user.name = name;
      if (body.language) user.language = body.language;
      user.lastLoginAt = new Date();
      await user.save();
    }

    return issueUserSessionResponse(user, req, reply);
  });

  app.post('/api/v1/auth/otp/request', otpRequestLimiter, async (req: Request) => {
    const body = OtpRequestSchema.parse(req.body);
    const phoneHash = phoneBlindIndex(body.phone);
    const otp = generateOtp();
    const otpHash = hashOtp(body.phone, otp);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await OtpChallengeModel.create({
      phoneHash,
      otpHash,
      expiresAt,
      ip: req.ip,
    });

    if (env.OTP_DEV_CONSOLE) {
      console.log('\n==========================================');
      console.log(`  DEV OTP for ${maskPhone(body.phone)} :  ${otp}`);
      console.log('  (Expires in 5 minutes)');
      console.log('==========================================\n');
    }
    // Identical response for new/existing users (prevents account enumeration)
    return {
      ok: true,
      expiresInSeconds: 300,
      devHint: env.OTP_DEV_CONSOLE ? 'OTP printed in API server console (dev mode).' : undefined,
      messageEn: 'If the number is valid, a 6-digit OTP has been sent.',
      messageHi: 'यदि नंबर सही है, तो 6-अंकों का OTP भेज दिया गया है।',
    };
  });

  app.post('/api/v1/auth/otp/verify', otpVerifyLimiter, async (req: Request, reply: Response) => {
    const body = OtpVerifySchema.parse(req.body);
    const phoneHash = phoneBlindIndex(body.phone);
    const challenge = await OtpChallengeModel.findOne({
      phoneHash,
      used: false,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    if (!challenge) {
      throw new ApiError(400, 'OTP_INVALID', 'OTP expired or not found', 'OTP समाप्त हो गया या नहीं मिला');
    }
    if (challenge.attempts >= challenge.maxAttempts) {
      throw new ApiError(429, 'OTP_MAX_ATTEMPTS', 'Too many attempts. Request a new OTP.', 'बहुत अधिक प्रयास। नया OTP मँगाएँ।');
    }

    const incomingHash = hashOtp(body.phone, body.otp);
    if (!timingSafeHexEqual(challenge.otpHash, incomingHash)) {
      challenge.attempts += 1;
      await challenge.save();
      throw new ApiError(400, 'OTP_MISMATCH', 'Incorrect OTP', 'गलत OTP');
    }

    challenge.used = true;
    await challenge.save();

    let user = await UserModel.findOne({ phoneHash });
    if (!user) {
      user = await UserModel.create({
        phoneEncrypted: encryptPii(body.phone),
        phoneHash,
        phoneMasked: maskPhone(body.phone),
        name: body.name ?? '',
        language: body.language ?? 'hi',
        lastLoginAt: new Date(),
      });
    } else {
      user.lastLoginAt = new Date();
      if (body.name && !user.name) user.name = body.name;
      if (body.language) user.language = body.language;
      await user.save();
    }

    const familyId = randomToken(16);
    const refreshToken = await signRefreshToken({ userId: String(user._id), familyId });
    const session = await SessionModel.create({
      userId: user._id,
      familyId,
      refreshTokenHash: sha256(refreshToken),
      userAgent: req.headers['user-agent'] ?? '',
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });

    const accessToken = await signAccessToken({ userId: String(user._id), sessionId: String(session._id) });
    setAuthCookies(reply, accessToken, refreshToken);

    const memberships = await MembershipModel.find({ userId: user._id, status: 'active' }).populate('farmId', 'name village district state tz').lean<any[]>();

    return {
      accessToken,
      user: {
        id: String(user._id),
        name: user.name,
        phoneMasked: user.phoneMasked,
        language: user.language,
        isPlatformAdmin: Boolean(user.isPlatformAdmin),
      },
      farms: memberships
        .filter((m) => m.farmId)
        .map((m) => {
          const f = m.farmId as unknown as { _id: string; name: string; village?: string; district?: string; state?: string; tz: string };
          return {
            id: String(f._id),
            name: f.name,
            village: f.village,
            district: f.district,
            state: f.state,
            tz: f.tz,
            role: m.role,
            permission: m.permission,
          };
        }),
    };
  });

  // ── EMAIL OTP ROUTES (100% Free real inbox OTP via SMTP) ───────────────────
  app.post('/api/v1/auth/email/otp/request', otpRequestLimiter, async (req: Request) => {
    const body = EmailOtpRequestSchema.parse(req.body ?? {});
    const email = body.email.trim().toLowerCase();
    const identifier = `email:${email}`;
    const emailHash = phoneBlindIndex(identifier);
    const otp = generateOtp();
    const otpHash = hashOtp(identifier, otp);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await OtpChallengeModel.create({
      phoneHash: emailHash,
      otpHash,
      expiresAt,
      ip: req.ip,
    });

    const sent = await sendOtpEmail(email, otp, body.language ?? 'en');
    return {
      ok: true,
      sentByEmail: sent,
      expiresInSeconds: 300,
      messageEn: sent
        ? 'A 6-digit OTP has been sent to your email inbox.'
        : 'SMTP not configured yet — OTP printed in FlockLine API terminal window.',
      messageHi: sent
        ? 'आपके ईमेल इनबॉक्स में 6-अंकों का OTP भेज दिया गया है।'
        : 'SMTP सेट नहीं है — OTP FlockLine API टर्मिनल विंडो में प्रिंट किया गया है।',
    };
  });

  app.post('/api/v1/auth/email/otp/verify', otpVerifyLimiter, async (req: Request, reply: Response) => {
    const body = (req.body ?? {}) as { email?: string; otp?: string; name?: string; language?: 'hi' | 'en' };
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const otp = typeof body.otp === 'string' ? body.otp.trim() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{6}$/.test(otp)) {
      throw new ApiError(400, 'INVALID_INPUT', 'Enter valid email and 6-digit OTP', 'वैध ईमेल और 6-अंकों का OTP दर्ज करें');
    }

    const identifier = `email:${email}`;
    const emailHash = phoneBlindIndex(identifier);
    const challenge = await OtpChallengeModel.findOne({
      phoneHash: emailHash,
      used: false,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    if (!challenge) {
      throw new ApiError(400, 'OTP_INVALID', 'OTP expired or not found', 'OTP समाप्त हो गया या नहीं मिला');
    }
    if (challenge.attempts >= challenge.maxAttempts) {
      throw new ApiError(429, 'OTP_MAX_ATTEMPTS', 'Too many attempts. Request a new OTP.', 'बहुत अधिक प्रयास। नया OTP मँगाएँ।');
    }
    if (!timingSafeHexEqual(challenge.otpHash, hashOtp(identifier, otp))) {
      challenge.attempts += 1;
      await challenge.save();
      throw new ApiError(400, 'OTP_MISMATCH', 'Incorrect OTP', 'गलत OTP');
    }

    challenge.used = true;
    await challenge.save();

    let user = await UserModel.findOne({ phoneHash: emailHash });
    if (!user) {
      user = await UserModel.create({
        phoneEncrypted: encryptPii(email),
        phoneHash: emailHash,
        phoneMasked: maskEmail(email),
        name: typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '',
        language: body.language ?? 'hi',
        lastLoginAt: new Date(),
      });
    } else {
      user.lastLoginAt = new Date();
      if (typeof body.name === 'string' && body.name.trim() && !user.name) {
        user.name = body.name.trim().slice(0, 80);
      }
      if (body.language === 'hi' || body.language === 'en') {
        user.language = body.language;
      }
      await user.save();
    }

    const familyId = randomToken(16);
    const refreshToken = await signRefreshToken({ userId: String(user._id), familyId });
    const session = await SessionModel.create({
      userId: user._id,
      familyId,
      refreshTokenHash: sha256(refreshToken),
      userAgent: req.headers['user-agent'] ?? '',
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });
    const accessToken = await signAccessToken({ userId: String(user._id), sessionId: String(session._id) });
    setAuthCookies(reply, accessToken, refreshToken);

    const memberships = await MembershipModel.find({ userId: user._id, status: 'active' })
      .populate('farmId', 'name village district state tz')
      .lean<any[]>();

    return {
      accessToken,
      emailConfigured: isEmailOtpConfigured,
      user: {
        id: String(user._id),
        name: user.name,
        phoneMasked: user.phoneMasked,
        language: user.language,
        isPlatformAdmin: Boolean(user.isPlatformAdmin),
      },
      farms: memberships
        .filter((m) => m.farmId)
        .map((m) => {
          const f = m.farmId as any;
          return {
            id: String(f._id),
            name: f.name,
            village: f.village,
            district: f.district,
            state: f.state,
            tz: f.tz,
            role: m.role,
            permission: m.permission,
          };
        }),
    };
  });

  app.post('/api/v1/auth/firebase', otpVerifyLimiter, async (req: Request, reply: Response) => {
    if (!env.FIREBASE_PROJECT_ID) {
      throw new ApiError(
        501,
        'FIREBASE_NOT_CONFIGURED',
        'Firebase Phone Auth is not configured on the API server (missing FIREBASE_PROJECT_ID).',
        'सर्वर पर Firebase Phone Auth सेट नहीं है।',
      );
    }
    const body = (req.body ?? {}) as { idToken?: string; name?: string; language?: 'hi' | 'en' };
    if (!body.idToken || typeof body.idToken !== 'string') {
      throw new ApiError(400, 'MISSING_ID_TOKEN', 'Missing Firebase ID token', 'Firebase ID टोकन आवश्यक है');
    }

    const jwks = createRemoteJWKSet(
      new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
    );
    let phoneNumber = '';
    try {
      const { payload } = await jwtVerify(body.idToken, jwks, {
        issuer: `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`,
        audience: env.FIREBASE_PROJECT_ID,
        algorithms: ['RS256'],
      });
      if (typeof payload.phone_number !== 'string' || !payload.phone_number.startsWith('+')) {
        throw new Error('No verified phone_number claim');
      }
      phoneNumber = payload.phone_number;
    } catch {
      throw new ApiError(401, 'INVALID_FIREBASE_TOKEN', 'Firebase token invalid or expired', 'Firebase टोकन अमान्य या समाप्त है');
    }

    const phoneHash = phoneBlindIndex(phoneNumber);
    let user = await UserModel.findOne({ phoneHash });
    if (!user) {
      user = await UserModel.create({
        phoneEncrypted: encryptPii(phoneNumber),
        phoneHash,
        phoneMasked: maskPhone(phoneNumber),
        name: typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '',
        language: body.language ?? 'hi',
        lastLoginAt: new Date(),
      });
    } else {
      user.lastLoginAt = new Date();
      if (typeof body.name === 'string' && body.name.trim() && !user.name) {
        user.name = body.name.trim().slice(0, 80);
      }
      if (body.language === 'hi' || body.language === 'en') {
        user.language = body.language;
      }
      await user.save();
    }

    const familyId = randomToken(16);
    const refreshToken = await signRefreshToken({ userId: String(user._id), familyId });
    const session = await SessionModel.create({
      userId: user._id,
      familyId,
      refreshTokenHash: sha256(refreshToken),
      userAgent: req.headers['user-agent'] ?? '',
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });

    const accessToken = await signAccessToken({ userId: String(user._id), sessionId: String(session._id) });
    setAuthCookies(reply, accessToken, refreshToken);

    const memberships = await MembershipModel.find({ userId: user._id, status: 'active' })
      .populate('farmId', 'name village district state tz')
      .lean<any[]>();

    return {
      accessToken,
      user: {
        id: String(user._id),
        name: user.name,
        phoneMasked: user.phoneMasked,
        language: user.language,
        isPlatformAdmin: Boolean(user.isPlatformAdmin),
      },
      farms: memberships
        .filter((m) => m.farmId)
        .map((m) => {
          const f = m.farmId as any;
          return {
            id: String(f._id),
            name: f.name,
            village: f.village,
            district: f.district,
            state: f.state,
            tz: f.tz,
            role: m.role,
            permission: m.permission,
          };
        }),
    };
  });

  app.post('/api/v1/auth/refresh', refreshLimiter, async (req: Request, reply: Response) => {
    const token = req.cookies?.fl_refresh;
    if (!token) throw new ApiError(401, 'NO_REFRESH', 'Refresh cookie missing', 'रिफ्रेश टोकन नहीं मिला');

    const { userId, familyId } = await verifyRefreshToken(token);
    const hash = sha256(token);
    const session = await SessionModel.findOne({ refreshTokenHash: hash });

    // Reuse detection: if token was already rotated/revoked, revoke entire family
    if (!session || session.revoked) {
      await SessionModel.updateMany({ familyId }, { revoked: true, revokedReason: 'token_reuse_detected' });
      throw new ApiError(401, 'TOKEN_REUSE', 'Security alert: session family revoked', 'सुरक्षा चेतावनी: सत्र रद्द कर दिया गया');
    }

    session.revoked = true;
    session.revokedReason = 'rotated';
    await session.save();

    const newRefresh = await signRefreshToken({ userId, familyId });
    const newSession = await SessionModel.create({
      userId,
      familyId,
      refreshTokenHash: sha256(newRefresh),
      userAgent: req.headers['user-agent'] ?? '',
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });
    const accessToken = await signAccessToken({ userId, sessionId: String(newSession._id) });
    setAuthCookies(reply, accessToken, newRefresh);
    return { accessToken };
  });

  app.post('/api/v1/auth/logout', async (req, reply) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : req.cookies?.fl_access;
    if (token) {
      try {
        const ctx = await verifyAccessToken(token);
        await SessionModel.findByIdAndUpdate(ctx.sessionId, { revoked: true, revokedReason: 'logout' });
      } catch {
        // ignore invalid token on logout
      }
    }
    const secure = env.NODE_ENV === 'production';
    reply.clearCookie('fl_access', { httpOnly: true, secure, sameSite: secure ? 'none' : 'lax', path: '/' });
    reply.clearCookie('fl_refresh', { httpOnly: true, secure, sameSite: secure ? 'none' : 'lax', path: '/api/v1/auth' });
    return { ok: true };
  });

  app.get('/api/v1/me', async (req) => {
    const ctx = await requireAuth(req);
    const user = await UserModel.findById(ctx.userId).lean<any>();
    if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'User not found', 'उपयोगकर्ता नहीं मिला');
    const memberships = await MembershipModel.find({ userId: user._id, status: 'active' }).populate('farmId', 'name village district state tz').lean<any[]>();
    return {
      user: {
        id: String(user._id),
        name: user.name,
        phoneMasked: user.phoneMasked,
        language: user.language,
        isPlatformAdmin: Boolean(user.isPlatformAdmin),
      },
      farms: memberships
        .filter((m) => m.farmId)
        .map((m) => {
          const f = m.farmId as unknown as { _id: string; name: string; village?: string; district?: string; state?: string; tz: string };
          return {
            id: String(f._id),
            name: f.name,
            village: f.village,
            district: f.district,
            state: f.state,
            tz: f.tz,
            role: m.role,
            permission: m.permission,
          };
        }),
    };
  });

  app.patch('/api/v1/me', async (req) => {
    const ctx = await requireAuth(req);
    const body = PatchMeSchema.parse(req.body ?? {});
    const update: Record<string, string> = {};
    if (body.name) update.name = body.name;
    if (body.language) update.language = body.language;
    const user = await UserModel.findByIdAndUpdate(ctx.userId, update, { new: true }).lean<any>();
    return { user: { id: String(user!._id), name: user!.name, phoneMasked: user!.phoneMasked, language: user!.language } };
  });

  // ── FARMS ──────────────────────────────────────────────────────────────────
  app.get('/api/v1/farms', async (req) => {
    const ctx = await requireAuth(req);
    const memberships = await MembershipModel.find({ userId: ctx.userId, status: 'active' }).populate('farmId').lean<any[]>();
    return {
      farms: memberships
        .filter((m) => m.farmId)
        .map((m) => {
          const f = m.farmId as any;
          return {
            id: String(f._id),
            name: f.name,
            village: f.village,
            district: f.district,
            state: f.state,
            tz: f.tz,
            role: m.role,
            permission: m.permission,
          };
        }),
    };
  });

  app.post('/api/v1/farms', async (req, reply) => {
    const ctx = await requireAuth(req);
    const body = CreateFarmSchema.parse(req.body);
    const farm = await FarmModel.create(body);
    await MembershipModel.create({
      userId: ctx.userId,
      farmId: farm._id,
      role: 'owner',
      permission: 'operator',
      status: 'active',
    });
    await appendAuditLog({
      farmId: String(farm._id),
      actorUserId: ctx.userId,
      action: 'farm.create',
      entityType: 'farm',
      entityId: String(farm._id),
      summary: `Created farm ${farm.name}`,
    });
    return reply.status(201).send({
      farm: {
        id: String(farm._id),
        name: farm.name,
        village: farm.village,
        district: farm.district,
        state: farm.state,
        tz: farm.tz,
        role: 'owner',
      },
    });
  });

  // ── SHEDS ──────────────────────────────────────────────────────────────────
  app.get('/api/v1/farms/:farmId/sheds', async (req) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    await requireFarmRole(ctx.userId, farmId, READ_ROLES);

    const [sheds, devices, activeBatches, thresholds] = await Promise.all([
      ShedModel.find({ farmId, archivedAt: null }).sort({ createdAt: 1 }).lean<any[]>(),
      DeviceModel.find({ farmId, status: { $ne: 'revoked' } }).lean<any[]>(),
      BatchModel.find({ farmId, status: { $ne: 'closed' } }).lean<any[]>(),
      ThresholdModel.find({ farmId }).lean<any[]>(),
    ]);

    const items = sheds.map((s) => {
      const sid = String(s._id);
      const shedDevices = devices.filter((d) => String(d.shedId) === sid);
      const onlineDevice = shedDevices.find((d) => d.status === 'online') ?? shedDevices[0] ?? null;
      const batch = activeBatches.find((b) => String(b.shedId) === sid) ?? null;
      const threshold = thresholds.find((t) => String(t.shedId) === sid) ?? null;
      return {
        id: sid,
        name: s.name,
        capacityBirds: s.capacityBirds,
        ventilationType: s.ventilationType,
        birdType: s.birdType,
        lengthFt: s.lengthFt,
        widthFt: s.widthFt,
        deviceCount: shedDevices.length,
        live: onlineDevice
          ? {
              deviceId: onlineDevice.deviceId,
              status: onlineDevice.status,
              lastSeenAt: onlineDevice.lastSeenAt,
              reading: onlineDevice.lastReading,
            }
          : null,
        activeBatch: batch
          ? {
              id: String(batch._id),
              name: batch.name,
              breed: batch.breed,
              placedCount: batch.placedCount,
              dayAge: computeBatchDayAge(batch.placementDate),
              status: batch.status,
            }
          : null,
        threshold: threshold
          ? {
              tempMaxC: threshold.tempMaxC,
              tempMinC: threshold.tempMinC,
              humidityMaxPct: threshold.humidityMaxPct,
              ammoniaMaxPpm: threshold.ammoniaMaxPpm,
            }
          : { tempMaxC: 32, tempMinC: 18, humidityMaxPct: 75, ammoniaMaxPpm: 25 },
      };
    });

    return { sheds: items };
  });

  app.post('/api/v1/farms/:farmId/sheds', async (req, reply) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    await requireFarmRole(ctx.userId, farmId, MANAGE_ROLES);
    const body = CreateShedSchema.parse(req.body);
    const shed = await ShedModel.create({ ...body, farmId });
    await ThresholdModel.create({ farmId, shedId: shed._id });
    await appendAuditLog({
      farmId,
      actorUserId: ctx.userId,
      action: 'shed.create',
      entityType: 'shed',
      entityId: String(shed._id),
      summary: `Created shed ${shed.name} (${shed.capacityBirds} birds)`,
    });
    return reply.status(201).send({ shed: { id: String(shed._id), ...body } });
  });

  // ── PROFILES ───────────────────────────────────────────────────────────────
  app.get('/api/v1/farms/:farmId/profiles', async (req) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    await requireFarmRole(ctx.userId, farmId, READ_ROLES);
    const profiles = await ProfileModel.find({ farmId }).sort({ createdAt: -1 }).lean<any[]>();
    return { profiles: profiles.map((p) => ({ ...p, id: String(p._id) })) };
  });

  app.post('/api/v1/farms/:farmId/profiles', async (req, reply) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    await requireFarmRole(ctx.userId, farmId, MANAGE_ROLES);
    const body = CreateProfileSchema.parse(req.body);
    const profile = await ProfileModel.create({ ...body, farmId });
    await appendAuditLog({
      farmId,
      actorUserId: ctx.userId,
      action: 'profile.create',
      entityType: 'profile',
      entityId: String(profile._id),
      summary: `Created profile ${profile.name} (verified: ${profile.verified})`,
    });
    return reply.status(201).send({ profile: { ...profile.toObject(), id: String(profile._id) } });
  });

  // ── BATCHES & SALE LOTS ────────────────────────────────────────────────────
  app.get('/api/v1/farms/:farmId/batches', async (req) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    await requireFarmRole(ctx.userId, farmId, READ_ROLES);
    const batches = await BatchModel.find({ farmId }).populate('shedId', 'name').sort({ createdAt: -1 }).lean<any[]>();
    const results = await Promise.all(
      batches.map(async (b) => {
        const kpi = await computeBatchKpis(farmId, String(b._id));
        return {
          id: String(b._id),
          shedId: String((b.shedId as any)?._id ?? b.shedId),
          shedName: (b.shedId as any)?.name ?? '',
          name: b.name,
          birdType: b.birdType,
          breed: b.breed,
          placedCount: b.placedCount,
          placementDate: b.placementDate,
          targetHarvestDay: b.targetHarvestDay,
          status: b.status,
          dayAge: computeBatchDayAge(b.placementDate),
          kpi,
        };
      }),
    );
    return { batches: results };
  });

  app.post('/api/v1/farms/:farmId/batches', async (req, reply) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    await requireFarmRole(ctx.userId, farmId, MANAGE_ROLES);
    const body = CreateBatchSchema.parse(req.body);
    const shed = await ShedModel.findOne({ _id: body.shedId, farmId }).lean<any>();
    if (!shed) throw new ApiError(404, 'SHED_NOT_FOUND', 'Shed not found in this farm', 'इस फार्म में शेड नहीं मिला');
    const batch = await BatchModel.create({
      ...body,
      farmId,
      status: body.birdType === 'layer' ? 'rearing' : 'brooding',
    });
    await appendAuditLog({
      farmId,
      actorUserId: ctx.userId,
      action: 'batch.create',
      entityType: 'batch',
      entityId: String(batch._id),
      summary: `Placed batch ${batch.name} (${batch.placedCount} ${batch.breed})`,
    });
    return reply.status(201).send({ batch: { id: String(batch._id), ...body, status: batch.status } });
  });

  app.get('/api/v1/farms/:farmId/batches/:batchId/kpis', async (req) => {
    const ctx = await requireAuth(req);
    const { farmId, batchId } = req.params as { farmId: string; batchId: string };
    await requireFarmRole(ctx.userId, farmId, READ_ROLES);
    const kpis = await computeBatchKpis(farmId, batchId);
    if (!kpis) throw new ApiError(404, 'BATCH_NOT_FOUND', 'Batch not found', 'बैच नहीं मिला');
    return { kpis };
  });

  app.post('/api/v1/farms/:farmId/batches/:batchId/sale-lots', async (req, reply) => {
    const ctx = await requireAuth(req);
    const { farmId, batchId } = req.params as { farmId: string; batchId: string };
    assertValidObjectId(farmId, 'farmId');
    assertValidObjectId(batchId, 'batchId');
    await requireFarmRole(ctx.userId, farmId, MANAGE_ROLES);
    const body = CreateSaleLotSchema.parse(req.body);
    const batchExists = await BatchModel.exists({ _id: batchId, farmId });
    if (!batchExists) {
      throw new ApiError(404, 'BATCH_NOT_FOUND', 'Batch not found in this farm', 'इस फार्म में यह बैच नहीं मिला');
    }
    const saleLot = await SaleLotModel.create({ ...body, farmId, batchId, createdByUserId: ctx.userId });
    await appendAuditLog({
      farmId,
      actorUserId: ctx.userId,
      action: 'batch.sale_lot',
      entityType: 'sale_lot',
      entityId: String(saleLot._id),
      summary: `Recorded sale lot of ${body.birdsCount} birds (${Math.round(body.totalLiveWeightGrams / 1000)} kg)`,
    });
    return reply.status(201).send({ saleLot: { ...saleLot.toObject(), id: String(saleLot._id) } });
  });

  app.post('/api/v1/farms/:farmId/batches/:batchId/close', async (req) => {
    const ctx = await requireAuth(req);
    const { farmId, batchId } = req.params as { farmId: string; batchId: string };
    await requireFarmRole(ctx.userId, farmId, MANAGE_ROLES);
    const batch = await BatchModel.findOneAndUpdate(
      { _id: batchId, farmId },
      { status: 'closed', closedAt: new Date(), $inc: { version: 1 } },
      { new: true },
    ).lean<any>();
    if (!batch) throw new ApiError(404, 'BATCH_NOT_FOUND', 'Batch not found', 'बैच नहीं मिला');
    await appendAuditLog({
      farmId,
      actorUserId: ctx.userId,
      action: 'batch.close',
      entityType: 'batch',
      entityId: batchId,
      summary: `Closed batch ${batch.name}`,
    });
    return { ok: true, status: 'closed' };
  });

  // ── OFFLINE-SAFE LOGS & WEIGHT SAMPLES ─────────────────────────────────────
  app.get('/api/v1/farms/:farmId/logs', async (req) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    assertValidObjectId(farmId, 'farmId');
    const { batchId } = req.query as { batchId?: string };
    await requireFarmRole(ctx.userId, farmId, READ_ROLES);
    const filter: Record<string, unknown> = { farmId };
    if (typeof batchId === 'string' && batchId.length > 0) {
      filter.batchId = assertValidObjectId(batchId, 'batchId');
    }
    const logs = await LogEntryModel.find(filter).sort({ localDate: -1, createdAt: -1 }).limit(150).lean<any[]>();
    return { logs: logs.map((l) => ({ ...l, id: String(l._id) })) };
  });

  app.post('/api/v1/farms/:farmId/logs', async (req, reply) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    assertValidObjectId(farmId, 'farmId');
    await requireFarmRole(ctx.userId, farmId, WRITE_LOG_ROLES);
    const body = CreateLogEntrySchema.parse(req.body);
    const existing = await LogEntryModel.findOne({ farmId, entryId: body.entryId }).lean<any>();
    if (existing) {
      return reply.status(200).send({ duplicate: true, log: { ...existing, id: String(existing._id) } });
    }
    const log = await LogEntryModel.create({ ...body, farmId, createdByUserId: ctx.userId });
    await appendAuditLog({
      farmId,
      actorUserId: ctx.userId,
      action: `log.${body.type}`,
      entityType: 'log_entry',
      entityId: String(log._id),
      summary: `Logged ${body.type}: ${body.valueInt} ${body.unit} (${body.localDate})`,
    });
    const kpi = await computeBatchKpis(farmId, body.batchId);
    io.to(`farm:${farmId}`).emit('batch:kpi', { batchId: body.batchId, kpi });
    return reply.status(201).send({ duplicate: false, log: { ...log.toObject(), id: String(log._id) }, kpi });
  });

  app.post('/api/v1/farms/:farmId/sync/logs', async (req) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    await requireFarmRole(ctx.userId, farmId, WRITE_LOG_ROLES);
    const body = SyncLogsBatchSchema.parse(req.body);
    const results: Array<{ entryId: string; status: 'applied' | 'duplicate' | 'rejected'; reason?: string }> = [];
    for (const entry of body.entries) {
      const existing = await LogEntryModel.findOne({ entryId: entry.entryId }).lean<any>();
      if (existing) {
        results.push({ entryId: entry.entryId, status: 'duplicate' });
        continue;
      }
      try {
        await LogEntryModel.create({ ...entry, farmId, createdByUserId: ctx.userId });
        results.push({ entryId: entry.entryId, status: 'applied' });
      } catch (e) {
        results.push({ entryId: entry.entryId, status: 'rejected', reason: (e as Error).message });
      }
    }
    return { results };
  });

  app.get('/api/v1/farms/:farmId/weight-samples', async (req) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    const { batchId } = req.query as { batchId?: string };
    await requireFarmRole(ctx.userId, farmId, READ_ROLES);
    const filter: Record<string, unknown> = { farmId };
    if (batchId) filter.batchId = batchId;
    const samples = await WeightSampleModel.find(filter).sort({ dayAge: 1, createdAt: -1 }).lean<any[]>();
    return { samples: samples.map((s) => ({ ...s, id: String(s._id) })) };
  });

  app.post('/api/v1/farms/:farmId/weight-samples', async (req, reply) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    await requireFarmRole(ctx.userId, farmId, WRITE_LOG_ROLES);
    const body = CreateWeightSampleSchema.parse(req.body);

    let avgWeightGrams = 0;
    let uniformityPct: number | undefined;
    let cvPct: number | undefined;
    let totalWeightGrams = body.totalWeightGrams;

    if (body.individualWeightsGrams && body.individualWeightsGrams.length > 0) {
      const u = computeUniformity(body.individualWeightsGrams);
      if (u) {
        avgWeightGrams = u.meanGrams;
        uniformityPct = u.uniformityPct;
        cvPct = u.cvPct;
        totalWeightGrams = body.individualWeightsGrams.reduce((a, b) => a + b, 0);
      }
    } else if (body.totalWeightGrams && body.sampleCount > 0) {
      avgWeightGrams = Math.round(body.totalWeightGrams / body.sampleCount);
      if (body.withinTenPctCount !== undefined) {
        uniformityPct = Math.round((body.withinTenPctCount / body.sampleCount) * 10000) / 100;
      }
    } else {
      throw new ApiError(400, 'MISSING_WEIGHT_INPUT', 'Provide totalWeightGrams or individualWeightsGrams', 'कुल वज़न या व्यक्तिगत वज़न दर्ज करें');
    }

    const sample = await WeightSampleModel.create({
      ...body,
      farmId,
      avgWeightGrams,
      totalWeightGrams,
      uniformityPct,
      cvPct,
      createdByUserId: ctx.userId,
    });
    return reply.status(201).send({ sample: { ...sample.toObject(), id: String(sample._id) } });
  });

  // ── IoT DEVICES, CLAIM CODES, CREDENTIALS, TELEMETRY ───────────────────────
  app.get('/api/v1/farms/:farmId/devices', async (req) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    await requireFarmRole(ctx.userId, farmId, READ_ROLES);
    const devices = await DeviceModel.find({ farmId }).populate('shedId', 'name').sort({ createdAt: -1 }).lean<any[]>();
    return {
      mqttConfigured: env.MQTT_ENABLED,
      mqttUrl: env.MQTT_URL,
      devices: devices.map((d) => ({
        id: String(d._id),
        deviceId: d.deviceId,
        shedId: String((d.shedId as any)?._id ?? d.shedId),
        shedName: (d.shedId as any)?.name ?? '',
        name: d.name,
        deviceType: d.deviceType,
        hardwareSerial: d.hardwareSerial,
        firmwareVersion: d.firmwareVersion,
        sensorNodes: d.sensorNodes,
        mqttTopic: d.mqttTopic,
        status: d.status,
        lastSeenAt: d.lastSeenAt,
        lastReading: d.lastReading,
      })),
    };
  });

  app.post('/api/v1/farms/:farmId/devices/claim-code', async (req, reply) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    await requireFarmRole(ctx.userId, farmId, DEVICE_MANAGE_ROLES);
    const body = CreateClaimCodeSchema.parse(req.body);
    const shed = await ShedModel.findOne({ _id: body.shedId, farmId }).lean<any>();
    if (!shed) throw new ApiError(404, 'SHED_NOT_FOUND', 'Shed not found', 'शेड नहीं मिला');

    const deviceId = `dev_${randomToken(6)}`;
    const deviceSecret = randomToken(24);
    const claimCode = generateClaimCode();
    const mqttTopic = `farm/${farmId}/shed/${body.shedId}/device/${deviceId}/telemetry`;

    const device = await DeviceModel.create({
      farmId,
      shedId: body.shedId,
      deviceId,
      name: body.deviceName,
      deviceType: body.deviceType,
      sensorNodes: body.sensorNodes,
      secretHash: sha256(deviceSecret),
      mqttTopic,
      status: 'pending_claim',
    });

    await ClaimCodeModel.create({
      codeHash: sha256(claimCode),
      farmId,
      shedId: body.shedId,
      deviceDocId: device._id,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    await appendAuditLog({
      farmId,
      actorUserId: ctx.userId,
      action: 'device.provision_created',
      entityType: 'device',
      entityId: deviceId,
      summary: `Created claim code for ${body.deviceName} (${body.deviceType})`,
    });

    return reply.status(201).send({
      deviceId,
      deviceSecret, // Shown ONCE for provisioning into hardware / gateway
      claimCode,
      mqttTopic,
      httpIngestEndpoint: '/api/v1/iot/telemetry',
      expiresInHours: 24,
    });
  });

  // Device self-claim using one-time claim code
  app.post('/api/v1/iot/claim', iotClaimLimiter, async (req: Request) => {
    const body = DeviceClaimSchema.parse(req.body);
    const claim = await ClaimCodeModel.findOne({
      codeHash: sha256(body.claimCode),
      used: false,
      expiresAt: { $gt: new Date() },
    });
    if (!claim) throw new ApiError(400, 'INVALID_CLAIM_CODE', 'Claim code invalid or expired', 'क्लेम कोड अमान्य या समाप्त');

    claim.used = true;
    await claim.save();

    const newSecret = randomToken(24);
    const device = await DeviceModel.findByIdAndUpdate(
      claim.deviceDocId,
      {
        hardwareSerial: body.hardwareSerial,
        firmwareVersion: body.firmwareVersion ?? '1.0.0',
        secretHash: sha256(newSecret),
        status: 'online',
        lastSeenAt: new Date(),
      },
      { new: true },
    ).lean<any>();

    return {
      deviceId: device!.deviceId,
      deviceSecret: newSecret,
      mqttTopic: device!.mqttTopic,
      farmId: String(device!.farmId),
      shedId: String(device!.shedId),
    };
  });

  // HTTP IoT telemetry ingestion endpoint (authenticated via x-device-secret header)
  app.post('/api/v1/iot/telemetry', iotTelemetryLimiter, async (req: Request, reply: Response) => {
    const body = TelemetryPayloadSchema.parse(req.body);
    const deviceSecret = req.headers['x-device-secret'];
    if (typeof deviceSecret !== 'string' || !deviceSecret) {
      throw new ApiError(401, 'MISSING_DEVICE_SECRET', 'Missing x-device-secret header', 'डिवाइस सीक्रेट हेडर आवश्यक है');
    }
    const device = await DeviceModel.findOne({ deviceId: body.deviceId }).lean<any>();
    if (!device || device.status === 'revoked') {
      throw new ApiError(401, 'UNKNOWN_DEVICE', 'Device not registered or revoked', 'डिवाइस पंजीकृत नहीं या रद्द है');
    }
    if (!timingSafeHexEqual(device.secretHash, sha256(deviceSecret))) {
      throw new ApiError(401, 'INVALID_DEVICE_SECRET', 'Invalid device secret', 'अमान्य डिवाइस सीक्रेट');
    }

    const result = await ingestTelemetry(body, 'http', io);
    return reply.status(result.accepted ? 202 : 200).send(result);
  });

  app.post('/api/v1/farms/:farmId/devices/:deviceId/revoke', async (req) => {
    const ctx = await requireAuth(req);
    const { farmId, deviceId } = req.params as { farmId: string; deviceId: string };
    await requireFarmRole(ctx.userId, farmId, DEVICE_MANAGE_ROLES);
    const device = await DeviceModel.findOneAndUpdate(
      { farmId, deviceId },
      { status: 'revoked' },
      { new: true },
    ).lean<any>();
    if (!device) throw new ApiError(404, 'DEVICE_NOT_FOUND', 'Device not found', 'डिवाइस नहीं मिला');
    await appendAuditLog({
      farmId,
      actorUserId: ctx.userId,
      action: 'device.revoked',
      entityType: 'device',
      entityId: deviceId,
      summary: `Revoked device credentials for ${device.name}`,
    });
    return { ok: true, status: 'revoked' };
  });

  app.get('/api/v1/farms/:farmId/sheds/:shedId/readings', async (req) => {
    const ctx = await requireAuth(req);
    const { farmId, shedId } = req.params as { farmId: string; shedId: string };
    const { hours = '24' } = req.query as { hours?: string };
    await requireFarmRole(ctx.userId, farmId, READ_ROLES);
    const windowHours = Math.min(Math.max(Number(hours) || 24, 1), 168);
    const since = new Date(Date.now() - windowHours * 3600 * 1000);
    const raw = await ReadingModel.find({ farmId, shedId, ts: { $gte: since } }).sort({ ts: 1 }).limit(1000).lean<any[]>();

    const mapped = raw.map((r) => ({
      ts: r.ts.toISOString(),
      x: r.ts.getTime(),
      y: r.tempC ?? 0,
      tempC: r.tempC,
      humidityPct: r.humidityPct,
      ammoniaPpm: r.ammoniaPpm,
      quality: r.quality,
    }));
    const readings = mapped.length > 180 ? lttbDownsample(mapped, 180) : mapped;
    return { readings, totalRaw: raw.length };
  });

  // ── ALERTS, THRESHOLDS & CONTROL OVERRIDES ─────────────────────────────────
  app.get('/api/v1/farms/:farmId/alerts', async (req) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    await requireFarmRole(ctx.userId, farmId, READ_ROLES);
    const alerts = await AlertModel.find({ farmId }).populate('shedId', 'name').sort({ createdAt: -1 }).limit(100).lean<any[]>();
    return {
      alerts: alerts.map((a) => ({
        id: String(a._id),
        shedId: String((a.shedId as any)?._id ?? a.shedId),
        shedName: (a.shedId as any)?.name ?? '',
        severity: a.severity,
        ruleKey: a.ruleKey,
        state: a.state,
        titleEn: a.titleEn,
        titleHi: a.titleHi,
        messageEn: a.messageEn,
        messageHi: a.messageHi,
        currentValue: a.currentValue,
        limitValue: a.limitValue,
        unit: a.unit,
        createdAt: a.createdAt,
        acknowledgedAt: a.acknowledgedAt,
        resolvedAt: a.resolvedAt,
      })),
    };
  });

  app.post('/api/v1/farms/:farmId/alerts/:alertId/ack', async (req) => {
    const ctx = await requireAuth(req);
    const { farmId, alertId } = req.params as { farmId: string; alertId: string };
    await requireFarmRole(ctx.userId, farmId, WRITE_LOG_ROLES);
    const alert = await AlertModel.findOneAndUpdate(
      { _id: alertId, farmId },
      { state: 'acknowledged', acknowledgedByUserId: ctx.userId, acknowledgedAt: new Date() },
      { new: true },
    ).lean<any>();
    if (!alert) throw new ApiError(404, 'ALERT_NOT_FOUND', 'Alert not found', 'अलर्ट नहीं मिला');
    await appendAuditLog({
      farmId,
      actorUserId: ctx.userId,
      action: 'alert.acknowledge',
      entityType: 'alert',
      entityId: alertId,
      summary: `Acknowledged alert: ${alert.titleEn}`,
    });
    io.to(`farm:${farmId}`).emit('alert:update', alert);
    return { ok: true, state: alert.state };
  });

  app.post('/api/v1/farms/:farmId/alerts/:alertId/resolve', async (req) => {
    const ctx = await requireAuth(req);
    const { farmId, alertId } = req.params as { farmId: string; alertId: string };
    await requireFarmRole(ctx.userId, farmId, WRITE_LOG_ROLES);
    const alert = await AlertModel.findOneAndUpdate(
      { _id: alertId, farmId },
      { state: 'resolved', resolvedAt: new Date() },
      { new: true },
    ).lean<any>();
    if (!alert) throw new ApiError(404, 'ALERT_NOT_FOUND', 'Alert not found', 'अलर्ट नहीं मिला');
    await appendAuditLog({
      farmId,
      actorUserId: ctx.userId,
      action: 'alert.resolve',
      entityType: 'alert',
      entityId: alertId,
      summary: `Resolved alert: ${alert.titleEn}`,
    });
    io.to(`farm:${farmId}`).emit('alert:update', alert);
    return { ok: true, state: alert.state };
  });

  app.put('/api/v1/farms/:farmId/sheds/:shedId/thresholds', async (req) => {
    const ctx = await requireAuth(req);
    const { farmId, shedId } = req.params as { farmId: string; shedId: string };
    await requireFarmRole(ctx.userId, farmId, MANAGE_ROLES);
    const body = ThresholdOverrideSchema.parse(req.body);
    const doc = await ThresholdModel.findOneAndUpdate(
      { farmId, shedId },
      { $set: body },
      { new: true, upsert: true },
    ).lean<any>();
    await appendAuditLog({
      farmId,
      actorUserId: ctx.userId,
      action: 'threshold.updated',
      entityType: 'threshold',
      entityId: shedId,
      summary: `Updated alert thresholds for shed ${shedId}`,
    });
    return { threshold: doc };
  });

  app.post('/api/v1/farms/:farmId/cmd/actuator', async (req, reply) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    await requireFarmRole(ctx.userId, farmId, MANAGE_ROLES);
    const body = ActuatorCommandSchema.parse(req.body);

    const onlineGateway = await DeviceModel.findOne({
      farmId,
      shedId: body.shedId,
      status: 'online',
      deviceType: { $in: ['climate_gateway', 'feeder_controller'] },
    }).lean<any>();

    const deliveryStatus = onlineGateway ? 'queued' : 'no_gateway_connected';
    const action = await ControlActionModel.create({
      farmId,
      shedId: body.shedId,
      actuator: body.actuator,
      targetState: body.targetState,
      durationMinutes: body.durationMinutes,
      reason: body.reason,
      deliveryStatus,
      expiresAt: new Date(Date.now() + body.durationMinutes * 60 * 1000),
      requestedByUserId: ctx.userId,
    });

    await appendAuditLog({
      farmId,
      actorUserId: ctx.userId,
      action: 'control.override',
      entityType: 'control_action',
      entityId: String(action._id),
      summary: `${body.actuator} -> ${body.targetState} (${deliveryStatus}): ${body.reason}`,
    });

    return reply.status(202).send({
      action: { ...action.toObject(), id: String(action._id) },
      warning:
        deliveryStatus === 'no_gateway_connected'
          ? 'No IoT gateway connected to this shed. Manual safety control remains independent of software.'
          : undefined,
    });
  });

  // ── REPORTS, EXPORT & AUDIT VERIFIER ───────────────────────────────────────
  app.get('/api/v1/farms/:farmId/audit', async (req) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    await requireFarmRole(ctx.userId, farmId, MANAGE_ROLES);
    const [logs, integrity] = await Promise.all([
      AuditLogModel.find({ farmId }).sort({ seq: -1 }).limit(100).lean<any[]>(),
      verifyFarmAuditChain(farmId),
    ]);
    return { integrity, logs: logs.map((l) => ({ ...l, id: String(l._id) })) };
  });

  app.get('/api/v1/farms/:farmId/reports/export.csv', async (req, reply) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    await requireFarmRole(ctx.userId, farmId, READ_ROLES);
    const logs = await LogEntryModel.find({ farmId }).sort({ localDate: -1 }).limit(500).lean<any[]>();
    const header = 'date,type,value,unit,causeTag,feedType,note\n';
    const rows = logs
      .map((l) =>
        [
          safeCsvCell(l.localDate),
          safeCsvCell(l.type),
          safeCsvCell(l.valueInt),
          safeCsvCell(l.unit),
          safeCsvCell(l.causeTag ?? ''),
          safeCsvCell(l.feedType ?? ''),
          safeCsvCell(l.note ?? ''),
        ].join(','),
      )
      .join('\n');
    await appendAuditLog({
      farmId,
      actorUserId: ctx.userId,
      action: 'report.export_csv',
      entityType: 'farm',
      entityId: farmId,
      summary: `Exported ${logs.length} log entries as CSV`,
    });
    reply.setHeader('Content-Type', 'text/csv; charset=utf-8');
    reply.setHeader('Content-Disposition', 'attachment; filename="flockline-logs.csv"');
    return reply.send(header + rows);
  });

  // ── FARMER SUPPORT TICKETS ─────────────────────────────────────────────────
  app.get('/api/v1/farms/:farmId/support', async (req: Request) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    assertValidObjectId(farmId, 'farmId');
    await requireFarmRole(ctx.userId, farmId, READ_ROLES);
    const tickets = await SupportTicketModel.find({ farmId }).sort({ createdAt: -1 }).limit(50).lean<any[]>();
    return { tickets: tickets.map((t) => ({ ...t, id: String(t._id) })) };
  });

  app.post('/api/v1/farms/:farmId/support', async (req: Request, reply: Response) => {
    const ctx = await requireAuth(req);
    const { farmId } = req.params as { farmId: string };
    assertValidObjectId(farmId, 'farmId');
    await requireFarmRole(ctx.userId, farmId, READ_ROLES);
    const body = CreateSupportTicketSchema.parse(req.body ?? {});
    const ticket = await SupportTicketModel.create({
      farmId,
      userId: ctx.userId,
      subject: body.subject,
      message: body.message,
      category: body.category ?? 'technical',
      priority: body.priority ?? 'medium',
      status: 'open',
    });
    return reply.status(201).send({ ticket: { ...ticket.toObject(), id: String(ticket._id) } });
  });

  // ── PLATFORM ADMIN PANEL APIs (Strictly protected by requirePlatformAdmin) ──
  app.get('/api/v1/admin/overview', adminLimiter, async (req: Request) => {
    await requirePlatformAdmin(req);
    const [
      totalOrganisations,
      suspendedOrganisations,
      totalFarms,
      totalUsers,
      suspendedUsers,
      totalDevices,
      onlineDevices,
      activeAlerts,
      openTickets,
      recentAudits,
    ] = await Promise.all([
      OrganisationModel.countDocuments({}),
      OrganisationModel.countDocuments({ status: 'suspended' }),
      FarmModel.countDocuments({ archivedAt: null }),
      UserModel.countDocuments({}),
      UserModel.countDocuments({ status: 'suspended' }),
      DeviceModel.countDocuments({ status: { $ne: 'revoked' } }),
      DeviceModel.countDocuments({ status: 'online' }),
      AlertModel.countDocuments({ state: { $ne: 'resolved' } }),
      SupportTicketModel.countDocuments({ status: { $ne: 'resolved' } }),
      AuditLogModel.find({})
        .sort({ createdAt: -1 })
        .limit(8)
        .populate('actorUserId', 'name phoneMasked')
        .populate('farmId', 'name')
        .lean<any[]>(),
    ]);

    return {
      stats: {
        totalOrganisations,
        suspendedOrganisations,
        totalFarms,
        totalUsers,
        suspendedUsers,
        totalDevices,
        onlineDevices,
        activeAlerts,
        openTickets,
      },
      recentAudits: recentAudits.map((a) => ({
        id: String(a._id),
        seq: a.seq,
        action: a.action,
        entityType: a.entityType,
        summary: a.summary,
        createdAt: a.createdAt,
        actorName: a.actorUserId?.name || a.actorUserId?.phoneMasked || 'System',
        farmName: a.farmId?.name || 'Platform',
      })),
    };
  });

  // Admin: Organisations
  app.get('/api/v1/admin/organisations', adminLimiter, async (req: Request) => {
    await requirePlatformAdmin(req);
    const [orgs, farmCounts] = await Promise.all([
      OrganisationModel.find({}).sort({ createdAt: -1 }).lean<any[]>(),
      FarmModel.aggregate([
        { $match: { organisationId: { $ne: null } } },
        { $group: { _id: '$organisationId', count: { $sum: 1 } } },
      ]),
    ]);
    const countMap = new Map<string, number>();
    for (const row of farmCounts) countMap.set(String(row._id), row.count);
    return {
      organisations: orgs.map((o) => ({
        id: String(o._id),
        name: o.name,
        code: o.code,
        contactEmail: o.contactEmail ?? '',
        contactPhone: o.contactPhone ?? '',
        city: o.city ?? '',
        state: o.state ?? '',
        status: o.status,
        notes: o.notes ?? '',
        farmCount: countMap.get(String(o._id)) ?? 0,
        createdAt: o.createdAt,
      })),
    };
  });

  app.post('/api/v1/admin/organisations', adminLimiter, async (req: Request, reply: Response) => {
    const { userId } = await requirePlatformAdmin(req);
    const body = CreateOrganisationSchema.parse(req.body ?? {});
    const org = await OrganisationModel.create({
      name: body.name,
      code: body.code.toUpperCase(),
      contactEmail: body.contactEmail ?? '',
      contactPhone: body.contactPhone ?? '',
      city: body.city ?? '',
      state: body.state ?? '',
      notes: body.notes ?? '',
      status: 'active',
      createdByUserId: userId,
    });
    const anyFarm = await FarmModel.findOne({}).select('_id').lean<any>();
    if (anyFarm) {
      await appendAuditLog({
        farmId: String(anyFarm._id),
        actorUserId: userId,
        action: 'admin.org.create',
        entityType: 'organisation',
        entityId: String(org._id),
        summary: `Created organisation ${org.name} (${org.code})`,
      });
    }
    return reply.status(201).send({
      organisation: { ...org.toObject(), id: String(org._id), farmCount: 0 },
    });
  });

  app.patch('/api/v1/admin/organisations/:orgId', adminLimiter, async (req: Request) => {
    const { userId } = await requirePlatformAdmin(req);
    const { orgId } = req.params as { orgId: string };
    assertValidObjectId(orgId, 'orgId');
    const body = UpdateOrganisationSchema.parse(req.body ?? {});
    const org = await OrganisationModel.findByIdAndUpdate(orgId, body, { new: true }).lean<any>();
    if (!org) throw new ApiError(404, 'ORG_NOT_FOUND', 'Organisation not found', 'संगठन नहीं मिला');
    const anyFarm = await FarmModel.findOne({}).select('_id').lean<any>();
    if (anyFarm) {
      await appendAuditLog({
        farmId: String(anyFarm._id),
        actorUserId: userId,
        action: body.status ? `admin.org.${body.status}` : 'admin.org.update',
        entityType: 'organisation',
        entityId: orgId,
        summary: `Updated organisation ${org.name}${body.status ? ` -> ${body.status}` : ''}`,
      });
    }
    return { organisation: { ...org, id: String(org._id) } };
  });

  // Admin: Users & Roles
  app.get('/api/v1/admin/users', adminLimiter, async (req: Request) => {
    await requirePlatformAdmin(req);
    const [users, memberships] = await Promise.all([
      UserModel.find({})
        .select('name phoneMasked emailMasked language status isPlatformAdmin lastLoginAt createdAt')
        .sort({ createdAt: -1 })
        .lean<any[]>(),
      MembershipModel.find({})
        .populate('farmId', 'name')
        .lean<any[]>(),
    ]);
    const memberMap = new Map<string, any[]>();
    for (const m of memberships) {
      const uid = String(m.userId);
      const list = memberMap.get(uid) ?? [];
      list.push({
        id: String(m._id),
        farmId: m.farmId ? String(m.farmId._id) : '',
        farmName: m.farmId?.name ?? 'Unknown Farm',
        role: m.role,
        permission: m.permission,
        status: m.status,
      });
      memberMap.set(uid, list);
    }
    return {
      users: users.map((u) => ({
        id: String(u._id),
        name: u.name || 'Unnamed User',
        phoneMasked: u.phoneMasked,
        emailMasked: u.emailMasked || '',
        language: u.language,
        status: u.status,
        isPlatformAdmin: Boolean(u.isPlatformAdmin),
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
        memberships: memberMap.get(String(u._id)) ?? [],
      })),
    };
  });

  app.patch('/api/v1/admin/users/:userId', adminLimiter, async (req: Request) => {
    const { userId: adminId } = await requirePlatformAdmin(req);
    const { userId } = req.params as { userId: string };
    assertValidObjectId(userId, 'userId');
    const body = UpdateAdminUserSchema.parse(req.body ?? {});

    if (userId === adminId && (body.status === 'suspended' || body.isPlatformAdmin === false)) {
      throw new ApiError(400, 'SELF_LOCKOUT', 'You cannot suspend or demote your own admin account.', 'आप अपने स्वयं के एडमिन अकाउंट को निलंबित या हटा नहीं सकते।');
    }

    const update: Record<string, unknown> = {};
    if (body.name) update.name = body.name;
    if (body.status) update.status = body.status;
    if (typeof body.isPlatformAdmin === 'boolean') update.isPlatformAdmin = body.isPlatformAdmin;

    const target = await UserModel.findByIdAndUpdate(userId, update, { new: true }).lean<any>();
    if (!target) throw new ApiError(404, 'USER_NOT_FOUND', 'User not found', 'उपयोगकर्ता नहीं मिला');

    if (body.status === 'suspended') {
      await SessionModel.updateMany({ userId }, { revoked: true, revokedReason: 'admin_suspended' });
    }

    if (body.membershipId && body.role) {
      assertValidObjectId(body.membershipId, 'membershipId');
      await MembershipModel.findOneAndUpdate({ _id: body.membershipId, userId }, { role: body.role });
    }

    const anyFarm = await FarmModel.findOne({}).select('_id').lean<any>();
    if (anyFarm) {
      await appendAuditLog({
        farmId: String(anyFarm._id),
        actorUserId: adminId,
        action: 'admin.user.update',
        entityType: 'user',
        entityId: userId,
        summary: `Updated user ${target.phoneMasked}: ${Object.keys(update).join(', ') || body.role || 'membership'}`,
      });
    }

    return {
      user: {
        id: String(target._id),
        name: target.name,
        phoneMasked: target.phoneMasked,
        status: target.status,
        isPlatformAdmin: Boolean(target.isPlatformAdmin),
      },
    };
  });

  // Admin: Devices (Global overview & revoke)
  app.get('/api/v1/admin/devices', adminLimiter, async (req: Request) => {
    await requirePlatformAdmin(req);
    const devices = await DeviceModel.find({})
      .populate('farmId', 'name')
      .populate('shedId', 'name')
      .sort({ lastSeenAt: -1, createdAt: -1 })
      .lean<any[]>();
    return {
      devices: devices.map((d) => ({
        id: String(d._id),
        deviceId: d.deviceId,
        name: d.name,
        deviceType: d.deviceType,
        status: d.status,
        farmName: d.farmId?.name ?? '—',
        shedName: d.shedId?.name ?? '—',
        hardwareSerial: d.hardwareSerial ?? '',
        firmwareVersion: d.firmwareVersion ?? '',
        lastSeenAt: d.lastSeenAt,
        createdAt: d.createdAt,
      })),
    };
  });

  app.post('/api/v1/admin/devices/:deviceId/revoke', adminLimiter, async (req: Request) => {
    const { userId } = await requirePlatformAdmin(req);
    const { deviceId } = req.params as { deviceId: string };
    const device = await DeviceModel.findOneAndUpdate({ deviceId }, { status: 'revoked' }, { new: true }).lean<any>();
    if (!device) throw new ApiError(404, 'DEVICE_NOT_FOUND', 'Device not found', 'डिवाइस नहीं मिला');
    await appendAuditLog({
      farmId: String(device.farmId),
      actorUserId: userId,
      action: 'admin.device.revoked',
      entityType: 'device',
      entityId: deviceId,
      summary: `Admin revoked device ${device.name} (${deviceId})`,
    });
    return { ok: true, status: 'revoked' };
  });

  // Admin: Standard Breed & Climate Profiles
  app.get('/api/v1/admin/profiles', adminLimiter, async (req: Request) => {
    await requirePlatformAdmin(req);
    const profiles = await ProfileModel.find({})
      .populate('farmId', 'name')
      .sort({ createdAt: -1 })
      .lean<any[]>();
    return {
      profiles: profiles.map((p) => ({
        id: String(p._id),
        name: p.name,
        breed: p.breed,
        birdType: p.birdType,
        verified: Boolean(p.verified),
        sourceNote: p.sourceNote ?? '',
        farmName: p.farmId?.name ?? 'Global',
        curvePoints: Array.isArray(p.curve) ? p.curve.length : 0,
        createdAt: p.createdAt,
      })),
    };
  });

  app.patch('/api/v1/admin/profiles/:profileId', adminLimiter, async (req: Request) => {
    const { userId } = await requirePlatformAdmin(req);
    const { profileId } = req.params as { profileId: string };
    assertValidObjectId(profileId, 'profileId');
    const body = UpdateAdminProfileSchema.parse(req.body ?? {});
    const profile = await ProfileModel.findByIdAndUpdate(
      profileId,
      { verified: body.verified, ...(body.sourceNote !== undefined ? { sourceNote: body.sourceNote } : {}) },
      { new: true },
    ).lean<any>();
    if (!profile) throw new ApiError(404, 'PROFILE_NOT_FOUND', 'Profile not found', 'प्रोफ़ाइल नहीं मिली');
    await appendAuditLog({
      farmId: String(profile.farmId),
      actorUserId: userId,
      action: body.verified ? 'admin.profile.verify' : 'admin.profile.unverify',
      entityType: 'profile',
      entityId: profileId,
      summary: `Set profile ${profile.name} verified=${body.verified}`,
    });
    return { profile: { ...profile, id: String(profile._id) } };
  });

  // Admin: Platform-wide Audit Log
  app.get('/api/v1/admin/audit', adminLimiter, async (req: Request) => {
    await requirePlatformAdmin(req);
    const actionFilter = typeof req.query.action === 'string' ? req.query.action.trim() : '';
    const filter: Record<string, unknown> = {};
    if (actionFilter) {
      filter.action = { $regex: actionFilter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    }
    const logs = await AuditLogModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(200)
      .populate('actorUserId', 'name phoneMasked')
      .populate('farmId', 'name')
      .lean<any[]>();
    return {
      logs: logs.map((l) => ({
        id: String(l._id),
        seq: l.seq,
        action: l.action,
        entityType: l.entityType,
        entityId: l.entityId ?? '',
        summary: l.summary,
        hash: l.hash,
        actorName: l.actorUserId?.name || l.actorUserId?.phoneMasked || 'System',
        farmName: l.farmId?.name || 'Platform',
        createdAt: l.createdAt,
      })),
    };
  });

  // Admin: Support Tickets
  app.get('/api/v1/admin/support', adminLimiter, async (req: Request) => {
    await requirePlatformAdmin(req);
    const tickets = await SupportTicketModel.find({})
      .sort({ createdAt: -1 })
      .limit(150)
      .populate('userId', 'name phoneMasked')
      .populate('farmId', 'name')
      .lean<any[]>();
    return {
      tickets: tickets.map((t) => ({
        id: String(t._id),
        subject: t.subject,
        message: t.message,
        category: t.category,
        priority: t.priority,
        status: t.status,
        adminReply: t.adminReply ?? '',
        userName: t.userId?.name || t.userId?.phoneMasked || 'Farmer',
        farmName: t.farmId?.name || '—',
        createdAt: t.createdAt,
        resolvedAt: t.resolvedAt,
      })),
    };
  });

  app.patch('/api/v1/admin/support/:ticketId', adminLimiter, async (req: Request) => {
    const { userId } = await requirePlatformAdmin(req);
    const { ticketId } = req.params as { ticketId: string };
    assertValidObjectId(ticketId, 'ticketId');
    const body = UpdateSupportTicketSchema.parse(req.body ?? {});
    const update: Record<string, unknown> = { ...body };
    if (body.status === 'resolved') update.resolvedAt = new Date();
    const ticket = await SupportTicketModel.findByIdAndUpdate(ticketId, update, { new: true }).lean<any>();
    if (!ticket) throw new ApiError(404, 'TICKET_NOT_FOUND', 'Ticket not found', 'टिकट नहीं मिला');
    if (ticket.farmId) {
      await appendAuditLog({
        farmId: String(ticket.farmId),
        actorUserId: userId,
        action: 'admin.support.update',
        entityType: 'support_ticket',
        entityId: ticketId,
        summary: `Updated support ticket "${ticket.subject}" -> ${ticket.status}`,
      });
    }
    return { ticket: { ...ticket, id: String(ticket._id) } };
  });

  // ── 404 Handler (JSON) ─────────────────────────────────────────────────────
  app.use((req: Request, reply: Response) => {
    const reqId = String(req.headers['x-request-id'] ?? randomToken(8));
    return reply.status(404).send(
      formatError(
        new ApiError(404, 'NOT_FOUND', `Route ${req.method}:${req.path} not found`, 'यह मार्ग उपलब्ध नहीं है'),
        reqId,
      ),
    );
  });

  // ── Global Express Error Handler (MUST be registered after all routes) ─────
  app.use((err: unknown, req: Request, reply: Response, _next: NextFunction) => {
    const reqId = (req as Request & { id: string }).id ?? String(req.headers['x-request-id'] ?? randomToken(8));
    if (err instanceof ApiError) {
      return reply.status(err.statusCode).send(formatError(err, reqId));
    }
    if (err instanceof ZodError) {
      return reply.status(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          messageEn: 'Invalid request data',
          messageHi: 'अमान्य अनुरोध डेटा',
          requestId: reqId,
          issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
      });
    }
    if (err && typeof err === 'object' && 'code' in err && (err as { code: number }).code === 11000) {
      return reply.status(409).send(
        formatError(
          new ApiError(409, 'CONFLICT', 'Resource already exists', 'यह रिकॉर्ड पहले से मौजूद है'),
          reqId,
        ),
      );
    }
    console.error(err);
    return reply.status(500).send(
      formatError(
        new ApiError(500, 'INTERNAL_ERROR', 'Unexpected server error', 'सर्वर में अप्रत्याशित त्रुटि'),
        reqId,
      ),
    );
  });

  return app;
}

export async function startServer() {
  await initializeApp();
  server.listen(env.API_PORT, env.API_HOST, () => {
    console.info(`🚀 FlockLine API running on http://localhost:${env.API_PORT}`);
  });
}

export { app };

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
