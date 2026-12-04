import crypto from 'crypto';

const SESSION_COOKIE_NAME = 'amr_admin_session';
const DEFAULT_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days
const EPHEMERAL_DEV_SECRET = crypto.randomBytes(32).toString('hex');

const rateLimitStore = new Map();

function isProductionEnv() {
  return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
}

export function getAuthSecret() {
  const configured = (process.env.AUTH_SECRET || '').trim();
  if (configured.length >= 16) {
    return configured;
  }
  if (isProductionEnv()) {
    throw new Error('Server security misconfigured: AUTH_SECRET environment variable is required in production.');
  }
  return EPHEMERAL_DEV_SECRET;
}

export function getEncryptionKey() {
  const raw = (process.env.DATA_ENCRYPTION_KEY || '').trim();
  if (!raw) return null;
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, 'hex');
  }
  return crypto.createHash('sha256').update(raw, 'utf8').digest();
}

export function isHashedSecret(value) {
  return typeof value === 'string' && value.startsWith('scrypt$');
}

export function hashSecret(plain) {
  const text = String(plain ?? '');
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(text, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifySecret(plain, stored) {
  if (typeof plain !== 'string' || typeof stored !== 'string' || !plain || !stored) {
    return { valid: false, needsRehash: false };
  }

  if (isHashedSecret(stored)) {
    const parts = stored.split('$');
    if (parts.length !== 3) return { valid: false, needsRehash: false };
    const [, salt, storedHex] = parts;
    try {
      const derived = crypto.scryptSync(plain, salt, 64, { N: 16384, r: 8, p: 1 });
      const storedBuf = Buffer.from(storedHex, 'hex');
      if (derived.length !== storedBuf.length) {
        return { valid: false, needsRehash: false };
      }
      return {
        valid: crypto.timingSafeEqual(derived, storedBuf),
        needsRehash: false,
      };
    } catch {
      return { valid: false, needsRehash: false };
    }
  }

  // Legacy plaintext compatibility with constant-time digest comparison
  const a = crypto.createHash('sha256').update(plain, 'utf8').digest();
  const b = crypto.createHash('sha256').update(stored, 'utf8').digest();
  const valid = crypto.timingSafeEqual(a, b);
  return { valid, needsRehash: valid };
}

export function encryptText(plain) {
  const text = String(plain ?? '');
  if (!text) return '';
  const key = getEncryptionKey();
  if (!key) return text;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptText(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (!str.startsWith('enc:v1:')) return str;

  const key = getEncryptionKey();
  if (!key) return '[Encrypted Message — Configure DATA_ENCRYPTION_KEY]';

  const parts = str.split(':');
  if (parts.length !== 5) return str;
  const [, , ivHex, tagHex, cipherHex] = parts;

  try {
    const iv = Buffer.from(ivHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    const encrypted = Buffer.from(cipherHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return '[Encrypted Message — Unable to Decrypt]';
  }
}

export function generateSessionId() {
  return `sess_${crypto.randomBytes(24).toString('hex')}`;
}

export function signSessionToken(sessionId, ttlSeconds = DEFAULT_MAX_AGE_SECONDS) {
  const expiresMs = Date.now() + ttlSeconds * 1000;
  const payload = `${sessionId}.${expiresMs}`;
  const sig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySignedSessionToken(token) {
  if (typeof token !== 'string' || !token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [sessionId, expiresStr, sig] = parts;
  if (!sessionId || !expiresStr || !sig) return null;

  const expiresMs = Number(expiresStr);
  if (!Number.isFinite(expiresMs) || Date.now() > expiresMs) {
    return null;
  }

  try {
    const expectedSig = crypto
      .createHmac('sha256', getAuthSecret())
      .update(`${sessionId}.${expiresStr}`)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    return { sessionId, expiresMs };
  } catch {
    return null;
  }
}

export function parseCookies(req) {
  const header = req.headers?.cookie;
  const cookies = {};
  if (!header || typeof header !== 'string') return cookies;

  for (const part of header.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function shouldUseSecureCookie(req) {
  const proto = String(req.headers?.['x-forwarded-proto'] || '').toLowerCase();
  return proto === 'https' || process.env.VERCEL === '1';
}

export function setSessionCookie(req, res, sessionId, rememberDevice = true) {
  const ttl = rememberDevice ? DEFAULT_MAX_AGE_SECONDS : 60 * 60 * 12; // 30d PWA or 12h browser session
  const token = signSessionToken(sessionId, ttl);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
  ];
  if (rememberDevice) {
    parts.push(`Max-Age=${ttl}`);
  }
  if (shouldUseSecureCookie(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req, res) {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (shouldUseSecureCookie(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function getClientIp(req) {
  const raw = req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || '127.0.0.1';
  if (typeof raw !== 'string') return 'Protected';
  return raw.split(',')[0].trim() || 'Protected';
}

export function parseUserAgent(ua = '') {
  let os = 'Unknown OS';
  if (/windows/i.test(ua)) os = 'Windows PC';
  else if (/macintosh|mac os x/i.test(ua)) os = 'Mac';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS Device';
  else if (/android/i.test(ua)) os = 'Android Phone';
  else if (/linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/chrome|crios/i.test(ua) && !/edge|edg|opr/i.test(ua)) browser = 'Chrome';
  else if (/safari/i.test(ua) && !/chrome/i.test(ua)) browser = 'Safari';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/edg/i.test(ua)) browser = 'Edge';
  else if (/opr|opera/i.test(ua)) browser = 'Opera';

  return `${browser} on ${os}`;
}

export function getAuthenticatedSessionId(req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  const verified = verifySignedSessionToken(token);
  return verified ? verified.sessionId : null;
}

export async function getActiveAdminSession(req, pool) {
  const sessionId = getAuthenticatedSessionId(req);
  if (!sessionId) return null;

  const activeRes = await pool.query(`
    SELECT id, is_master
    FROM public.portfolio_admin_sessions
    WHERE is_active = TRUE
    ORDER BY created_at ASC;
  `);
  const activeRows = activeRes.rows || [];
  const caller = activeRows.find((r) => r.id === sessionId);
  if (!caller) return null;

  const primaryMasterId = activeRows[0]?.id || null;
  const isPrimaryMaster = caller.id === primaryMasterId;
  const isMaster = isPrimaryMaster || Boolean(caller.is_master);

  pool
    .query(`UPDATE public.portfolio_admin_sessions SET last_active = NOW() WHERE id = $1;`, [sessionId])
    .catch(() => {});

  return {
    sessionId,
    isMaster,
    isPrimaryMaster,
    primaryMasterId,
    activeRows,
  };
}

export async function requireAdminAuth(req, res, pool) {
  const session = await getActiveAdminSession(req, pool);
  if (!session) {
    res.statusCode = 401;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Unauthorized', code: 'SESSION_INVALID' }));
    return null;
  }
  return session;
}

export function checkRateLimit(bucketKey, limit = 10, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  if (rateLimitStore.size > 2000) {
    for (const [k, entry] of rateLimitStore.entries()) {
      if (entry.resetAt <= now) rateLimitStore.delete(k);
    }
  }

  const current = rateLimitStore.get(bucketKey);
  if (!current || current.resetAt <= now) {
    const next = { count: 1, resetAt: now + windowMs };
    rateLimitStore.set(bucketKey, next);
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: Math.ceil(windowMs / 1000) };
  }

  if (current.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - current.count),
    retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
  };
}

export function resetRateLimit(bucketKey) {
  rateLimitStore.delete(bucketKey);
}

function getAllowedOrigin(req) {
  const origin = req.headers?.origin;
  if (!origin || typeof origin !== 'string') return null;

  const extra = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const allowList = new Set([
    'https://amratefkandel.vercel.app',
    ...extra,
  ]);
  if (process.env.VERCEL_URL) {
    allowList.add(`https://${process.env.VERCEL_URL}`);
  }

  if (allowList.has(origin)) return origin;

  // Allow localhost / 127.0.0.1 for local development
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    return origin;
  }

  // Allow any Vercel preview deployment under the project domain
  if (/^https:\/\/[a-z0-9-]+-atef45692-8635s-projects\.vercel\.app$/i.test(origin)) {
    return origin;
  }

  return null;
}

export function applyApiSecurityHeaders(req, res, allowedMethods = 'GET, OPTIONS', { allowCache = false } = {}) {
  const allowedOrigin = getAllowedOrigin(req);
  if (allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', allowedMethods);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (!allowCache) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  }
}

export function sanitizeExternalUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (['http:', 'https:', 'mailto:'].includes(parsed.protocol)) {
      return trimmed;
    }
  } catch {
    // fallback rejected
  }
  return '';
}

export async function parseRequestJson(req, maxBytes = 4 * 1024 * 1024) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
        const err = new Error('Payload too large');
        err.statusCode = 413;
        throw err;
      }
      return req.body ? JSON.parse(req.body) : {};
    }
    return req.body;
  }

  return new Promise((resolveBody, rejectBody) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        const err = new Error('Payload too large');
        err.statusCode = 413;
        rejectBody(err);
        req.destroy?.();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      try {
        resolveBody(raw ? JSON.parse(raw) : {});
      } catch {
        const err = new Error('Invalid JSON payload');
        err.statusCode = 400;
        rejectBody(err);
      }
    });
    req.on('error', rejectBody);
  });
}
