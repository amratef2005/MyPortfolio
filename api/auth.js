import { getPool } from './_db.js';
import {
  applyApiSecurityHeaders,
  checkRateLimit,
  clearSessionCookie,
  generateSessionId,
  getActiveAdminSession,
  getClientIp,
  hashSecret,
  parseRequestJson,
  parseUserAgent,
  requireAdminAuth,
  resetRateLimit,
  setSessionCookie,
  verifySecret,
} from './_security.js';

function json(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

async function getStoredCredentials(pool) {
  const result = await pool.query(
    `SELECT admin_username, admin_password, admin_pin FROM public.portfolio_profile WHERE id = 'main_profile' LIMIT 1;`
  );
  const row = result.rows[0] || {};
  return {
    username: row.admin_username || process.env.INITIAL_ADMIN_USERNAME || '',
    password: row.admin_password || process.env.INITIAL_ADMIN_PASSWORD || '',
    pin: row.admin_pin || process.env.INITIAL_ADMIN_PIN || '',
  };
}

export default async function handler(req, res) {
  applyApiSecurityHeaders(req, res, 'GET, POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const pool = getPool();
    const urlObj = new URL(req.url || '/api/auth', 'http://localhost');
    const body = req.method === 'POST' ? await parseRequestJson(req, 64 * 1024) : {};
    const action = String(urlObj.searchParams.get('action') || body.action || 'me');

    // 1. GET /api/auth?action=me — check cookie-backed session state without exposing secrets
    if (req.method === 'GET' && action === 'me') {
      const session = await getActiveAdminSession(req, pool);
      if (!session) {
        return json(res, 200, { authenticated: false });
      }
      const creds = await getStoredCredentials(pool);
      return json(res, 200, {
        authenticated: true,
        username: creds.username || 'admin',
        sessionId: session.sessionId,
        isMaster: session.isMaster,
        isPrimaryMaster: session.isPrimaryMaster,
      });
    }

    if (req.method !== 'POST') {
      return json(res, 405, { error: 'Method not allowed' });
    }

    // 2. POST /api/auth?action=login — verify credentials server-side with scrypt + issue HttpOnly signed cookie
    if (action === 'login') {
      const ip = getClientIp(req);
      const rateKey = `auth_login:${ip}`;
      const limit = checkRateLimit(rateKey, 5, 15 * 60 * 1000);
      if (!limit.allowed) {
        return json(res, 429, {
          success: false,
          error: `تم تجاوز عدد محاولات الدخول المسموح بها. يرجى الانتظار ${Math.ceil(limit.retryAfterSeconds / 60)} دقيقة.`,
          retryAfterSeconds: limit.retryAfterSeconds,
        });
      }

      const usernameInput = typeof body.username === 'string' ? body.username.trim() : '';
      const passwordInput = typeof body.password === 'string' ? body.password : '';
      const rememberDevice = body.rememberDevice !== false;
      const mode = body.mode === 'pin_or_password' ? 'pin_or_password' : 'credentials';

      const creds = await getStoredCredentials(pool);
      if (!creds.password) {
        return json(res, 500, {
          success: false,
          error: 'بيانات دخول المسؤول غير مهيأة على الخادم.',
        });
      }

      let isValid = false;
      let shouldMigratePassword = false;

      if (mode === 'pin_or_password' && !usernameInput) {
        // Quick modal unlock checks against adminPassword
        const passCheck = verifySecret(passwordInput, creds.password);
        isValid = passCheck.valid;
        shouldMigratePassword = passCheck.needsRehash;
      } else {
        const expectedUser = (creds.username || '').trim().toLowerCase();
        const userMatch = expectedUser.length > 0 && usernameInput.toLowerCase() === expectedUser;
        const passCheck = verifySecret(passwordInput, creds.password);
        isValid = userMatch && passCheck.valid;
        shouldMigratePassword = passCheck.needsRehash;
      }

      if (!isValid) {
        return json(res, 401, {
          success: false,
          error: 'اسم المستخدم أو كلمة المرور غير صحيحة',
        });
      }

      resetRateLimit(rateKey);

      // Transparently upgrade legacy plaintext password/PIN in DB to scrypt hash on successful login
      if (shouldMigratePassword) {
        const hashedPass = hashSecret(passwordInput);
        await pool
          .query(`UPDATE public.portfolio_profile SET admin_password = $1, updated_at = NOW() WHERE id = 'main_profile';`, [
            hashedPass,
          ])
          .catch(() => {});
      }
      if (creds.pin && !creds.pin.startsWith('scrypt$')) {
        const hashedPin = hashSecret(creds.pin);
        await pool
          .query(`UPDATE public.portfolio_profile SET admin_pin = $1, updated_at = NOW() WHERE id = 'main_profile';`, [
            hashedPin,
          ])
          .catch(() => {});
      }

      const sessionId = generateSessionId();
      const deviceInfo = typeof body.deviceInfo === 'string' && body.deviceInfo.trim()
        ? body.deviceInfo.trim().slice(0, 120)
        : parseUserAgent(req.headers['user-agent'] || '');

      await pool.query(
        `
        INSERT INTO public.portfolio_admin_sessions (id, device_info, ip_address, created_at, last_active, is_active, is_master)
        VALUES ($1, $2, $3, NOW(), NOW(), TRUE, FALSE)
        ON CONFLICT (id) DO UPDATE SET last_active = NOW(), is_active = TRUE;
        `,
        [sessionId, deviceInfo, ip]
      );

      setSessionCookie(req, res, sessionId, rememberDevice);

      return json(res, 200, {
        success: true,
        username: creds.username,
        sessionId,
        deviceInfo,
      });
    }

    // 3. POST /api/auth?action=logout — terminate current session and clear HttpOnly cookie
    if (action === 'logout') {
      const session = await getActiveAdminSession(req, pool);
      if (session?.sessionId) {
        await pool
          .query(`UPDATE public.portfolio_admin_sessions SET is_active = FALSE WHERE id = $1;`, [session.sessionId])
          .catch(() => {});
      }
      clearSessionCookie(req, res);
      return json(res, 200, { success: true });
    }

    // 4. POST /api/auth?action=update-credentials — server-side PIN verification + scrypt hashing
    if (action === 'update-credentials') {
      const session = await requireAdminAuth(req, res, pool);
      if (!session) return;

      const creds = await getStoredCredentials(pool);
      const currentPin = typeof body.currentPin === 'string' ? body.currentPin.trim() : '';

      if (!currentPin) {
        return json(res, 400, { success: false, error: 'يرجى إدخال الرمز التأكيدي (Security PIN) أولاً.' });
      }

      const pinCheck = verifySecret(currentPin, creds.pin);
      if (!pinCheck.valid) {
        return json(res, 403, { success: false, error: 'الرمز التأكيدي غير صحيح!' });
      }

      // If changing PIN
      if (typeof body.newPin === 'string' && body.newPin.trim()) {
        const nextPin = body.newPin.trim();
        if (nextPin.length < 4 || nextPin.length > 32) {
          return json(res, 400, { success: false, error: 'يجب أن يكون الرمز التأكيدي الجديد بين 4 و 32 حرفاً.' });
        }
        const hashedPin = hashSecret(nextPin);
        await pool.query(
          `UPDATE public.portfolio_profile SET admin_pin = $1, updated_at = NOW() WHERE id = 'main_profile';`,
          [hashedPin]
        );
        return json(res, 200, { success: true, message: 'تم تحديث الرمز التأكيدي بنجاح!' });
      }

      // If updating username / password
      const nextUsername = typeof body.newUsername === 'string' ? body.newUsername.trim() : '';
      const nextPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

      if (!nextUsername || nextUsername.length < 3 || nextUsername.length > 64) {
        return json(res, 400, { success: false, error: 'اسم المستخدم غير صالح (3 إلى 64 حرفاً).' });
      }

      if (nextPassword && nextPassword.trim().length < 8) {
        return json(res, 400, { success: false, error: 'كلمة المرور الجديدة يجب أن لا تقل عن 8 أحرف.' });
      }

      const hashedPinToSave = pinCheck.needsRehash ? hashSecret(currentPin) : null;
      const hashedPassToSave = nextPassword.trim() ? hashSecret(nextPassword) : null;

      await pool.query(
        `
        UPDATE public.portfolio_profile SET
          admin_username = $1,
          admin_password = COALESCE($2, admin_password),
          admin_pin = COALESCE($3, admin_pin),
          updated_at = NOW()
        WHERE id = 'main_profile';
        `,
        [nextUsername, hashedPassToSave, hashedPinToSave]
      );

      // Optionally revoke other devices when password changes so stolen sessions cannot persist
      if (hashedPassToSave && body.revokeOtherSessions !== false) {
        await pool
          .query(`UPDATE public.portfolio_admin_sessions SET is_active = FALSE WHERE id <> $1;`, [session.sessionId])
          .catch(() => {});
      }

      return json(res, 200, {
        success: true,
        username: nextUsername,
        message: 'تم التحقق وتحديث بيانات الدخول وتجزئتها بأمان على الخادم!',
      });
    }

    return json(res, 400, { error: 'Unknown auth action' });
  } catch (err) {
    const status = err?.statusCode || 500;
    console.error('Auth API error:', err);
    return json(res, status, { success: false, error: status >= 500 ? 'Internal server error' : err.message });
  }
}
