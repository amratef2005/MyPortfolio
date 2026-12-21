import { getPool } from './_db.js';
import { applyApiSecurityHeaders, getActiveAdminSession, sanitizeExternalUrl } from './_security.js';

function parseJsonColumn(value) {
  if (!value) return null;
  if (typeof value === 'object') return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }
  return null;
}

export default async function handler(req, res) {
  applyApiSecurityHeaders(req, res, 'GET, OPTIONS');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const pool = getPool();
    const [session, profileRes, projectsRes, certsRes, skillsRes] = await Promise.all([
      getActiveAdminSession(req, pool).catch(() => null),
      pool.query(`
        SELECT
          name, name_ar, short_name, short_name_ar, title, title_ar,
          bio, bio_ar, email, phone, location, location_ar,
          github, linkedin, whatsapp, resume_url, top_avatar_url, hero_avatar_url, about_avatar_url,
          hero_show_rings, about_show_rings, hero_frame_style, about_frame_style,
          years_of_experience, completed_projects,
          availability_status, availability_note_ar, availability_note_en, availability_icon, show_availability_badge,
          whatsapp_status, whatsapp_note_ar, whatsapp_note_en, show_whatsapp_status,
          auto_extract_colors, extracted_colors, font_preset, icon_pack,
          CASE WHEN $1::boolean THEN admin_username ELSE NULL END AS visible_admin_username
        FROM public.portfolio_profile
        WHERE id = $2
      `, [Boolean(false), 'main_profile']).catch(() => null),
      pool.query('SELECT * FROM public.portfolio_projects ORDER BY display_order ASC, updated_at DESC'),
      pool.query('SELECT * FROM public.portfolio_certificates ORDER BY display_order ASC, updated_at DESC'),
      pool.query('SELECT * FROM public.portfolio_skills ORDER BY display_order ASC, updated_at DESC'),
    ]);

    // Resolve admin_username only if caller holds a verified active admin cookie
    let resolvedProfileRes = profileRes;
    if (!resolvedProfileRes || session) {
      resolvedProfileRes = await pool.query(`
        SELECT
          name, name_ar, short_name, short_name_ar, title, title_ar,
          bio, bio_ar, email, phone, location, location_ar,
          github, linkedin, whatsapp, resume_url, top_avatar_url, hero_avatar_url, about_avatar_url,
          hero_show_rings, about_show_rings, hero_frame_style, about_frame_style,
          years_of_experience, completed_projects,
          availability_status, availability_note_ar, availability_note_en, availability_icon, show_availability_badge,
          whatsapp_status, whatsapp_note_ar, whatsapp_note_en, show_whatsapp_status,
          auto_extract_colors, extracted_colors, font_preset, icon_pack,
          CASE WHEN $1::boolean THEN admin_username ELSE NULL END AS visible_admin_username
        FROM public.portfolio_profile
        WHERE id = 'main_profile'
      `, [Boolean(session)]);
    }

    const pRow = resolvedProfileRes?.rows?.[0];
    const profile = pRow ? {
      name: pRow.name,
      nameAr: pRow.name_ar,
      shortName: pRow.short_name || pRow.name || 'Amr Kandel',
      shortNameAr: pRow.short_name_ar || pRow.name_ar || 'عمرو قنديل',
      brandName: pRow.short_name || 'Amr Kandel',
      brandNameAr: pRow.short_name_ar || 'عمرو قنديل',
      title: pRow.title,
      titleAr: pRow.title_ar,
      bio: pRow.bio,
      bioAr: pRow.bio_ar,
      email: pRow.email,
      phone: pRow.phone,
      location: pRow.location,
      locationAr: pRow.location_ar,
      github: sanitizeExternalUrl(pRow.github),
      linkedin: sanitizeExternalUrl(pRow.linkedin),
      whatsapp: sanitizeExternalUrl(pRow.whatsapp),
      resumeUrl: sanitizeExternalUrl(pRow.resume_url),
      topAvatarUrl: pRow.top_avatar_url || '/my.jpg',
      yearsOfExperience: pRow.years_of_experience || 2,
      completedProjects: pRow.completed_projects || 10,
      ...(session && pRow.visible_admin_username ? { adminUsername: pRow.visible_admin_username } : {}),
      availabilityStatus: pRow.availability_status || 'available',
      availabilityNoteAr: pRow.availability_note_ar,
      availabilityNoteEn: pRow.availability_note_en,
      availabilityIcon: pRow.availability_icon || 'auto',
      showAvailabilityBadge: pRow.show_availability_badge !== false,
      whatsappStatus: pRow.whatsapp_status || 'online',
      whatsappNoteAr: pRow.whatsapp_note_ar,
      whatsappNoteEn: pRow.whatsapp_note_en,
      showWhatsAppStatus: pRow.show_whatsapp_status !== false,
      heroAvatarUrl: pRow.hero_avatar_url || '/drama_hero.png',
      aboutAvatarUrl: pRow.about_avatar_url || '/about_avatar.png',
      heroShowRings: pRow.hero_show_rings !== false,
      aboutShowRings: pRow.about_show_rings !== false,
      heroFrameStyle: pRow.hero_frame_style || 'orbit',
      aboutFrameStyle: pRow.about_frame_style || 'orbit',
      autoExtractColors: pRow.auto_extract_colors !== false,
      extractedColors: parseJsonColumn(pRow.extracted_colors),
      fontPreset: pRow.font_preset || null,
      iconPack: pRow.icon_pack || null
    } : null;

    const projects = projectsRes.rows
      .filter(r => r.id !== 'mot7km-saas')
      .map(r => ({
        id: r.id,
        title: r.title,
        titleAr: r.title_ar,
        tagline: r.tagline,
        taglineAr: r.tagline_ar,
        description: r.description,
        descriptionAr: r.description_ar,
        category: r.category,
        featured: r.featured,
        badge: r.badge,
        architecture: typeof r.architecture === 'string' ? JSON.parse(r.architecture) : r.architecture,
        technologies: typeof r.technologies === 'string' ? JSON.parse(r.technologies) : r.technologies,
        metrics: typeof r.metrics === 'string' ? JSON.parse(r.metrics) : r.metrics,
        features: typeof r.features === 'string' ? JSON.parse(r.features) : r.features,
        githubUrl: sanitizeExternalUrl(r.github_url),
        liveUrl: sanitizeExternalUrl(r.live_url),
        image: r.image
      }));

    const certificates = certsRes.rows.map(r => ({
      id: r.id,
      title: r.title,
      titleAr: r.title_ar,
      issuer: r.issuer,
      issuerAr: r.issuer_ar,
      date: r.date,
      fileUrl: sanitizeExternalUrl(r.file_url),
      previewImage: r.preview_image,
      badge: r.badge,
      badgeAr: r.badge_ar || r.badge,
      description: r.description,
      descriptionAr: r.description_ar
    }));

    const skills = skillsRes.rows.map(r => ({
      name: r.name,
      nameAr: r.name_ar,
      icon: r.icon,
      skills: typeof r.skills === 'string' ? JSON.parse(r.skills) : r.skills
    }));

    return res.status(200).json({
      authenticated: Boolean(session),
      profile,
      projects,
      certificates,
      skills
    });
  } catch (err) {
    console.error('Supabase fetch error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
