import { getPool } from './_db.js';
import {
  applyApiSecurityHeaders,
  parseRequestJson,
  requireAdminAuth,
  sanitizeExternalUrl,
} from './_security.js';

export default async function handler(req, res) {
  applyApiSecurityHeaders(req, res, 'POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const pool = getPool();
    const session = await requireAdminAuth(req, res, pool);
    if (!session) return;

    const data = await parseRequestJson(req, 4 * 1024 * 1024);

    // Credentials (adminUsername, adminPassword, adminPin) are NEVER updated from this endpoint;
    // they require explicit Security PIN verification on /api/auth?action=update-credentials.
    const githubUrl = data.github !== undefined ? sanitizeExternalUrl(data.github) : null;
    const linkedinUrl = data.linkedin !== undefined ? sanitizeExternalUrl(data.linkedin) : null;
    const whatsappUrl = data.whatsapp !== undefined ? sanitizeExternalUrl(data.whatsapp) : null;
    const resumeUrl = data.resumeUrl !== undefined ? sanitizeExternalUrl(data.resumeUrl) : null;

    await pool.query(`
      UPDATE public.portfolio_profile SET
        name = COALESCE($1, name),
        name_ar = COALESCE($2, name_ar),
        short_name = COALESCE($3, short_name),
        short_name_ar = COALESCE($4, short_name_ar),
        title = COALESCE($5, title),
        title_ar = COALESCE($6, title_ar),
        bio = COALESCE($7, bio),
        bio_ar = COALESCE($8, bio_ar),
        email = COALESCE($9, email),
        phone = COALESCE($10, phone),
        location = COALESCE($11, location),
        location_ar = COALESCE($12, location_ar),
        github = COALESCE($13, github),
        linkedin = COALESCE($14, linkedin),
        whatsapp = COALESCE($15, whatsapp),
        resume_url = COALESCE($16, resume_url),
        top_avatar_url = COALESCE($17, top_avatar_url),
        years_of_experience = COALESCE($18, years_of_experience),
        completed_projects = COALESCE($19, completed_projects),
        availability_status = COALESCE($20, availability_status),
        availability_note_ar = COALESCE($21, availability_note_ar),
        availability_note_en = COALESCE($22, availability_note_en),
        show_availability_badge = COALESCE($23, show_availability_badge),
        whatsapp_status = COALESCE($24, whatsapp_status),
        whatsapp_note_ar = COALESCE($25, whatsapp_note_ar),
        whatsapp_note_en = COALESCE($26, whatsapp_note_en),
        show_whatsapp_status = COALESCE($27, show_whatsapp_status),
        hero_avatar_url = COALESCE($28, hero_avatar_url),
        auto_extract_colors = COALESCE($29, auto_extract_colors),
        extracted_colors = COALESCE($30, extracted_colors),
        font_preset = COALESCE($31, font_preset),
        icon_pack = COALESCE($32, icon_pack),
        availability_icon = COALESCE($33, availability_icon),
        about_avatar_url = COALESCE($34, about_avatar_url),
        hero_show_rings = COALESCE($35, hero_show_rings),
        about_show_rings = COALESCE($36, about_show_rings),
        hero_frame_style = COALESCE($37, hero_frame_style),
        about_frame_style = COALESCE($38, about_frame_style),
        updated_at = NOW()
      WHERE id = 'main_profile'
    `, [
      data.name ?? null,
      data.nameAr ?? null,
      data.shortName ?? null,
      data.shortNameAr ?? null,
      data.title ?? null,
      data.titleAr ?? null,
      data.bio ?? null,
      data.bioAr ?? null,
      data.email ?? null,
      data.phone ?? null,
      data.location ?? null,
      data.locationAr ?? null,
      githubUrl,
      linkedinUrl,
      whatsappUrl,
      resumeUrl,
      data.topAvatarUrl ?? null,
      typeof data.yearsOfExperience === 'number' ? data.yearsOfExperience : null,
      typeof data.completedProjects === 'number' ? data.completedProjects : null,
      data.availabilityStatus ?? null,
      data.availabilityNoteAr ?? null,
      data.availabilityNoteEn ?? null,
      typeof data.showAvailabilityBadge === 'boolean' ? data.showAvailabilityBadge : null,
      data.whatsappStatus ?? null,
      data.whatsappNoteAr ?? null,
      data.whatsappNoteEn ?? null,
      typeof data.showWhatsAppStatus === 'boolean' ? data.showWhatsAppStatus : null,
      data.heroAvatarUrl ?? null,
      typeof data.autoExtractColors === 'boolean' ? data.autoExtractColors : null,
      data.extractedColors ? JSON.stringify(data.extractedColors) : null,
      data.fontPreset ?? null,
      data.iconPack ?? null,
      data.availabilityIcon ?? null,
      data.aboutAvatarUrl ?? null,
      typeof data.heroShowRings === 'boolean' ? data.heroShowRings : null,
      typeof data.aboutShowRings === 'boolean' ? data.aboutShowRings : null,
      typeof data.heroFrameStyle === 'string' ? data.heroFrameStyle : null,
      typeof data.aboutFrameStyle === 'string' ? data.aboutFrameStyle : null,
    ]);

    return res.status(200).json({ success: true });
  } catch (err) {
    const status = err?.statusCode || 500;
    console.error('Supabase update profile error:', err);
    return res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message });
  }
}
