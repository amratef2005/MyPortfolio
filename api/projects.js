import { getPool } from './_db.js';
import {
  applyApiSecurityHeaders,
  parseRequestJson,
  requireAdminAuth,
  sanitizeExternalUrl,
} from './_security.js';

export default async function handler(req, res) {
  applyApiSecurityHeaders(req, res, 'POST, DELETE, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const pool = getPool();
    const session = await requireAdminAuth(req, res, pool);
    if (!session) return;

    if (req.method === 'POST') {
      const p = await parseRequestJson(req, 4 * 1024 * 1024);
      const id = typeof p.id === 'string' ? p.id.trim().slice(0, 100) : '';
      if (!id) {
        return res.status(400).json({ error: 'Valid project id is required' });
      }

      await pool.query(`
        INSERT INTO public.portfolio_projects (
          id, title, title_ar, tagline, tagline_ar, description, description_ar,
          category, featured, badge, architecture, technologies, metrics, features,
          github_url, live_url, image, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW())
        ON CONFLICT (id) DO UPDATE SET
          title = EXCLUDED.title,
          title_ar = EXCLUDED.title_ar,
          tagline = EXCLUDED.tagline,
          tagline_ar = EXCLUDED.tagline_ar,
          description = EXCLUDED.description,
          description_ar = EXCLUDED.description_ar,
          category = EXCLUDED.category,
          featured = EXCLUDED.featured,
          badge = EXCLUDED.badge,
          architecture = EXCLUDED.architecture,
          technologies = EXCLUDED.technologies,
          metrics = EXCLUDED.metrics,
          features = EXCLUDED.features,
          github_url = EXCLUDED.github_url,
          live_url = EXCLUDED.live_url,
          image = EXCLUDED.image,
          updated_at = NOW()
      `, [
        id,
        p.title || '',
        p.titleAr || '',
        p.tagline || '',
        p.taglineAr || '',
        p.description || '',
        p.descriptionAr || '',
        p.category || '.NET & Backend',
        Boolean(p.featured),
        p.badge || '',
        JSON.stringify(Array.isArray(p.architecture) ? p.architecture : []),
        JSON.stringify(Array.isArray(p.technologies) ? p.technologies : []),
        JSON.stringify(Array.isArray(p.metrics) ? p.metrics : []),
        JSON.stringify(Array.isArray(p.features) ? p.features : []),
        sanitizeExternalUrl(p.githubUrl),
        sanitizeExternalUrl(p.liveUrl),
        p.image || null,
      ]);

      return res.status(200).json({ success: true });
    }

    if (req.method === 'DELETE') {
      const urlObj = new URL(req.url || '/api/projects', 'http://localhost');
      const pathTail = urlObj.pathname.startsWith('/api/projects/')
        ? decodeURIComponent(urlObj.pathname.slice('/api/projects/'.length))
        : '';
      const id = String(req.query?.id || urlObj.searchParams.get('id') || pathTail || '').trim();
      if (!id || id.length > 100) {
        return res.status(400).json({ error: 'Missing or invalid id' });
      }
      await pool.query('DELETE FROM public.portfolio_projects WHERE id = $1', [id]);
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    const status = err?.statusCode || 500;
    console.error('Projects API error:', err);
    return res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message });
  }
}
