import { SignJWT } from 'jose/jwt/sign';
import { jwtVerify } from 'jose/jwt/verify';

export const SESSION_COOKIE_NAME = 'audita_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

/**
 * Version de la clé de signature de session.
 *
 * La clé est dérivée de AUTH_SECRET et de cette version. L'incrémenter invalide
 * immédiatement tous les jetons déjà émis : plus aucun jeton ancien ne peut être
 * rejoué, et chaque personne connectée doit se reconnecter. C'est la rotation de
 * clé de session, sans toucher à AUTH_SECRET.
 */
const SESSION_KEY_VERSION = 'v2';

export interface SessionUser {
  id: string;
  fullName: string;
  email: string;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret || secret.length < 16) {
    throw new Error('AUTH_SECRET environment variable must be configured.');
  }
  return new TextEncoder().encode(`${secret}.${SESSION_KEY_VERSION}`);
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    fullName: user.fullName,
    email: user.email,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ['HS256'],
    });
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      typeof payload.fullName !== 'string'
    ) {
      return null;
    }
    return {
      id: payload.sub,
      fullName: payload.fullName,
      email: payload.email,
    };
  } catch {
    return null;
  }
}
