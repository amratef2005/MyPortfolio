import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Save,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { usePortfolio } from '@/app/providers/PortfolioContext';
import type { RequestConfirmFn } from '../types';

interface SecurityTabProps {
  requestConfirm: RequestConfirmFn;
}

interface SecretInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  visible?: boolean;
  onToggleVisibility?: () => void;
  toggleLabelShow?: string;
  toggleLabelHide?: string;
}

/** Shared password/PIN input with an aligned Eye/EyeOff visibility toggle button. */
const SecretInput: React.FC<SecretInputProps> = ({
  visible,
  onToggleVisibility,
  toggleLabelShow = 'إظهار',
  toggleLabelHide = 'إخفاء',
  className = '',
  ...inputProps
}) => {
  const [internalVisible, setInternalVisible] = useState(false);
  const isShown = visible ?? internalVisible;
  const handleToggle = onToggleVisibility ?? (() => setInternalVisible((prev) => !prev));

  return (
    <div className="relative">
      <input
        {...inputProps}
        type={isShown ? 'text' : 'password'}
        dir="ltr"
        className={`w-full pl-4 pr-12 py-2.5 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm font-mono outline-none focus:border-theme-primary ${className}`}
      />
      <button
        type="button"
        onClick={handleToggle}
        aria-label={isShown ? toggleLabelHide : toggleLabelShow}
        title={isShown ? toggleLabelHide : toggleLabelShow}
        className="absolute top-1/2 -translate-y-1/2 right-3 p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
      >
        {isShown ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
};

export const SecurityTab: React.FC<SecurityTabProps> = ({ requestConfirm }) => {
  const { profile, updateAdminCredentials } = usePortfolio();

  const [newUsername, setNewUsername] = useState(profile.adminUsername || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [verificationPin, setVerificationPin] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showVerificationPin, setShowVerificationPin] = useState(false);
  const [securitySuccess, setSecuritySuccess] = useState('');
  const [securityError, setSecurityError] = useState('');

  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [pinSuccess, setPinSuccess] = useState('');
  const [pinError, setPinError] = useState('');

  useEffect(() => {
    if (profile.adminUsername) {
      setNewUsername(profile.adminUsername);
    }
  }, [profile.adminUsername]);

  const handleSecurityUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    setSecuritySuccess('');
    setSecurityError('');

    if (!verificationPin.trim()) {
      setSecurityError('يرجى إدخال الرمز التأكيدي (Security PIN) أولاً للمتابعة.');
      return;
    }

    if (!newUsername.trim() || newUsername.trim().length < 3) {
      setSecurityError('اسم المستخدم يجب أن لا يقل عن 3 أحرف.');
      return;
    }

    if (newPassword && newPassword.trim().length < 8) {
      setSecurityError('كلمة المرور الجديدة يجب أن لا تقل عن 8 أحرف.');
      return;
    }

    if (newPassword && newPassword !== confirmPassword) {
      setSecurityError('كلمة المرور وتأكيد كلمة المرور غير متطابقين');
      return;
    }

    const cleanUsername = newUsername.trim();
    const cleanPin = verificationPin.trim();
    const nextPassword = newPassword.trim() ? newPassword : undefined;

    requestConfirm({
      variant: 'edit',
      title: 'تأكيد تعديل بيانات الدخول',
      description: `سيتم التحقق من الرمز التأكيدي على الخادم وحفظ اسم المستخدم (${cleanUsername})${nextPassword ? ' وتشفير كلمة المرور الجديدة' : ''}.`,
      confirmLabel: 'تأكيد التحديث',
      onConfirm: () => {
        void (async () => {
          const result = await updateAdminCredentials({
            currentPin: cleanPin,
            newUsername: cleanUsername,
            newPassword: nextPassword,
          });
          if (!result.ok) {
            setSecurityError(result.error || 'فشل تحديث بيانات الدخول.');
            return;
          }
          setSecuritySuccess(result.message || 'تم التحقق وتحديث بيانات الدخول وتجزئتها بأمان!');
          setNewPassword('');
          setConfirmPassword('');
          setVerificationPin('');
          setShowNewPassword(false);
          setShowConfirmPassword(false);
          setShowVerificationPin(false);
        })();
      },
    });
  };

  const handlePinUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    setPinSuccess('');
    setPinError('');

    if (!currentPinInput.trim()) {
      setPinError('يرجى إدخال الرمز التأكيدي الحالي.');
      return;
    }

    if (newPinInput.trim().length < 4) {
      setPinError('يجب أن يكون الرمز التأكيدي الجديد 4 أرقام أو أحرف على الأقل.');
      return;
    }

    if (newPinInput.trim() !== confirmPinInput.trim()) {
      setPinError('الرمز التأكيدي الجديد وتأكيده غير متطابقين.');
      return;
    }

    const currPin = currentPinInput.trim();
    const nextPin = newPinInput.trim();
    requestConfirm({
      variant: 'edit',
      title: 'تأكيد تغيير الرمز التأكيدي',
      description: 'سيتم التحقق من الرمز الحالي على الخادم وحفظ الرمز الجديد مجزأً بـ scrypt.',
      confirmLabel: 'تأكيد تغيير الرمز',
      onConfirm: () => {
        void (async () => {
          const result = await updateAdminCredentials({
            currentPin: currPin,
            newPin: nextPin,
          });
          if (!result.ok) {
            setPinError(result.error || 'الرمز التأكيدي الحالي غير صحيح.');
            return;
          }
          setPinSuccess(result.message || 'تم تحديث الرمز التأكيدي (Security PIN) بنجاح!');
          setCurrentPinInput('');
          setNewPinInput('');
          setConfirmPinInput('');
        })();
      },
    });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* 1. CREDENTIALS UPDATE CARD */}
      <div className="p-4 sm:p-6 md:p-8 rounded-2xl quantix-card space-y-5 sm:space-y-6 shadow-xl min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]/80">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-theme-primary" />
              <span>تأكيد اليوزر والباسورد (بيانات الدخول)</span>
            </h2>
            <p className="text-xs text-slate-400 font-mono mt-1">
              تغيير وتأكيد اسم المستخدم وكلمة المرور مع التحقق الإلزامي بالرمز التأكيدي
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-theme-primary/15 text-theme-primary border border-theme-primary/30 text-[11px] font-bold font-mono flex items-center gap-1.5 self-start sm:self-center">
            <ShieldCheck className="w-3.5 h-3.5 text-theme-primary" />
            محمي بالرمز التأكيدي
          </span>
        </div>

        {securitySuccess && (
          <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{securitySuccess}</span>
          </div>
        )}

        {securityError && (
          <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{securityError}</span>
          </div>
        )}

        <form method="post" autoComplete="on" onSubmit={handleSecurityUpdate} className="space-y-4 max-w-lg">
          <div>
            <label htmlFor="security-username" className="block text-xs font-mono text-slate-300 mb-1.5 font-semibold">
              اسم المستخدم (Username)
            </label>
            <input
              id="security-username"
              name="username"
              type="text"
              dir="ltr"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm font-mono outline-none focus:border-theme-primary"
              required
            />
          </div>

          <div>
            <label htmlFor="security-new-password" className="block text-xs font-mono text-slate-300 mb-1.5 font-semibold">
              كلمة المرور الجديدة (New Password)
            </label>
            <SecretInput
              id="security-new-password"
              name="new-password"
              visible={showNewPassword}
              onToggleVisibility={() => setShowNewPassword((prev) => !prev)}
              toggleLabelShow="إظهار كلمة المرور الجديدة"
              toggleLabelHide="إخفاء كلمة المرور الجديدة"
              autoComplete="new-password"
              autoCapitalize="none"
              autoCorrect="off"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setSecurityError('');
              }}
              placeholder="اتركها فارغة للاحتفاظ بكلمة المرور الحالية"
            />
          </div>

          <div>
            <label htmlFor="security-confirm-password" className="block text-xs font-mono text-slate-300 mb-1.5 font-semibold">
              تأكيد كلمة المرور الجديدة (Confirm Password)
            </label>
            <SecretInput
              id="security-confirm-password"
              name="confirm-password"
              visible={showConfirmPassword}
              onToggleVisibility={() => setShowConfirmPassword((prev) => !prev)}
              toggleLabelShow="إظهار تأكيد كلمة المرور"
              toggleLabelHide="إخفاء تأكيد كلمة المرور"
              autoComplete="new-password"
              autoCapitalize="none"
              autoCorrect="off"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setSecurityError('');
              }}
              placeholder="أعد إدخال كلمة المرور للتأكيد"
            />
          </div>

          <div className="p-4 rounded-2xl bg-theme-primary/[0.06] border border-theme-primary/30 space-y-2">
            <label htmlFor="security-verification-pin" className="block text-xs font-mono text-theme-primary font-bold">
              الرمز التأكيدي (Security PIN) *
            </label>
            <SecretInput
              id="security-verification-pin"
              name="verification-pin"
              visible={showVerificationPin}
              onToggleVisibility={() => setShowVerificationPin((prev) => !prev)}
              toggleLabelShow="إظهار الرمز"
              toggleLabelHide="إخفاء الرمز"
              inputMode="numeric"
              autoComplete="off"
              value={verificationPin}
              onChange={(e) => {
                setVerificationPin(e.target.value);
                setSecurityError('');
              }}
              placeholder="أدخل الرمز التأكيدي للمتابعة"
              className="!bg-[#08090C] !border-theme-primary/30"
              required
            />
            <p className="text-[11px] text-slate-400">
              مطلوب إدخال الرمز التأكيدي قبل حفظ أي تغيير على اسم المستخدم أو كلمة المرور.
            </p>
          </div>

          <button
            type="submit"
            className="px-6 py-3 rounded-xl bg-theme-primary hover:bg-theme-primary text-white font-bold text-xs flex items-center gap-2 shadow-[0_0_15px_rgba(var(--theme-primary-rgb),0.3)] transition-all cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>حفظ وتأكيد بيانات الدخول</span>
          </button>
        </form>
      </div>

      {/* 2. MANAGE / CHANGE SECURITY PIN */}
      <div className="p-4 sm:p-6 md:p-8 rounded-2xl quantix-card space-y-5 shadow-xl min-w-0">
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/[0.08]/80">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-theme-secondary" />
              <span>تغيير الرمز التأكيدي (Security PIN)</span>
            </h3>
            <p className="text-xs text-slate-400 font-mono mt-1">
              تحديث رمز الأمان المستخدم لتأكيد تغييرات بيانات الدخول
            </p>
          </div>
        </div>

        {pinSuccess && (
          <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{pinSuccess}</span>
          </div>
        )}

        {pinError && (
          <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{pinError}</span>
          </div>
        )}

        <form onSubmit={handlePinUpdate} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="pin-current" className="block text-xs font-mono text-slate-300 mb-1.5">
              الرمز الحالي *
            </label>
            <SecretInput
              id="pin-current"
              inputMode="numeric"
              autoComplete="off"
              value={currentPinInput}
              onChange={(e) => setCurrentPinInput(e.target.value)}
              placeholder="••••"
              toggleLabelShow="إظهار الرمز الحالي"
              toggleLabelHide="إخفاء الرمز الحالي"
              required
            />
          </div>
          <div>
            <label htmlFor="pin-new" className="block text-xs font-mono text-slate-300 mb-1.5">
              الرمز الجديد *
            </label>
            <SecretInput
              id="pin-new"
              inputMode="numeric"
              autoComplete="off"
              value={newPinInput}
              onChange={(e) => setNewPinInput(e.target.value)}
              placeholder="••••"
              toggleLabelShow="إظهار الرمز الجديد"
              toggleLabelHide="إخفاء الرمز الجديد"
              required
            />
          </div>
          <div>
            <label htmlFor="pin-confirm" className="block text-xs font-mono text-slate-300 mb-1.5">
              تأكيد الرمز الجديد *
            </label>
            <SecretInput
              id="pin-confirm"
              inputMode="numeric"
              autoComplete="off"
              value={confirmPinInput}
              onChange={(e) => setConfirmPinInput(e.target.value)}
              placeholder="••••"
              toggleLabelShow="إظهار تأكيد الرمز"
              toggleLabelHide="إخفاء تأكيد الرمز"
              required
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-white/[0.06] hover:bg-theme-primary border border-white/10 hover:border-transparent text-white font-bold text-xs flex items-center gap-2 transition-all cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>حفظ الرمز التأكيدي الجديد</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
