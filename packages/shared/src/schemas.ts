import { z } from 'zod';

// ── Roles & Tenancy (MASTER.md §6, E6) ───────────────────────────────────────
export const RoleSchema = z.enum([
  'owner',
  'manager',
  'worker',
  'vet',
  'integrator_staff',
  'installer',
  'admin',
]);
export type Role = z.infer<typeof RoleSchema>;

export const WorkerPermissionSchema = z.enum(['operator', 'view_only']);
export type WorkerPermission = z.infer<typeof WorkerPermissionSchema>;

export const LanguageSchema = z.enum(['hi', 'en']);
export type Language = z.infer<typeof LanguageSchema>;

// ── Batch Lifecycle (MASTER.md E7, D5) ───────────────────────────────────────
export const BirdTypeSchema = z.enum(['broiler', 'layer']);
export type BirdType = z.infer<typeof BirdTypeSchema>;

export const BatchStatusSchema = z.enum([
  'planned',
  'brooding',
  'growing',
  'finishing',
  'rearing',
  'pre_lay',
  'laying',
  'culled',
  'closed',
]);
export type BatchStatus = z.infer<typeof BatchStatusSchema>;

// ── Auth Schemas ─────────────────────────────────────────────────────────────
export const PhoneSchema = z
  .string()
  .trim()
  .regex(/^\+91[6-9]\d{9}$/, 'Must be a valid Indian mobile number (+91XXXXXXXXXX)');

export const OtpRequestSchema = z
  .object({
    phone: PhoneSchema,
    language: LanguageSchema.optional(),
  })
  .strict();

export const OtpVerifySchema = z
  .object({
    phone: PhoneSchema,
    otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
    name: z.string().trim().min(1).max(80).optional(),
    language: LanguageSchema.optional(),
  })
  .strict();

// ── Farm / Shed / Batch / SaleLot ────────────────────────────────────────────
export const CreateFarmSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    village: z.string().trim().max(100).optional(),
    district: z.string().trim().max(100).optional(),
    state: z.string().trim().max(100).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    tz: z.string().trim().default('Asia/Kolkata'),
  })
  .strict();

export const CreateShedSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    capacityBirds: z.number().int().min(100).max(500000),
    lengthFt: z.number().positive().max(2000).optional(),
    widthFt: z.number().positive().max(500).optional(),
    ventilationType: z.enum(['tunnel', 'natural', 'mixed']).default('tunnel'),
    birdType: BirdTypeSchema.default('broiler'),
  })
  .strict();

export const CreateBatchSchema = z
  .object({
    shedId: z.string().min(1),
    name: z.string().trim().min(1).max(80),
    birdType: BirdTypeSchema.default('broiler'),
    breed: z.string().trim().min(1).max(60),
    hatchery: z.string().trim().max(100).optional(),
    placedCount: z.number().int().min(1).max(500000),
    placementDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
    chickCostPaisePerBird: z.number().int().min(0).optional(),
    targetHarvestDay: z.number().int().min(20).max(550).default(42),
    profileId: z.string().optional(),
  })
  .strict();

export const CreateSaleLotSchema = z
  .object({
    saleDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    birdsCount: z.number().int().min(1),
    totalLiveWeightGrams: z.number().int().min(1),
    ratePaisePerKg: z.number().int().min(0).optional(),
    buyerName: z.string().trim().max(120).optional(),
    notes: z.string().trim().max(300).optional(),
  })
  .strict();

// ── Profile Curves (MASTER.md E9, D6) ────────────────────────────────────────
export const ProfileDayPointSchema = z
  .object({
    day: z.number().int().min(0).max(600),
    tempMinC: z.number().min(5).max(45),
    tempMaxC: z.number().min(5).max(45),
    rhMinPct: z.number().min(10).max(100).optional(),
    rhMaxPct: z.number().min(10).max(100).optional(),
    feedGramsPerBird: z.number().min(0).max(500).optional(),
    stdWeightGrams: z.number().min(0).max(10000).optional(),
    stdFcr: z.number().min(0.5).max(5).optional(),
    stdMortalityPct: z.number().min(0).max(100).optional(),
    lightHours: z.number().min(0).max(24).optional(),
    stdLayPct: z.number().min(0).max(100).optional(),
  })
  .strict();

export const CreateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    breed: z.string().trim().min(1).max(60),
    birdType: BirdTypeSchema.default('broiler'),
    sourceNote: z.string().trim().max(240).optional(),
    verified: z.boolean().default(false),
    curve: z.array(ProfileDayPointSchema).min(1).max(120),
  })
  .strict();

// ── Logging Schemas (MASTER.md §6, Offline-safe) ─────────────────────────────
export const LogEntryTypeSchema = z.enum([
  'mortality',
  'cull',
  'feed_manual',
  'water_manual',
  'egg_collection',
  'expense',
  'medicine',
  'feed_delivery',
]);

export const CreateLogEntrySchema = z
  .object({
    entryId: z.string().trim().min(6).max(80),
    batchId: z.string().min(1),
    shedId: z.string().min(1),
    localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    type: LogEntryTypeSchema,
    valueInt: z.number().int().min(0).max(100000000),
    unit: z.enum(['birds', 'grams', 'liters', 'eggs', 'paise', 'ml']),
    causeTag: z.string().trim().max(60).optional(),
    feedType: z.string().trim().max(60).optional(),
    crackedEggs: z.number().int().min(0).optional(),
    note: z.string().trim().max(300).optional(),
    correctionOfEntryId: z.string().trim().max(80).optional(),
  })
  .strict();

export const SyncLogsBatchSchema = z
  .object({
    entries: z.array(CreateLogEntrySchema).min(1).max(100),
  })
  .strict();

export const CreateWeightSampleSchema = z
  .object({
    batchId: z.string().min(1),
    shedId: z.string().min(1),
    localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    dayAge: z.number().int().min(0).max(600),
    sampleCount: z.number().int().min(1).max(5000),
    totalWeightGrams: z.number().int().min(1).optional(),
    individualWeightsGrams: z.array(z.number().int().min(10).max(15000)).min(1).max(500).optional(),
    withinTenPctCount: z.number().int().min(0).optional(),
    notes: z.string().trim().max(240).optional(),
  })
  .strict();

// ── IoT Telemetry & Devices (MASTER.md §8.2, §16) ────────────────────────────
export const TelemetryPayloadSchema = z
  .object({
    schemaVersion: z.number().int().min(1).default(1),
    deviceId: z.string().trim().min(1).max(80),
    seq: z.number().int().min(0).max(4294967295),
    ts: z.string().datetime().or(z.number().int().positive()),
    tempC: z.number().min(-40).max(85).optional(),
    humidityPct: z.number().min(0).max(100).optional(),
    ammoniaPpm: z.number().min(0).max(500).optional(),
    co2Ppm: z.number().min(0).max(50000).optional(),
    waterFlowLpm: z.number().min(0).max(500).optional(),
    siloKg: z.number().min(0).max(200000).optional(),
    fanStage: z.number().int().min(0).max(10).optional(),
    foggerOn: z.boolean().optional(),
    heaterOn: z.boolean().optional(),
    batteryPct: z.number().min(0).max(100).optional(),
    rssiDbm: z.number().min(-130).max(0).optional(),
  })
  .strict();
export type TelemetryPayload = z.infer<typeof TelemetryPayloadSchema>;

export const CreateClaimCodeSchema = z
  .object({
    shedId: z.string().min(1),
    deviceName: z.string().trim().min(2).max(80),
    deviceType: z.enum(['climate_gateway', 'climate_node', 'silo_scale', 'water_meter', 'feeder_controller']),
    sensorNodes: z.number().int().min(1).max(16).default(1),
  })
  .strict();

export const DeviceClaimSchema = z
  .object({
    claimCode: z.string().trim().min(6).max(32),
    hardwareSerial: z.string().trim().min(3).max(80),
    firmwareVersion: z.string().trim().max(40).optional(),
  })
  .strict();

export const ActuatorCommandSchema = z
  .object({
    shedId: z.string().min(1),
    actuator: z.enum(['fan', 'fogger', 'heater', 'curtain', 'feeder', 'light']),
    targetState: z.enum(['on', 'off', 'auto', 'stage_1', 'stage_2', 'stage_3']),
    durationMinutes: z.number().int().min(1).max(240).default(15),
    reason: z.string().trim().min(3).max(200),
  })
  .strict();

export const ThresholdOverrideSchema = z
  .object({
    tempMaxC: z.number().min(15).max(42).optional(),
    tempMinC: z.number().min(10).max(38).optional(),
    humidityMaxPct: z.number().min(30).max(98).optional(),
    ammoniaMaxPpm: z.number().min(5).max(100).optional(),
    sustainedMinutes: z.number().int().min(1).max(60).default(5),
    quietHoursStart: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    quietHoursEnd: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  })
  .strict();
