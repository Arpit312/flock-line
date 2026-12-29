import { jwtVerify, SignJWT } from 'jose';
import type { Role } from '@poultry/shared';
import { env } from '../config/env.js';
import { MembershipModel } from '../models/index.js';
import { ApiError } from './errors.js';

const accessKey = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
const refreshKey = new TextEncoder().encode(env.JWT_REFRESH_SECRET);

export interface AuthContext {
  userId: string;
  sessionId: string;
}

export async function signAccessToken(payload: AuthContext): Promise<string> {
  return new SignJWT({ sid: payload.sessionId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(accessKey);
}

export async function signRefreshToken(payload: { userId: string; familyId: string }): Promise<string> {
  return new SignJWT({ fid: payload.familyId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(refreshKey);
}

export async function verifyAccessToken(token: string): Promise<AuthContext> {
  try {
    const { payload } = await jwtVerify(token, accessKey, { algorithms: ['HS256'] });
    if (!payload.sub || typeof payload.sid !== 'string') {
      throw new ApiError(401, 'UNAUTHORIZED', 'Invalid token', 'अमान्य टोकन');
    }
    return { userId: payload.sub, sessionId: payload.sid };
  } catch {
    throw new ApiError(401, 'UNAUTHORIZED', 'Session expired or invalid', 'सत्र समाप्त हो गया या अमान्य है');
  }
}

export async function verifyRefreshToken(token: string): Promise<{ userId: string; familyId: string }> {
  try {
    const { payload } = await jwtVerify(token, refreshKey, { algorithms: ['HS256'] });
    if (!payload.sub || typeof payload.fid !== 'string') {
      throw new ApiError(401, 'UNAUTHORIZED', 'Invalid refresh token', 'अमान्य रिफ्रेश टोकन');
    }
    return { userId: payload.sub, familyId: payload.fid };
  } catch {
    throw new ApiError(401, 'UNAUTHORIZED', 'Refresh token expired', 'रिफ्रेश टोकन समाप्त हो गया');
  }
}

/** Centralized deny-by-default tenant membership & role check */
export async function requireFarmRole(
  userId: string,
  farmId: string,
  allowedRoles: Role[],
): Promise<{ role: Role; permission: string }> {
  const membership = await MembershipModel.findOne({
    userId,
    farmId,
    status: 'active',
  }).lean<{ role: Role; permission: string } | null>();

  if (!membership || !allowedRoles.includes(membership.role)) {
    throw new ApiError(
      403,
      'FORBIDDEN',
      'You do not have permission to access this farm resource',
      'आपको इस फार्म संसाधन तक पहुँचने की अनुमति नहीं है',
    );
  }
  return { role: membership.role, permission: membership.permission };
}

export const READ_ROLES: Role[] = ['owner', 'manager', 'worker', 'vet', 'integrator_staff', 'installer', 'admin'];
export const WRITE_LOG_ROLES: Role[] = ['owner', 'manager', 'worker', 'admin'];
export const MANAGE_ROLES: Role[] = ['owner', 'manager', 'admin'];
export const OWNER_ROLES: Role[] = ['owner', 'admin'];
export const DEVICE_MANAGE_ROLES: Role[] = ['owner', 'manager', 'installer', 'admin'];
