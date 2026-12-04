export interface DecodedAuthLike {
  uid?: unknown;
  email?: unknown;
  email_verified?: unknown;
  firebase?: {
    sign_in_provider?: unknown;
  };
}

/**
 * Mirrors firestore.rules `isVerifiedUser()`: accepts verified email claims,
 * Google Sign-In provider tokens, or workspace admin emails.
 */
export function isVerifiedDecodedToken(
  decoded: DecodedAuthLike | null | undefined,
  adminEmails: ReadonlySet<string>
): boolean {
  if (!decoded || typeof decoded.uid !== 'string' || decoded.uid.trim().length === 0) {
    return false;
  }
  const normalizedEmail = typeof decoded.email === 'string' ? decoded.email.trim().toLowerCase() : '';
  const signInProvider =
    decoded.firebase && typeof decoded.firebase.sign_in_provider === 'string'
      ? decoded.firebase.sign_in_provider
      : '';

  return (
    decoded.email_verified === true ||
    signInProvider === 'google.com' ||
    (normalizedEmail.length > 0 && adminEmails.has(normalizedEmail))
  );
}
