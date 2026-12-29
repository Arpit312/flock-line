import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load monorepo root .env first, then local apps/api/.env (if present)
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(Number(process.env.PORT) || 4000),
  API_HOST: z.string().default('0.0.0.0'),
  WEB_ORIGIN: z.string().default('http://localhost:3000'),
  ALLOWED_ORIGIN: z.string().optional(),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/smart_poultry'),
  REDIS_URL: z.string().optional(),
  JWT_ACCESS_SECRET: z.string().min(16).default('dev-only-access-secret-change-in-production-32b'),
  JWT_REFRESH_SECRET: z.string().min(16).default('dev-only-refresh-secret-change-in-production-32b'),
  OTP_HMAC_PEPPER: z.string().min(8).default('dev-only-otp-pepper-change-me'),
  PII_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/)
    .default('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'),
  PHONE_BLIND_INDEX_KEY: z.string().min(8).default('dev-only-phone-blind-index-key'),
  // Dev-only console OTP provider (MUST be false in production)
  OTP_DEV_CONSOLE: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  // Optional Firebase Phone Auth (verifies Firebase ID tokens via Google JWKS)
  FIREBASE_PROJECT_ID: z.string().optional(),
  // Optional SMTP Email OTP (works with Gmail App Password, Brevo, Resend SMTP, AWS SES)
  SMTP_HOST: z.string().default('smtp.gmail.com'),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  MQTT_ENABLED: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  MQTT_URL: z.string().default('mqtt://127.0.0.1:1883'),
  MQTT_USERNAME: z.string().optional(),
  MQTT_PASSWORD: z.string().optional(),
  OPENWEATHER_API_KEY: z.string().optional(),
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

if (env.NODE_ENV === 'production' && env.OTP_DEV_CONSOLE) {
  console.error('❌ Security guard: OTP_DEV_CONSOLE must be false in production.');
  process.exit(1);
}

if (env.NODE_ENV === 'production') {
  const weakDefaults: Array<[string, string, string]> = [
    ['JWT_ACCESS_SECRET', env.JWT_ACCESS_SECRET, 'dev-only-access-secret-change-in-production-32b'],
    ['JWT_REFRESH_SECRET', env.JWT_REFRESH_SECRET, 'dev-only-refresh-secret-change-in-production-32b'],
    ['OTP_HMAC_PEPPER', env.OTP_HMAC_PEPPER, 'dev-only-otp-pepper-change-me'],
    ['PII_ENCRYPTION_KEY', env.PII_ENCRYPTION_KEY, '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'],
    ['PHONE_BLIND_INDEX_KEY', env.PHONE_BLIND_INDEX_KEY, 'dev-only-phone-blind-index-key'],
  ];
  const insecure = weakDefaults.filter(([, val, def]) => val === def).map(([name]) => name);
  if (insecure.length > 0) {
    console.error(`❌ Security guard: Refusing to start in production with default secrets: ${insecure.join(', ')}`);
    process.exit(1);
  }
}
