import mongoose, { Schema } from 'mongoose';

// ── Identity & Tenancy ───────────────────────────────────────────────────────
const userSchema = new Schema(
  {
    phoneEncrypted: { type: String, required: true },
    phoneHash: { type: String, required: true, unique: true, index: true },
    phoneMasked: { type: String, required: true },
    emailHash: { type: String, default: null, index: true },
    emailMasked: { type: String, default: '' },
    passwordHash: { type: String, default: null },
    isPlatformAdmin: { type: Boolean, default: false, index: true },
    name: { type: String, default: '' },
    language: { type: String, enum: ['hi', 'en'], default: 'hi' },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    lastLoginAt: { type: Date },
  },
  { timestamps: true, strict: true },
);

const otpChallengeSchema = new Schema(
  {
    phoneHash: { type: String, required: true, index: true },
    otpHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    used: { type: Boolean, default: false },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    ip: { type: String },
  },
  { timestamps: true, strict: true },
);

const sessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    familyId: { type: String, required: true, index: true },
    refreshTokenHash: { type: String, required: true, unique: true },
    revoked: { type: Boolean, default: false },
    revokedReason: { type: String },
    userAgent: { type: String },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true, strict: true },
);

const membershipSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    role: {
      type: String,
      enum: ['owner', 'manager', 'worker', 'vet', 'integrator_staff', 'installer', 'admin'],
      required: true,
    },
    permission: { type: String, enum: ['operator', 'view_only'], default: 'operator' },
    shedIds: [{ type: Schema.Types.ObjectId, ref: 'Shed' }],
    status: { type: String, enum: ['active', 'revoked'], default: 'active' },
  },
  { timestamps: true, strict: true },
);
membershipSchema.index({ userId: 1, farmId: 1 }, { unique: true });

// ── Audit Log (Immutable Hash Chain per farm) ────────────────────────────────
const auditLogSchema = new Schema(
  {
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    seq: { type: Number, required: true },
    actorUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true },
    entityId: { type: String },
    summary: { type: String, required: true },
    prevHash: { type: String, required: true },
    hash: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, strict: true },
);
auditLogSchema.index({ farmId: 1, seq: 1 }, { unique: true });

// ── Core Domain ──────────────────────────────────────────────────────────────
const farmSchema = new Schema(
  {
    name: { type: String, required: true },
    organisationId: { type: Schema.Types.ObjectId, ref: 'Organisation', default: null, index: true },
    village: { type: String, default: '' },
    district: { type: String, default: '' },
    state: { type: String, default: '' },
    lat: { type: Number },
    lng: { type: Number },
    tz: { type: String, default: 'Asia/Kolkata' },
    version: { type: Number, default: 1 },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true, strict: true },
);

const shedSchema = new Schema(
  {
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    name: { type: String, required: true },
    capacityBirds: { type: Number, required: true },
    lengthFt: { type: Number },
    widthFt: { type: Number },
    ventilationType: { type: String, enum: ['tunnel', 'natural', 'mixed'], default: 'tunnel' },
    birdType: { type: String, enum: ['broiler', 'layer'], default: 'broiler' },
    version: { type: Number, default: 1 },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true, strict: true },
);

const profileSchema = new Schema(
  {
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    name: { type: String, required: true },
    breed: { type: String, required: true },
    birdType: { type: String, enum: ['broiler', 'layer'], default: 'broiler' },
    sourceNote: { type: String, default: '' },
    verified: { type: Boolean, default: false },
    version: { type: Number, default: 1 },
    curve: [
      {
        _id: false,
        day: Number,
        tempMinC: Number,
        tempMaxC: Number,
        rhMinPct: Number,
        rhMaxPct: Number,
        feedGramsPerBird: Number,
        stdWeightGrams: Number,
        stdFcr: Number,
        stdMortalityPct: Number,
        lightHours: Number,
        stdLayPct: Number,
      },
    ],
  },
  { timestamps: true, strict: true },
);

const batchSchema = new Schema(
  {
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    shedId: { type: Schema.Types.ObjectId, ref: 'Shed', required: true, index: true },
    profileId: { type: Schema.Types.ObjectId, ref: 'Profile' },
    name: { type: String, required: true },
    birdType: { type: String, enum: ['broiler', 'layer'], default: 'broiler' },
    breed: { type: String, required: true },
    hatchery: { type: String, default: '' },
    placedCount: { type: Number, required: true },
    placementDate: { type: String, required: true },
    chickCostPaisePerBird: { type: Number },
    targetHarvestDay: { type: Number, default: 42 },
    status: {
      type: String,
      enum: ['planned', 'brooding', 'growing', 'finishing', 'rearing', 'pre_lay', 'laying', 'culled', 'closed'],
      default: 'brooding',
    },
    version: { type: Number, default: 1 },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true, strict: true },
);

const saleLotSchema = new Schema(
  {
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', required: true, index: true },
    saleDate: { type: String, required: true },
    birdsCount: { type: Number, required: true },
    totalLiveWeightGrams: { type: Number, required: true },
    ratePaisePerKg: { type: Number },
    buyerName: { type: String, default: '' },
    notes: { type: String, default: '' },
    createdByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, strict: true },
);

// ── Offline-safe Append-Only Logs ────────────────────────────────────────────
const logEntrySchema = new Schema(
  {
    entryId: { type: String, required: true, unique: true },
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', required: true, index: true },
    shedId: { type: Schema.Types.ObjectId, ref: 'Shed', required: true, index: true },
    localDate: { type: String, required: true, index: true },
    type: {
      type: String,
      enum: ['mortality', 'cull', 'feed_manual', 'water_manual', 'egg_collection', 'expense', 'medicine', 'feed_delivery'],
      required: true,
    },
    valueInt: { type: Number, required: true },
    unit: { type: String, enum: ['birds', 'grams', 'liters', 'eggs', 'paise', 'ml'], required: true },
    causeTag: { type: String },
    feedType: { type: String },
    crackedEggs: { type: Number },
    note: { type: String },
    correctionOfEntryId: { type: String },
    createdByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, strict: true },
);
logEntrySchema.index({ farmId: 1, batchId: 1, localDate: -1 });

const weightSampleSchema = new Schema(
  {
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', required: true, index: true },
    shedId: { type: Schema.Types.ObjectId, ref: 'Shed', required: true },
    localDate: { type: String, required: true },
    dayAge: { type: Number, required: true },
    sampleCount: { type: Number, required: true },
    avgWeightGrams: { type: Number, required: true },
    totalWeightGrams: { type: Number },
    individualWeightsGrams: [{ type: Number }],
    uniformityPct: { type: Number },
    cvPct: { type: Number },
    notes: { type: String },
    createdByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, strict: true },
);

// ── IoT Devices & Telemetry ──────────────────────────────────────────────────
const deviceSchema = new Schema(
  {
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    shedId: { type: Schema.Types.ObjectId, ref: 'Shed', required: true, index: true },
    deviceId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    deviceType: {
      type: String,
      enum: ['climate_gateway', 'climate_node', 'silo_scale', 'water_meter', 'feeder_controller'],
      required: true,
    },
    hardwareSerial: { type: String, default: '' },
    firmwareVersion: { type: String, default: '' },
    sensorNodes: { type: Number, default: 1 },
    secretHash: { type: String, required: true },
    mqttTopic: { type: String, required: true },
    status: { type: String, enum: ['pending_claim', 'online', 'offline', 'revoked'], default: 'pending_claim' },
    lastSeenAt: { type: Date, default: null },
    lastSeq: { type: Number, default: -1 },
    replayBitmapHex: { type: String, default: '0' },
    lastReading: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true, strict: true },
);

const claimCodeSchema = new Schema(
  {
    codeHash: { type: String, required: true, unique: true },
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true },
    shedId: { type: Schema.Types.ObjectId, ref: 'Shed', required: true },
    deviceDocId: { type: Schema.Types.ObjectId, ref: 'Device', required: true },
    used: { type: Boolean, default: false },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true, strict: true },
);

const readingSchema = new Schema(
  {
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    shedId: { type: Schema.Types.ObjectId, ref: 'Shed', required: true, index: true },
    deviceId: { type: String, required: true, index: true },
    source: { type: String, enum: ['mqtt', 'http', 'simulator'], default: 'http' },
    seq: { type: Number, required: true },
    ts: { type: Date, required: true },
    tempC: { type: Number },
    humidityPct: { type: Number },
    ammoniaPpm: { type: Number },
    co2Ppm: { type: Number },
    waterFlowLpm: { type: Number },
    siloKg: { type: Number },
    fanStage: { type: Number },
    foggerOn: { type: Boolean },
    heaterOn: { type: Boolean },
    batteryPct: { type: Number },
    rssiDbm: { type: Number },
    quality: { type: String, enum: ['ok', 'suspect', 'fault'], default: 'ok' },
    flags: [{ type: String }],
  },
  { timestamps: { createdAt: true, updatedAt: false }, strict: true },
);
readingSchema.index({ shedId: 1, ts: -1 });
readingSchema.index({ ts: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 }); // 30-day raw TTL

// ── Alerts, Thresholds & Control Actions ─────────────────────────────────────
const thresholdSchema = new Schema(
  {
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true },
    shedId: { type: Schema.Types.ObjectId, ref: 'Shed', required: true, unique: true },
    tempMaxC: { type: Number, default: 32 },
    tempMinC: { type: Number, default: 18 },
    humidityMaxPct: { type: Number, default: 75 },
    ammoniaMaxPpm: { type: Number, default: 25 },
    sustainedMinutes: { type: Number, default: 5 },
    quietHoursStart: { type: String },
    quietHoursEnd: { type: String },
  },
  { timestamps: true, strict: true },
);

const alertSchema = new Schema(
  {
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    shedId: { type: Schema.Types.ObjectId, ref: 'Shed', required: true, index: true },
    deviceId: { type: String },
    severity: { type: String, enum: ['info', 'warning', 'critical'], required: true },
    ruleKey: { type: String, required: true },
    state: {
      type: String,
      enum: ['triggered', 'notified', 'acknowledged', 'resolved'],
      default: 'triggered',
      index: true,
    },
    titleEn: { type: String, required: true },
    titleHi: { type: String, required: true },
    messageEn: { type: String, required: true },
    messageHi: { type: String, required: true },
    currentValue: { type: Number },
    limitValue: { type: Number },
    unit: { type: String },
    acknowledgedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    acknowledgedAt: { type: Date },
    resolvedAt: { type: Date },
  },
  { timestamps: true, strict: true },
);
alertSchema.index({ farmId: 1, state: 1, createdAt: -1 });

const controlActionSchema = new Schema(
  {
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    shedId: { type: Schema.Types.ObjectId, ref: 'Shed', required: true, index: true },
    actuator: { type: String, enum: ['fan', 'fogger', 'heater', 'curtain', 'feeder', 'light'], required: true },
    targetState: { type: String, required: true },
    durationMinutes: { type: Number, default: 15 },
    reason: { type: String, required: true },
    deliveryStatus: {
      type: String,
      enum: ['queued', 'sent', 'no_gateway_connected', 'expired'],
      default: 'no_gateway_connected',
    },
    expiresAt: { type: Date, required: true },
    requestedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, strict: true },
);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyModel = mongoose.Model<any>;
function getModel(name: string, schema: Schema): AnyModel {
  return (mongoose.models[name] as AnyModel | undefined) ?? (mongoose.model(name, schema) as AnyModel);
}

export const UserModel: AnyModel = getModel('User', userSchema);
export const OtpChallengeModel: AnyModel = getModel('OtpChallenge', otpChallengeSchema);
export const SessionModel: AnyModel = getModel('Session', sessionSchema);
export const MembershipModel: AnyModel = getModel('Membership', membershipSchema);
export const AuditLogModel: AnyModel = getModel('AuditLog', auditLogSchema);
export const FarmModel: AnyModel = getModel('Farm', farmSchema);
export const ShedModel: AnyModel = getModel('Shed', shedSchema);
export const ProfileModel: AnyModel = getModel('Profile', profileSchema);
export const BatchModel: AnyModel = getModel('Batch', batchSchema);
export const SaleLotModel: AnyModel = getModel('SaleLot', saleLotSchema);
export const LogEntryModel: AnyModel = getModel('LogEntry', logEntrySchema);
export const WeightSampleModel: AnyModel = getModel('WeightSample', weightSampleSchema);
export const DeviceModel: AnyModel = getModel('Device', deviceSchema);
export const ClaimCodeModel: AnyModel = getModel('ClaimCode', claimCodeSchema);
export const ReadingModel: AnyModel = getModel('Reading', readingSchema);
export const ThresholdModel: AnyModel = getModel('Threshold', thresholdSchema);
const organisationSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    contactEmail: { type: String, default: '', trim: true },
    contactPhone: { type: String, default: '', trim: true },
    city: { type: String, default: '', trim: true },
    state: { type: String, default: '', trim: true },
    status: { type: String, enum: ['active', 'suspended'], default: 'active', index: true },
    notes: { type: String, default: '', trim: true },
    createdByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, strict: true },
);

const supportAttachmentSchema = new Schema(
  {
    fileId: { type: String, required: true },
    filename: { type: String, required: true },
    mimeType: { type: String, required: true },
    kind: { type: String, enum: ['photo', 'clip'], required: true },
    sizeBytes: { type: Number, required: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const supportTicketSchema = new Schema(
  {
    ticketNumber: { type: String, required: true, unique: true, index: true },
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', default: null, index: true },
    organisationId: { type: Schema.Types.ObjectId, ref: 'Organisation', default: null },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    isGuest: { type: Boolean, default: false, index: true },
    guestName: { type: String, default: '', trim: true },
    guestContact: { type: String, default: '', trim: true },
    category: { type: String, default: 'other', index: true },
    issueId: { type: String, default: '' },
    subject: { type: String, required: true, trim: true },
    message: { type: String, default: '', trim: true },
    description: { type: String, default: '', trim: true },
    priority: { type: String, enum: ['low', 'normal', 'medium', 'high', 'urgent'], default: 'normal', index: true },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'waiting_for_customer', 'resolved', 'closed'],
      default: 'open',
      index: true,
    },
    botTranscript: { type: [String], default: [] },
    context: { type: Schema.Types.Mixed, default: {} },
    attachments: { type: [supportAttachmentSchema], default: [] },
    assigneeId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    adminReply: { type: String, default: '', trim: true },
    idempotencyKey: { type: String, default: undefined },
    unreadByAdmin: { type: Boolean, default: true, index: true },
    unreadByCustomer: { type: Boolean, default: false },
    lastActivityAt: { type: Date, default: Date.now, index: true },
    resolvedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true, strict: true },
);
supportTicketSchema.index({ status: 1, priority: 1, lastActivityAt: -1 });
supportTicketSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });

const supportMessageSchema = new Schema(
  {
    ticketId: { type: Schema.Types.ObjectId, ref: 'SupportTicket', required: true, index: true },
    senderType: { type: String, enum: ['customer', 'guest', 'admin'], required: true },
    senderUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    senderName: { type: String, default: 'User' },
    visibility: { type: String, enum: ['public', 'internal'], default: 'public', index: true },
    body: { type: String, required: true, trim: true },
  },
  { timestamps: true, strict: true },
);

const supportAuditSchema = new Schema(
  {
    ticketId: { type: Schema.Types.ObjectId, ref: 'SupportTicket', required: true, index: true },
    actorUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    actorName: { type: String, default: 'System' },
    action: { type: String, required: true },
    field: { type: String, default: '' },
    fromValue: { type: String, default: '' },
    toValue: { type: String, default: '' },
    summary: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, strict: true },
);

const unmatchedSupportQuerySchema = new Schema(
  {
    redactedQuery: { type: String, required: true, trim: true, maxlength: 400 },
    normalizedQuery: { type: String, required: true, trim: true, index: true },
    language: { type: String, enum: ['en', 'hi'], default: 'en' },
    pageUrl: { type: String, default: '' },
    topIssueId: { type: String, default: '' },
    reason: { type: String, enum: ['unmatched', 'unsolved'], default: 'unmatched' },
    status: { type: String, enum: ['pending', 'approved', 'dismissed'], default: 'pending', index: true },
    assignedIssueId: { type: String, default: '' },
    approvedPhrase: { type: String, default: '' },
    reviewedByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    occurrences: { type: Number, default: 1 },
    lastSeenAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true, strict: true },
);

export const AlertModel: AnyModel = getModel('Alert', alertSchema);
export const ControlActionModel: AnyModel = getModel('ControlAction', controlActionSchema);
export const OrganisationModel: AnyModel = getModel('Organisation', organisationSchema);
export const SupportTicketModel: AnyModel = getModel('SupportTicket', supportTicketSchema);
export const SupportMessageModel: AnyModel = getModel('SupportMessage', supportMessageSchema);
export const SupportAuditModel: AnyModel = getModel('SupportAudit', supportAuditSchema);
export const UnmatchedSupportQueryModel: AnyModel = getModel('UnmatchedSupportQuery', unmatchedSupportQuerySchema);
