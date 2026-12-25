import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { ProfileInfo, Project, Certificate, SkillCategory, ContactMessage, Experience } from '@shared/types';
import { initialProfile, initialProjects, initialCertificates, initialSkillCategories, initialExperiences } from '@modules/portfolio/data/initialData';
import { applyThemeColors, applyFontPreset, applyIconPack, persistThemeCache } from '@modules/theme/utils/themeUtils';
import {
  broadcastChange,
  subscribeToSyncEvents,
} from '@shared/services/storageSync';
import {
  decryptBackupPayload,
  encryptBackupPayload,
  isEncryptedBackupContent,
} from '@shared/utils/cryptoBackup';
import {
  fetchPortfolioSnapshot,
  checkAdminSessionApi,
  loginAdminApi,
  logoutAdminApi,
  updateCredentialsApi,
  syncProfileApi,
  syncProjectApi,
  deleteProjectApi,
  fetchMessagesApi,
  markMessageReadApi,
  submitContactMessageApi,
  deleteMessageApi,
  type AuthActionResult,
} from '@shared/services/portfolioApi';

const DATA_SEED_KEY = 'portfolio_seed_v13';

/** Normalizes extractedColors whether received as an object or a JSON string. */
function normalizeExtractedColors(raw: unknown): ProfileInfo['extractedColors'] | undefined {
  if (!raw) return undefined;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as ProfileInfo['extractedColors']) : undefined;
    } catch {
      return undefined;
    }
  }
  return typeof raw === 'object' ? (raw as ProfileInfo['extractedColors']) : undefined;
}

/** Removes any sensitive credential fields before storing or exporting client profile state. */
function stripProfileSecrets<T extends Record<string, any>>(profileObj: T): T {
  if (!profileObj || typeof profileObj !== 'object') return profileObj;
  const copy: Record<string, any> = { ...profileObj };
  delete copy.adminPassword;
  delete copy.adminPin;
  return copy as T;
}

/** Normalizes skill categories so string arrays from DB/API become { name, level } objects. */
function normalizeSkillCategories(rawCategories: any[]): SkillCategory[] {
  const defaultLevelMap = new Map<string, number>();
  initialSkillCategories.forEach(cat => {
    cat.skills.forEach(s => {
      defaultLevelMap.set(s.name.toLowerCase(), s.level);
    });
  });

  return rawCategories.map((cat) => {
    const rawSkills = Array.isArray(cat?.skills) ? cat.skills : [];
    const normalizedSkills = rawSkills.map((item: any) => {
      if (typeof item === 'string') {
        return {
          name: item,
          level: defaultLevelMap.get(item.toLowerCase()) ?? 90,
        };
      }
      if (item && typeof item === 'object') {
        const name = item.name || item.nameAr || '';
        return {
          ...item,
          name,
          level: typeof item.level === 'number' && !Number.isNaN(item.level)
            ? item.level
            : (defaultLevelMap.get(name.toLowerCase()) ?? 90),
        };
      }
      return { name: String(item ?? ''), level: 90 };
    });

    return {
      ...cat,
      skills: normalizedSkills,
    };
  });
}

interface PortfolioContextType {
  profile: ProfileInfo;
  experiences: Experience[];
  projects: Project[];
  certificates: Certificate[];
  skills: SkillCategory[];
  messages: ContactMessage[];
  lang: 'ar' | 'en';
  setLang: (lang: 'ar' | 'en') => void;
  isAdminOpen: boolean;
  setIsAdminOpen: (open: boolean) => void;
  isCVModalOpen: boolean;
  setIsCVModalOpen: (open: boolean) => void;
  isAuthenticated: boolean;
  loginWithCredentials: (username: string, password: string, rememberDevice?: boolean) => Promise<AuthActionResult>;
  unlockAdminModal: (password: string) => Promise<AuthActionResult>;
  logout: () => void;
  updateAdminCredentials: (payload: {
    currentPin: string;
    newUsername?: string;
    newPassword?: string;
    newPin?: string;
  }) => Promise<AuthActionResult>;
  updateProfile: (profile: Partial<ProfileInfo>) => Promise<{ ok: boolean; error?: string }>;
  addExperience: (exp: Experience) => void;
  updateExperience: (id: string, exp: Partial<Experience>) => void;
  deleteExperience: (id: string) => void;
  addProject: (project: Project) => void;
  updateProject: (id: string, project: Partial<Project>) => void;
  deleteProject: (id: string) => void;
  addCertificate: (cert: Certificate) => void;
  updateCertificate: (id: string, cert: Partial<Certificate>) => void;
  deleteCertificate: (id: string) => void;
  updateSkills: (skills: SkillCategory[]) => void;
  addMessage: (msg: Omit<ContactMessage, 'id' | 'createdAt' | 'read'> & { website?: string }) => Promise<void>;
  markMessageRead: (id: string) => void;
  deleteMessage: (id: string) => void;
  exportData: (passphrase?: string) => Promise<void>;
  importData: (jsonStr: string, passphrase?: string) => Promise<boolean>;
  resetToDefault: () => void;
  refreshPortfolio: () => Promise<boolean>;
  syncError: string | null;
  clearSyncError: () => void;
}

const PortfolioContext = createContext<PortfolioContextType | undefined>(undefined);

export const PortfolioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Load state from LocalStorage or fall back to defaults, and hydrate theme synchronously
  const [profile, setProfile] = useState<ProfileInfo>(() => {
    const hydrateAndReturn = (resolved: ProfileInfo): ProfileInfo => {
      applyThemeColors(resolved.extractedColors);
      applyFontPreset(resolved.fontPreset);
      applyIconPack(resolved.iconPack);
      persistThemeCache(resolved.extractedColors, resolved.fontPreset, resolved.iconPack);
      return resolved;
    };

    const isSeeded = localStorage.getItem(DATA_SEED_KEY);
    if (!isSeeded) {
      localStorage.setItem(DATA_SEED_KEY, 'true');
      localStorage.setItem('portfolio_profile', JSON.stringify(initialProfile));
      localStorage.setItem('portfolio_experiences', JSON.stringify(initialExperiences));
      localStorage.setItem('portfolio_projects', JSON.stringify(initialProjects));
      localStorage.setItem('portfolio_certificates', JSON.stringify(initialCertificates));
      localStorage.setItem('portfolio_skills', JSON.stringify(initialSkillCategories));
      return hydrateAndReturn(initialProfile);
    }

    const saved = localStorage.getItem('portfolio_profile');
    if (!saved) return hydrateAndReturn(initialProfile);
    try {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') {
        const cleanSaved = stripProfileSecrets(parsed);
        if ('adminPassword' in parsed || 'adminPin' in parsed) {
          localStorage.setItem('portfolio_profile', JSON.stringify(cleanSaved));
        }
        return hydrateAndReturn({
          ...initialProfile,
          ...cleanSaved,
          brandName: cleanSaved.brandName || initialProfile.brandName || 'Amr Kandel',
          brandNameAr: cleanSaved.brandNameAr || initialProfile.brandNameAr || 'عمرو قنديل',
          heroAvatarUrl: cleanSaved.heroAvatarUrl || initialProfile.heroAvatarUrl || '/drama_hero.png',
          aboutAvatarUrl: cleanSaved.aboutAvatarUrl || initialProfile.aboutAvatarUrl || '/about_avatar.png',
          autoExtractColors: false
        });
      }
      return hydrateAndReturn(initialProfile);
    } catch {
      return hydrateAndReturn(initialProfile);
    }
  });

  const [experiences, setExperiences] = useState<Experience[]>(() => {
    const saved = localStorage.getItem('portfolio_experiences');
    if (!saved) return initialExperiences;
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((exp: Experience) =>
          exp.id === 'mot7km-saas'
            ? {
                ...exp,
                period: 'May 2026 – Present',
                periodAr: 'مايو 2026 – حتى الآن',
                liveUrl: 'https://mot7km.store',
              }
            : exp
        );
      }
      return initialExperiences;
    } catch {
      return initialExperiences;
    }
  });

  const [projects, setProjects] = useState<Project[]>(() => {
    const saved = localStorage.getItem('portfolio_projects');
    if (!saved) return initialProjects;
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const filtered = parsed.filter(p => p.id !== 'mot7km-saas');
        return filtered.length > 0 ? filtered : initialProjects;
      }
      return initialProjects;
    } catch {
      return initialProjects;
    }
  });

  const [certificates, setCertificates] = useState<Certificate[]>(() => {
    const certsSyncKey = 'portfolio_certs_sync_2026_v1';
    if (!localStorage.getItem(certsSyncKey)) {
      localStorage.setItem(certsSyncKey, 'true');
      localStorage.setItem('portfolio_certificates', JSON.stringify(initialCertificates));
      return initialCertificates;
    }
    const saved = localStorage.getItem('portfolio_certificates');
    if (!saved) return initialCertificates;
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
      return initialCertificates;
    } catch {
      return initialCertificates;
    }
  });

  const [skills, setSkills] = useState<SkillCategory[]>(() => {
    const saved = localStorage.getItem('portfolio_skills');
    if (!saved) return initialSkillCategories;
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return normalizeSkillCategories(parsed);
      }
      return initialSkillCategories;
    } catch {
      return initialSkillCategories;
    }
  });

  const [messages, setMessages] = useState<ContactMessage[]>([]);

  const [lang, setLang] = useState<'ar' | 'en'>(() => {
    const saved = localStorage.getItem('portfolio_lang');
    return (saved === 'ar' || saved === 'en') ? saved : 'en';
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('portfolio_lang', lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isCVModalOpen, setIsCVModalOpen] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const clearSyncError = useCallback(() => setSyncError(null), []);
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return (
      sessionStorage.getItem('portfolio_admin_auth') === 'true' ||
      localStorage.getItem('portfolio_admin_remember_auth') === 'true'
    );
  });

  // Remove any legacy insecure plaintext messages cache from localStorage
  useEffect(() => {
    localStorage.removeItem('portfolio_messages');
  }, []);

  // Cross-tab synchronization: Any change in Admin tab immediately reflects in Portfolio tab
  useEffect(() => {
    const unsubscribe = subscribeToSyncEvents(({ type, payload }) => {
      if (!payload) return;
      if (type === 'UPDATE_PROFILE') setProfile(payload as ProfileInfo);
      if (type === 'UPDATE_EXPERIENCES') setExperiences(payload as Experience[]);
      if (type === 'UPDATE_PROJECTS') setProjects(payload as Project[]);
      if (type === 'UPDATE_CERTS') setCertificates(payload as Certificate[]);
      if (type === 'UPDATE_SKILLS') setSkills(payload as SkillCategory[]);
    });

    const onStorage = (e: StorageEvent) => {
      if (!e.newValue) return;
      try {
        if (e.key === 'portfolio_profile') setProfile(JSON.parse(e.newValue));
        if (e.key === 'portfolio_experiences') setExperiences(JSON.parse(e.newValue));
        if (e.key === 'portfolio_projects') setProjects(JSON.parse(e.newValue));
        if (e.key === 'portfolio_certificates') setCertificates(JSON.parse(e.newValue));
        if (e.key === 'portfolio_skills') setSkills(JSON.parse(e.newValue));
      } catch {
        // ignore
      }
    };

    window.addEventListener('storage', onStorage);
    return () => {
      unsubscribe();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  // Fetch live portfolio data from backend and sync cookie-backed admin session
  const refreshPortfolio = useCallback(async (): Promise<boolean> => {
    try {
      const [data, sessionCheck] = await Promise.all([
        fetchPortfolioSnapshot(),
        checkAdminSessionApi(),
      ]);

      if (sessionCheck.authenticated) {
        setIsAuthenticated(true);
        sessionStorage.setItem('portfolio_admin_auth', 'true');
        if (sessionCheck.sessionId) {
          localStorage.setItem('portfolio_admin_session_id', sessionCheck.sessionId);
        }
        const liveMessages = await fetchMessagesApi();
        if (Array.isArray(liveMessages)) {
          setMessages(liveMessages);
        }
      } else if (data !== null) {
        // Server responded cleanly and rejected any local cookie/flag tampering
        setIsAuthenticated(false);
        setMessages([]);
        sessionStorage.removeItem('portfolio_admin_auth');
        localStorage.removeItem('portfolio_admin_remember_auth');
        localStorage.removeItem('portfolio_admin_session_id');
      }

      if (!data) return false;

      if (data.profile) {
        setProfile(prev => {
          const cleanIncoming = stripProfileSecrets(data.profile);
          const incomingColors = normalizeExtractedColors(cleanIncoming.extractedColors);
          const merged = stripProfileSecrets({
            ...prev,
            ...cleanIncoming,
            ...(sessionCheck.username ? { adminUsername: sessionCheck.username } : {}),
            extractedColors: incomingColors ?? prev.extractedColors,
            fontPreset: cleanIncoming.fontPreset ?? prev.fontPreset,
            iconPack: cleanIncoming.iconPack ?? prev.iconPack,
            availabilityIcon: cleanIncoming.availabilityIcon ?? prev.availabilityIcon ?? 'auto',
            yearsOfExperience: cleanIncoming.yearsOfExperience ?? prev.yearsOfExperience ?? 1,
            brandName: cleanIncoming.brandName || initialProfile.brandName || 'Amr Kandel',
            brandNameAr: cleanIncoming.brandNameAr || initialProfile.brandNameAr || 'عمرو قنديل',
          });
          localStorage.setItem('portfolio_profile', JSON.stringify(merged));
          persistThemeCache(merged.extractedColors, merged.fontPreset, merged.iconPack);
          return merged;
        });
      }
      if (Array.isArray(data.projects) && data.projects.length > 0) {
        const cleanProjects = data.projects.filter((p: Project) => p.id !== 'mot7km-saas');
        setProjects(cleanProjects);
        localStorage.setItem('portfolio_projects', JSON.stringify(cleanProjects));
      }
      if (Array.isArray(data.certificates) && data.certificates.length > 0) {
        setCertificates(data.certificates);
        localStorage.setItem('portfolio_certificates', JSON.stringify(data.certificates));
      }
      if (Array.isArray(data.skills) && data.skills.length > 0) {
        const normalizedSkills = normalizeSkillCategories(data.skills);
        setSkills(normalizedSkills);
        localStorage.setItem('portfolio_skills', JSON.stringify(normalizedSkills));
      }
      return true;
    } catch (err: any) {
      console.log('Local/fallback mode active:', err?.message || err);
      return false;
    }
  }, []);

  useEffect(() => {
    void refreshPortfolio();
  }, [refreshPortfolio]);

  // Sync to localStorage (without credentials) & apply dynamic theme variables, fonts & icon pack globally
  useEffect(() => {
    try {
      localStorage.setItem('portfolio_profile', JSON.stringify(stripProfileSecrets(profile)));
    } catch (err) {
      console.warn('localStorage quota warning while syncing profile:', err);
    }
    applyThemeColors(profile.extractedColors);
    applyFontPreset(profile.fontPreset);
    applyIconPack(profile.iconPack);
    persistThemeCache(profile.extractedColors, profile.fontPreset, profile.iconPack);
  }, [profile]);

  // Live-sync profile & theme changes across tabs (e.g. /admin.html -> /)
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'portfolio_profile' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === 'object') {
            setProfile(parsed);
            applyThemeColors(parsed.extractedColors);
            applyFontPreset(parsed.fontPreset);
            applyIconPack(parsed.iconPack);
          }
        } catch {
          // ignore malformed storage payload
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    localStorage.setItem('portfolio_experiences', JSON.stringify(experiences));
  }, [experiences]);

  useEffect(() => {
    localStorage.setItem('portfolio_projects', JSON.stringify(projects));
  }, [projects]);

  useEffect(() => {
    localStorage.setItem('portfolio_certificates', JSON.stringify(certificates));
  }, [certificates]);

  useEffect(() => {
    localStorage.setItem('portfolio_skills', JSON.stringify(skills));
  }, [skills]);

  // Server-backed Auth methods (credentials are never verified or stored in the client)
  const applyAuthSessionLocally = useCallback((rememberDevice: boolean, username?: string, sessionId?: string) => {
    sessionStorage.setItem('portfolio_admin_auth', 'true');
    if (rememberDevice) {
      localStorage.setItem('portfolio_admin_remember_auth', 'true');
    } else {
      localStorage.removeItem('portfolio_admin_remember_auth');
    }
    if (sessionId) {
      localStorage.setItem('portfolio_admin_session_id', sessionId);
    }
    if (username) {
      setProfile((prev) => ({ ...prev, adminUsername: username }));
    }
    setIsAuthenticated(true);
    void fetchMessagesApi().then((rows) => {
      if (Array.isArray(rows)) setMessages(rows);
    });
  }, []);

  const loginWithCredentials = useCallback(async (
    username: string,
    password: string,
    rememberDevice = false
  ): Promise<AuthActionResult> => {
    const result = await loginAdminApi({
      username: username.trim(),
      password,
      rememberDevice,
      mode: 'credentials',
    });
    if (result.ok) {
      applyAuthSessionLocally(rememberDevice, result.username, result.sessionId);
    }
    return result;
  }, [applyAuthSessionLocally]);

  const unlockAdminModal = useCallback(async (password: string): Promise<AuthActionResult> => {
    const result = await loginAdminApi({
      password,
      rememberDevice: false,
      mode: 'pin_or_password',
    });
    if (result.ok) {
      applyAuthSessionLocally(false, result.username, result.sessionId);
    }
    return result;
  }, [applyAuthSessionLocally]);

  const logout = useCallback(() => {
    void logoutAdminApi();
    localStorage.removeItem('portfolio_admin_session_id');
    sessionStorage.removeItem('portfolio_admin_auth');
    localStorage.removeItem('portfolio_admin_remember_auth');
    localStorage.removeItem('portfolio_messages');
    setMessages([]);
    setIsAuthenticated(false);
    setIsAdminOpen(false);
  }, []);

  const updateAdminCredentials = useCallback(async (payload: {
    currentPin: string;
    newUsername?: string;
    newPassword?: string;
    newPin?: string;
  }): Promise<AuthActionResult> => {
    const result = await updateCredentialsApi(payload);
    if (result.ok && result.username) {
      setProfile((prev) => {
        const next = stripProfileSecrets({ ...prev, adminUsername: result.username });
        localStorage.setItem('portfolio_profile', JSON.stringify(next));
        broadcastChange('UPDATE_PROFILE', next);
        return next;
      });
    }
    return result;
  }, []);

  const updateProfile = async (updated: Partial<ProfileInfo>): Promise<{ ok: boolean; error?: string }> => {
    let nextProfileSnapshot: ProfileInfo | null = null;
    setProfile(prev => {
      const nextProfile = stripProfileSecrets({ ...prev, ...updated });
      nextProfileSnapshot = nextProfile;
      try {
        localStorage.setItem('portfolio_profile', JSON.stringify(nextProfile));
      } catch (err) {
        console.warn('localStorage quota warning:', err);
      }
      applyThemeColors(nextProfile.extractedColors);
      applyFontPreset(nextProfile.fontPreset);
      applyIconPack(nextProfile.iconPack);
      persistThemeCache(nextProfile.extractedColors, nextProfile.fontPreset, nextProfile.iconPack);
      broadcastChange('UPDATE_PROFILE', nextProfile);
      return nextProfile;
    });

    // Only send the changed fields (smaller payload, prevents overwriting unrelated concurrent edits)
    const payloadToSync = stripProfileSecrets(updated && Object.keys(updated).length > 0 ? updated : (nextProfileSnapshot || {}));
    const result = await syncProfileApi(payloadToSync);
    if (!result.ok) {
      console.error('Supabase profile sync failed:', result.error);
      setSyncError(result.error || 'تعذر حفظ التعديلات على السيرفر — التغيير محفوظ محلياً فقط ولن يظهر للزوار.');
    } else {
      setSyncError(null);
    }
    return { ok: result.ok, error: result.error };
  };

  const addExperience = (exp: Experience) => {
    setExperiences(prev => {
      const next = [exp, ...prev];
      localStorage.setItem('portfolio_experiences', JSON.stringify(next));
      broadcastChange('UPDATE_EXPERIENCES', next);
      return next;
    });
  };

  const updateExperience = (id: string, updated: Partial<Experience>) => {
    setExperiences(prev => {
      const next = prev.map(e => e.id === id ? { ...e, ...updated } : e);
      localStorage.setItem('portfolio_experiences', JSON.stringify(next));
      broadcastChange('UPDATE_EXPERIENCES', next);
      return next;
    });
  };

  const deleteExperience = (id: string) => {
    setExperiences(prev => {
      const next = prev.filter(e => e.id !== id);
      localStorage.setItem('portfolio_experiences', JSON.stringify(next));
      broadcastChange('UPDATE_EXPERIENCES', next);
      return next;
    });
  };

  const addProject = (project: Project) => {
    setProjects(prev => {
      const next = [project, ...prev];
      localStorage.setItem('portfolio_projects', JSON.stringify(next));
      broadcastChange('UPDATE_PROJECTS', next);
      syncProjectApi(project).catch(e => console.error('Supabase project sync error:', e));
      return next;
    });
  };

  const updateProject = (id: string, updated: Partial<Project>) => {
    setProjects(prev => {
      const nextProjects = prev.map(p => p.id === id ? { ...p, ...updated } : p);
      localStorage.setItem('portfolio_projects', JSON.stringify(nextProjects));
      broadcastChange('UPDATE_PROJECTS', nextProjects);
      const target = nextProjects.find(p => p.id === id);
      if (target) {
        syncProjectApi(target).catch(e => console.error('Supabase project update error:', e));
      }
      return nextProjects;
    });
  };

  const deleteProject = (id: string) => {
    setProjects(prev => {
      const next = prev.filter(p => p.id !== id);
      localStorage.setItem('portfolio_projects', JSON.stringify(next));
      broadcastChange('UPDATE_PROJECTS', next);
      deleteProjectApi(id).catch(e => console.error('Supabase project delete error:', e));
      return next;
    });
  };

  const addCertificate = (cert: Certificate) => {
    setCertificates(prev => {
      const next = [cert, ...prev];
      localStorage.setItem('portfolio_certificates', JSON.stringify(next));
      broadcastChange('UPDATE_CERTS', next);
      return next;
    });
  };

  const updateCertificate = (id: string, updated: Partial<Certificate>) => {
    setCertificates(prev => {
      const next = prev.map(c => c.id === id ? { ...c, ...updated } : c);
      localStorage.setItem('portfolio_certificates', JSON.stringify(next));
      broadcastChange('UPDATE_CERTS', next);
      return next;
    });
  };

  const deleteCertificate = (id: string) => {
    setCertificates(prev => {
      const next = prev.filter(c => c.id !== id);
      localStorage.setItem('portfolio_certificates', JSON.stringify(next));
      broadcastChange('UPDATE_CERTS', next);
      return next;
    });
  };

  const updateSkills = (newSkills: SkillCategory[]) => {
    setSkills(newSkills);
    localStorage.setItem('portfolio_skills', JSON.stringify(newSkills));
    broadcastChange('UPDATE_SKILLS', newSkills);
  };

  const lastSubmittedRef = React.useRef<{ signature: string; at: number } | null>(null);

  const addMessage = async (msg: Omit<ContactMessage, 'id' | 'createdAt' | 'read'> & { website?: string }) => {
    const { website, ...cleanMsg } = msg;
    const signature = `${cleanMsg.email.trim().toLowerCase()}|${cleanMsg.subject.trim()}|${cleanMsg.message.trim()}`;
    const now = Date.now();
    if (lastSubmittedRef.current && lastSubmittedRef.current.signature === signature && now - lastSubmittedRef.current.at < 120_000) {
      return;
    }
    lastSubmittedRef.current = { signature, at: now };

    const newMessage: ContactMessage = {
      ...cleanMsg,
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      read: false
    };
    setMessages(prev => [newMessage, ...prev]);
    try {
      await submitContactMessageApi({ ...newMessage, website });
    } catch (e) {
      console.error('Supabase message error:', e);
    }
  };

  const markMessageRead = (id: string) => {
    setMessages(prev => prev.map(m => m.id === id ? { ...m, read: true } : m));
    markMessageReadApi(id).catch(e => console.error('Supabase mark read error:', e));
  };

  const deleteMessage = (id: string) => {
    setMessages(prev => prev.filter(m => m.id !== id));
    deleteMessageApi(id).catch(e => console.error('Supabase delete message error:', e));
  };

  const exportData = async (passphrase?: string) => {
    const safeProfile = stripProfileSecrets(profile);
    delete (safeProfile as Record<string, any>).adminUsername;

    const data = {
      profile: safeProfile,
      experiences,
      projects,
      certificates,
      skills,
      messages,
      exportedAt: new Date().toISOString(),
      version: '2.0-secure'
    };

    const cleanPass = (passphrase || '').trim();
    const isEncrypted = cleanPass.length > 0;
    const content = isEncrypted
      ? await encryptBackupPayload(data, cleanPass)
      : JSON.stringify(data, null, 2);

    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const dateStr = new Date().toISOString().split('T')[0];
    a.download = isEncrypted
      ? `portfolio-backup-${dateStr}.enc.json`
      : `portfolio-backup-${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importData = async (jsonStr: string, passphrase?: string): Promise<boolean> => {
    try {
      const rawJson = isEncryptedBackupContent(jsonStr)
        ? await decryptBackupPayload(jsonStr, (passphrase || '').trim())
        : jsonStr;

      const data = JSON.parse(rawJson);
      if (data.profile) updateProfile(stripProfileSecrets(data.profile));
      if (data.experiences) {
        setExperiences(data.experiences);
        localStorage.setItem('portfolio_experiences', JSON.stringify(data.experiences));
        broadcastChange('UPDATE_EXPERIENCES', data.experiences);
      }
      if (data.projects) {
        setProjects(data.projects);
        localStorage.setItem('portfolio_projects', JSON.stringify(data.projects));
        broadcastChange('UPDATE_PROJECTS', data.projects);
      }
      if (data.certificates) {
        setCertificates(data.certificates);
        localStorage.setItem('portfolio_certificates', JSON.stringify(data.certificates));
        broadcastChange('UPDATE_CERTS', data.certificates);
      }
      if (data.skills) {
        setSkills(data.skills);
        localStorage.setItem('portfolio_skills', JSON.stringify(data.skills));
        broadcastChange('UPDATE_SKILLS', data.skills);
      }
      if (data.messages) setMessages(data.messages);
      return true;
    } catch {
      return false;
    }
  };

  const resetToDefault = () => {
    setProfile(initialProfile);
    setExperiences(initialExperiences);
    setProjects(initialProjects);
    setCertificates(initialCertificates);
    setSkills(initialSkillCategories);
    setMessages([]);
    localStorage.clear();
    applyThemeColors(undefined);
    applyFontPreset(undefined);
    applyIconPack(undefined);
    persistThemeCache(undefined, undefined, undefined);
    broadcastChange('UPDATE_PROFILE', initialProfile);
    broadcastChange('UPDATE_EXPERIENCES', initialExperiences);
    broadcastChange('UPDATE_PROJECTS', initialProjects);
    broadcastChange('UPDATE_CERTS', initialCertificates);
    broadcastChange('UPDATE_SKILLS', initialSkillCategories);
  };

  return (
    <PortfolioContext.Provider
      value={{
        profile,
        experiences,
        projects,
        certificates,
        skills,
        messages,
        lang,
        setLang,
        isAdminOpen,
        setIsAdminOpen,
        isCVModalOpen,
        setIsCVModalOpen,
        isAuthenticated,
        loginWithCredentials,
        unlockAdminModal,
        logout,
        updateAdminCredentials,
        updateProfile,
        addExperience,
        updateExperience,
        deleteExperience,
        addProject,
        updateProject,
        deleteProject,
        addCertificate,
        updateCertificate,
        deleteCertificate,
        updateSkills,
        addMessage,
        markMessageRead,
        deleteMessage,
        exportData,
        importData,
        resetToDefault,
        refreshPortfolio,
        syncError,
        clearSyncError,
      }}
    >
      {children}
    </PortfolioContext.Provider>
  );
};

export const usePortfolio = () => {
  const context = useContext(PortfolioContext);
  if (!context) {
    throw new Error('usePortfolio must be used within a PortfolioProvider');
  }
  return context;
};
