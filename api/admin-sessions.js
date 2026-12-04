import { getPool } from './_db.js';
import {
  applyApiSecurityHeaders,
  clearSessionCookie,
  parseRequestJson,
  requireAdminAuth,
} from './_security.js';

export default async function handler(req, res) {
  applyApiSecurityHeaders(req, res, 'GET, PATCH, DELETE, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const pool = getPool();
    const session = await requireAdminAuth(req, res, pool);
    if (!session) return;

    const callerSessionId = session.sessionId;
    const urlObj = new URL(req.url || '/api/admin-sessions', 'http://localhost');

    // GET: Fetch active devices and sessions with hierarchy info (cookie-authenticated only)
    if (req.method === 'GET') {
      const result = await pool.query(`
        SELECT id, device_info, ip_address, created_at, last_active, is_master
        FROM public.portfolio_admin_sessions
        WHERE is_active = TRUE
        ORDER BY created_at ASC;
      `);

      const activeRows = result.rows || [];
      const count = activeRows.length;
      const primaryMasterId = activeRows.length > 0 ? activeRows[0].id : null;

      const sessions = activeRows.map((row, index) => {
        const isPrimaryMaster = index === 0;
        const isMaster = isPrimaryMaster || Boolean(row.is_master);
        const isCurrent = row.id === callerSessionId;

        return {
          id: row.id,
          deviceInfo: row.device_info,
          ipAddress: row.ip_address || 'Protected',
          createdAt: row.created_at,
          lastActive: row.last_active,
          isCurrent,
          isOldest: isPrimaryMaster,
          isPrimaryMaster,
          isMaster,
          canBeTerminated: session.isMaster && !isPrimaryMaster && !isCurrent,
          canBePromoted: session.isMaster && !isPrimaryMaster,
        };
      });

      return res.status(200).json({
        count,
        activeSessionsCount: count,
        isCallerMaster: session.isMaster,
        primaryMasterId,
        sessions,
        isCurrentActive: true,
        isCurrentSessionActive: true,
      });
    }

    // PATCH: Promote or demote another device to Master (Equal Privileges)
    if (req.method === 'PATCH') {
      if (!session.isMaster) {
        return res.status(403).json({
          success: false,
          message: 'غير مصرح: تعيين الصلاحيات محصور في أقدم جهاز (الجهاز الرئيسي الأول) أو الأجهزة المفوضة.',
        });
      }

      const body = await parseRequestJson(req, 16 * 1024);
      const { targetSessionId, isMaster } = body;

      if (!targetSessionId || typeof targetSessionId !== 'string') {
        return res.status(400).json({ error: 'targetSessionId is required' });
      }

      if (targetSessionId === session.primaryMasterId) {
        return res.status(400).json({
          success: false,
          message: 'لا يمكن تعديل صلاحيات الجهاز الرئيسي الأول.',
        });
      }

      await pool.query(
        `UPDATE public.portfolio_admin_sessions SET is_master = $1 WHERE id = $2;`,
        [Boolean(isMaster), targetSessionId]
      );

      return res.status(200).json({
        success: true,
        message: isMaster
          ? 'تمت ترقية الجهاز ومساواته في الصلاحيات بنجاح 👑'
          : 'تم إلغاء ترقية الجهاز بنجاح',
        targetSessionId,
        isMaster: Boolean(isMaster),
      });
    }

    // DELETE: Terminate sessions (self logout or Master kicking another device)
    if (req.method === 'DELETE') {
      const action = req.query?.action || urlObj.searchParams.get('action') || 'newest';
      const specificId = req.query?.sessionId || req.query?.id || urlObj.searchParams.get('sessionId') || urlObj.searchParams.get('id');

      const activeRes = await pool.query(`
        SELECT id, device_info, created_at, is_master
        FROM public.portfolio_admin_sessions
        WHERE is_active = TRUE
        ORDER BY created_at ASC;
      `);
      const activeList = activeRes.rows || [];
      if (activeList.length === 0) {
        return res.status(200).json({ success: false, message: 'لا توجد جلسات نشطة حالياً' });
      }

      const primaryId = activeList[0]?.id;

      // Self-logout is always permitted for the caller's own verified session
      if (specificId && specificId === callerSessionId) {
        await pool.query(`UPDATE public.portfolio_admin_sessions SET is_active = FALSE WHERE id = $1;`, [specificId]);
        clearSessionCookie(req, res);
        return res.status(200).json({ success: true, message: 'تم تسجيل الخروج من هذا الجهاز بنجاح' });
      }

      if (!session.isMaster) {
        return res.status(403).json({
          success: false,
          message: 'غير مصرح: طرد الأجهزة محصور في أقدم جهاز (الجهاز الرئيسي الأول) أو الأجهزة المفوضة.',
        });
      }

      if (action === 'newest' && !specificId) {
        const newest = activeList[activeList.length - 1];
        if (newest.id === primaryId) {
          return res.status(400).json({
            success: false,
            message: 'لا يمكن طرد الجهاز الرئيسي لأنه الجهاز الوحيد النشط حالياً.',
          });
        }

        await pool.query(`UPDATE public.portfolio_admin_sessions SET is_active = FALSE WHERE id = $1;`, [newest.id]);

        return res.status(200).json({
          success: true,
          message: `تم طرد أحدث جهاز مسجل بنجاح (${newest.device_info})`,
          terminatedSession: {
            id: newest.id,
            deviceInfo: newest.device_info,
            createdAt: newest.created_at,
          },
        });
      }

      if (specificId) {
        if (specificId === primaryId && specificId !== callerSessionId) {
          return res.status(403).json({
            success: false,
            message: 'لا يمكن طرد الجهاز الرئيسي الأول (أقدم جهاز).',
          });
        }

        const target = activeList.find((r) => r.id === specificId);
        await pool.query(`UPDATE public.portfolio_admin_sessions SET is_active = FALSE WHERE id = $1;`, [specificId]);

        return res.status(200).json({
          success: true,
          message: `تم طرد الجهاز بنجاح (${target?.device_info || specificId.slice(-6)})`,
          terminatedId: specificId,
        });
      }

      return res.status(400).json({ error: 'Missing action or sessionId' });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    const status = err?.statusCode || 500;
    console.error('Admin sessions error:', err);
    return res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message });
  }
}
