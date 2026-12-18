import type { ContactMessage, ProfileInfo, Project } from '@shared/types';

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  username?: string;
  sessionId?: string;
}

export async function fetchPortfolioSnapshot() {
  const res = await fetch('/api/portfolio', {
    cache: 'no-store',
    credentials: 'include',
  });
  if (!res.ok) return null;
  return res.json();
}

export async function checkAdminSessionApi(): Promise<{
  authenticated: boolean;
  username?: string;
  sessionId?: string;
  isMaster?: boolean;
}> {
  try {
    const res = await fetch('/api/auth?action=me', {
      cache: 'no-store',
      credentials: 'include',
    });
    if (!res.ok) return { authenticated: false };
    return await res.json();
  } catch {
    return { authenticated: false };
  }
}

export async function loginAdminApi(payload: {
  username?: string;
  password: string;
  rememberDevice?: boolean;
  mode?: 'credentials' | 'pin_or_password';
}): Promise<AuthActionResult> {
  try {
    const res = await fetch('/api/auth?action=login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return { ok: false, error: data?.error || 'فشل تسجيل الدخول' };
    }
    return {
      ok: true,
      username: data.username,
      sessionId: data.sessionId,
    };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى.' };
  }
}

export async function logoutAdminApi(): Promise<void> {
  try {
    await fetch('/api/auth?action=logout', {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // ignore network failure during logout
  }
}

export async function updateCredentialsApi(payload: {
  currentPin: string;
  newUsername?: string;
  newPassword?: string;
  newPin?: string;
  revokeOtherSessions?: boolean;
}): Promise<AuthActionResult> {
  try {
    const res = await fetch('/api/auth?action=update-credentials', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      return { ok: false, error: data?.error || 'فشل تحديث بيانات الأمان' };
    }
    return {
      ok: true,
      username: data.username,
      message: data.message,
    };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى.' };
  }
}

export interface SyncApiResult {
  ok: boolean;
  status?: number;
  error?: string;
}

export async function syncProfileApi(profile: Partial<ProfileInfo>): Promise<SyncApiResult> {
  try {
    const { adminUsername: _u, ...safeProfile } = profile;
    const res = await fetch('/api/profile', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(safeProfile),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      const defaultMsg =
        res.status === 413
          ? 'حجم الصورة أكبر من الحد المسموح به على الخادم.'
          : res.status === 401
            ? 'انتهت جلسة تسجيل الدخول. يرجى تسجيل الدخول مرة أخرى.'
            : 'تعذر حفظ التعديلات على السيرفر.';
      return { ok: false, status: res.status, error: data?.error || defaultMsg };
    }
    return { ok: true, status: res.status };
  } catch {
    return { ok: false, error: 'فشل الاتصال بالسيرفر أثناء حفظ التعديلات.' };
  }
}

export async function syncProjectApi(project: Project): Promise<boolean> {
  const res = await fetch('/api/projects', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(project),
  });
  return res.ok;
}

export async function deleteProjectApi(id: string): Promise<boolean> {
  const res = await fetch(`/api/projects?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  return res.ok;
}

export async function fetchMessagesApi(): Promise<ContactMessage[] | null> {
  try {
    const res = await fetch('/api/messages', {
      cache: 'no-store',
      credentials: 'include',
    });
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) ? rows : [];
  } catch {
    return null;
  }
}

export async function markMessageReadApi(id: string): Promise<boolean> {
  const res = await fetch(`/api/messages?id=${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'include',
  });
  return res.ok;
}

export async function submitContactMessageApi(
  message: ContactMessage & { website?: string }
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(message),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return { ok: false, error: data?.error || 'Failed to send message' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Network error while sending message' };
  }
}

export async function deleteMessageApi(id: string): Promise<boolean> {
  const res = await fetch(`/api/messages?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  return res.ok;
}
