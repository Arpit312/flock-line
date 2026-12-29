import crypto from 'node:crypto';
import { env } from '../config/env.js';

const encKey = Buffer.from(env.PII_ENCRYPTION_KEY, 'hex');

/** AES-256-GCM field encryption for PII (e.g. phone numbers) */
export function encryptPii(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encKey, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptPii(ciphertext: string): string {
  const parts = ciphertext.split(':');
  if (parts.length !== 3) throw new Error('Invalid encrypted PII format');
  const [ivHex, tagHex, dataHex] = parts as [string, string, string];
  const decipher = crypto.createDecipheriv('aes-256-gcm', encKey, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]).toString('utf8');
}

/** HMAC-SHA256 blind index for searching encrypted phone numbers */
export function phoneBlindIndex(phone: string): string {
  return crypto.createHmac('sha256', env.PHONE_BLIND_INDEX_KEY).update(phone.trim()).digest('hex');
}

export function maskPhone(phone: string): string {
  if (phone.length < 6) return '***';
  return `${phone.slice(0, 5)}••••${phone.slice(-2)}`;
}

/** 6-digit OTP from CSPRNG */
export function generateOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(phone: string, otp: string): string {
  return crypto.createHmac('sha256', env.OTP_HMAC_PEPPER).update(`${phone}:${otp}`).digest('hex');
}

export function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

export function generateClaimCode(): string {
  const raw = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `FL-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

/** Password hashing using Node built-in scrypt (zero extra dependencies) */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored || !stored.startsWith('scrypt:')) return false;
  const parts = stored.split(':');
  if (parts.length !== 3) return false;
  const [, salt, keyHex] = parts as [string, string, string];
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}
