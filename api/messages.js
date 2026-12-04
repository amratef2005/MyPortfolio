import { getPool } from './_db.js';
import {
  applyApiSecurityHeaders,
  decryptText,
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

    const urlObj = new URL(req.url || '/api/messages', 'http://localhost');

    if (req.method === 'GET') {
      const result = await pool.query('SELECT * FROM public.portfolio_messages ORDER BY created_at DESC');
      const messages = result.rows.map((r) => ({
        id: r.id,
        name: decryptText(r.name),
        email: decryptText(r.email),
        subject: decryptText(r.subject || ''),
        message: decryptText(r.message),
        createdAt: r.created_at,
        read: Boolean(r.read),
      }));
      return res.status(200).json(messages);
    }

    if (req.method === 'PATCH') {
      const id = String(req.query?.id || urlObj.searchParams.get('id') || '').trim();
      if (!id || id.length > 100) return res.status(400).json({ error: 'Missing or invalid id' });
      await pool.query('UPDATE public.portfolio_messages SET read = TRUE WHERE id = $1', [id]);
      return res.status(200).json({ success: true });
    }

    if (req.method === 'DELETE') {
      const pathTail = urlObj.pathname.startsWith('/api/messages/')
        ? decodeURIComponent(urlObj.pathname.slice('/api/messages/'.length))
        : '';
      const id = String(req.query?.id || urlObj.searchParams.get('id') || pathTail || '').trim();
      if (!id || id.length > 100) return res.status(400).json({ error: 'Missing or invalid id' });
      await pool.query('DELETE FROM public.portfolio_messages WHERE id = $1', [id]);
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Messages API error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
