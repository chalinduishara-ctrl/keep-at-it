import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { ADMIN_EMAILS, SERVER_CONFIG } from '../config.ts';
import { isVerifiedDecodedToken } from '../lib/authHelpers.ts';

export interface VerifiedRequestUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  isAdmin: boolean;
}

export interface AuthenticatedRequest extends Request {
  authUser?: VerifiedRequestUser;
}

function getFirebaseAdminAuthApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp({
    projectId: SERVER_CONFIG.firebaseProjectId,
  });
}

const adminApp = getFirebaseAdminAuthApp();
const adminAuth = getAuth(adminApp);

/**
 * Verifies the caller's Firebase ID token locally against Google public keys
 * (requires no IAM role on Starter Tier or user-owned projects) and requires
 * a verified identity aligned with firestore.rules.
 */
export async function requireVerifiedAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!SERVER_CONFIG.firebaseProjectId) {
    res.status(503).json({ error: 'Authentication service is not configured.' });
    return;
  }

  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = header.slice(7).trim();
  if (!token || token.length > 4096) {
    res.status(401).json({ error: 'Invalid authentication token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!isVerifiedDecodedToken(decoded, ADMIN_EMAILS)) {
      res.status(403).json({ error: 'Verified Google account is required.' });
      return;
    }

    const normalizedEmail = (decoded.email ?? '').trim().toLowerCase();
    req.authUser = {
      uid: decoded.uid,
      email: normalizedEmail,
      emailVerified: true,
      isAdmin: ADMIN_EMAILS.has(normalizedEmail),
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session token.' });
  }
}
