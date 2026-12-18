import crypto from 'crypto';
import { getPool } from './_db.js';
import {
  applyApiSecurityHeaders,
  checkRateLimit,
  encryptText,
  getClientIp,
  parseRequestJson,
} from './_security.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DEDUPE_WINDOW_MS = 2 * 60 * 1000; // 2 minutes
const recentMessageFingerprints = new Map();

function buildMessageFingerprint(email, subject, message) {
  return crypto
    .createHash('sha256')
    .update(`${email.toLowerCase()}|${subject}|${message}`, 'utf8')
    .digest('hex');
}

function getRecentDuplicateId(fingerprint) {
  const now = Date.now();
  if (recentMessageFingerprints.size > 500) {
    for (const [k, entry] of recentMessageFingerprints.entries()) {
      if (entry.expiresAt <= now) recentMessageFingerprints.delete(k);
    }
  }
  const existing = recentMessageFingerprints.get(fingerprint);
  if (existing && existing.expiresAt > now) {
    return existing.id;
  }
  return null;
}

export default async function handler(req, res) {
  applyApiSecurityHeaders(req, res, 'POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`contact_submit:${ip}`, 5, 10 * 60 * 1000);
    if (!rate.allowed) {
      return res.status(429).json({
        success: false,
        error: 'Too many messages sent recently. Please try again in a few minutes.',
      });
    }

    const data = await parseRequestJson(req, 32 * 1024);

    // Honeypot anti-bot field: silently accept to waste bot cycles without saving spam
    if (typeof data.website === 'string' && data.website.trim().length > 0) {
      return res.status(200).json({ success: true, id: 'accepted' });
    }

    const name = typeof data.name === 'string' ? data.name.trim() : '';
    const email = typeof data.email === 'string' ? data.email.trim() : '';
    const subject = typeof data.subject === 'string' ? data.subject.trim() : '';
    const message = typeof data.message === 'string' ? data.message.trim() : '';

    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({ success: false, error: 'Name must be between 2 and 100 characters.' });
    }
    if (!EMAIL_RE.test(email) || email.length > 150) {
      return res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
    }
    if (subject.length > 200) {
      return res.status(400).json({ success: false, error: 'Subject is too long (max 200 chars).' });
    }
    if (message.length < 3 || message.length > 4000) {
      return res.status(400).json({ success: false, error: 'Message must be between 3 and 4000 characters.' });
    }

    const fingerprint = buildMessageFingerprint(email, subject, message);
    const duplicateId = getRecentDuplicateId(fingerprint);
    if (duplicateId) {
      return res.status(200).json({ success: true, id: duplicateId, deduplicated: true });
    }

    const pool = getPool();
    const id =
      typeof data.id === 'string' && /^msg_[a-zA-Z0-9_-]{4,70}$/.test(data.id.trim())
        ? data.id.trim()
        : `msg_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;

    await pool.query(
      'INSERT INTO public.portfolio_messages (id, name, email, subject, message) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (id) DO NOTHING',
      [
        id,
        encryptText(name),
        encryptText(email),
        encryptText(subject),
        encryptText(message),
      ]
    );

    recentMessageFingerprints.set(fingerprint, { id, expiresAt: Date.now() + DEDUPE_WINDOW_MS });

    return res.status(200).json({ success: true, id });
  } catch (err) {
    const status = err?.statusCode || 500;
    console.error('Contact API error:', err);
    return res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message });
  }
}
