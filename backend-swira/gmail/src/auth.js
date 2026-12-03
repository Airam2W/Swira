import { createHmac, timingSafeEqual } from 'node:crypto';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readCookie(cookieHeader, name) {
  for (const item of (cookieHeader ?? '').split(';')) {
    const separator = item.indexOf('=');
    if (separator < 0 || item.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(item.slice(separator + 1).trim());
    } catch {
      return '';
    }
  }
  return '';
}

export function verifyGuideToken(token, secret) {
  if (typeof token !== 'string' || token.length > 4096 || !secret) return null;
  const [headerPart, payloadPart, signaturePart, ...extra] = token.split('.');
  if (!headerPart || !payloadPart || !signaturePart || extra.length) return null;

  try {
    const header = JSON.parse(Buffer.from(headerPart, 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
    if (header.alg !== 'HS256' || header.typ !== 'JWT') return null;
    const expected = createHmac('sha256', secret).update(`${headerPart}.${payloadPart}`).digest();
    const actual = Buffer.from(signaturePart, 'base64url');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;

    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= now || payload.exp > now + 180) return null;
    if (typeof payload.iat !== 'number' || payload.iat > now + 30) return null;
    if (payload.aud !== 'swira-gmail' || payload.scope !== 'gmail:send-guide') return null;
    if (typeof payload.sub !== 'string' || !/^[a-f\d]{24}$/i.test(payload.sub)) return null;
    if (typeof payload.email !== 'string' || payload.email.length > 254 || !EMAIL_PATTERN.test(payload.email)) return null;
    return { id: payload.sub, email: payload.email.trim().toLowerCase() };
  } catch {
    return null;
  }
}

export function createGuideAuth(secret) {
  return (req, res, next) => {
    const token = /^Bearer\s+(.+)$/i.exec(req.get('authorization') ?? '')?.[1];
    const user = verifyGuideToken(token, secret);
    if (!user) return res.status(401).json({ message: 'Inicia sesión para enviar tu guía.' });
    req.swiraUser = user;
    return next();
  };
}

export function createOriginGuard(allowedOrigins) {
  return (req, res, next) => {
    const origin = req.get('origin');
    if (!origin || !allowedOrigins.has(origin)) {
      return res.status(403).json({ message: 'No se pudo validar el origen de la solicitud.' });
    }
    return next();
  };
}

export { readCookie };
