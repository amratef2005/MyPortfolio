import React, { useState } from 'react';
import { Download, Eye, EyeOff, Lock, RefreshCw, RotateCcw, ShieldCheck, Upload } from 'lucide-react';
import { usePortfolio } from '@/app/providers/PortfolioContext';
import { isEncryptedBackupContent } from '@shared/utils/cryptoBackup';
import type { RequestConfirmFn } from '../types';

interface BackupTabProps {
  requestConfirm: RequestConfirmFn;
  onSaved?: () => void;
  onHardReload?: () => Promise<void>;
}

export const BackupTab: React.FC<BackupTabProps> = ({ requestConfirm, onSaved, onHardReload }) => {
  const { exportData, importData, resetToDefault } = usePortfolio();

  const [exportPassphrase, setExportPassphrase] = useState('');
  const [showExportKey, setShowExportKey] = useState(false);
  const [importPassphrase, setImportPassphrase] = useState('');
  const [showImportKey, setShowImportKey] = useState(false);
  const [backupError, setBackupError] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async (encrypted: boolean) => {
    setBackupError('');
    if (encrypted && exportPassphrase.trim().length < 6) {
      setBackupError('يرجى إدخال كلمة مرور تشفير لا تقل عن 6 أحرف لتصدير نسخة مشفرة.');
      return;
    }
    setIsExporting(true);
    try {
      await exportData(encrypted ? exportPassphrase.trim() : undefined);
      if (encrypted) {
        setExportPassphrase('');
      }
    } catch {
      setBackupError('تعذر تشفير النسخة الاحتياطية في هذا المتصفح.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">النسخ الاحتياطي المشفر والاستعادة</h2>
        <p className="text-xs text-slate-400 font-mono mt-0.5">
          تصدير واستيراد بيانات البرتفوليو بتشفير AES-256-GCM مع استبعاد بيانات الدخول تلقائياً
        </p>
      </div>

      {backupError && (
        <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs font-medium">
          {backupError}
        </div>
      )}

      {onHardReload && (
        <div className="p-5 sm:p-6 quantix-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-white text-sm">تحديث وإعادة تحميل التطبيق (Clear App Cache)</h3>
            <p className="text-xs text-slate-400 mt-1">
              يمسح الكاش المؤقت للواجهة ويجلب أحدث إصدار فوراً مع بقاء الجلسة مفتوحة.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onHardReload()}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-theme-primary/15 hover:bg-theme-primary/25 border border-theme-primary/35 text-theme-primary font-bold text-xs cursor-pointer shrink-0 transition-all active:scale-95"
          >
            <RefreshCw className="w-4 h-4" />
            <span>إعادة تحميل التطبيق</span>
          </button>
        </div>
      )}

      <div className="p-6 quantix-card space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="font-bold text-white text-sm flex items-center gap-2">
            <Lock className="w-4 h-4 text-theme-primary" />
            <span>تصدير نسخة احتياطية مشفرة (AES-256-GCM):</span>
          </h3>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[11px] font-mono">
            <ShieldCheck className="w-3.5 h-3.5" />
            PBKDF2 + AES-GCM
          </span>
        </div>
        <p className="text-xs text-slate-400">
          تُستبعد كلمات المرور والـ PIN تلقائياً من النسخة الاحتياطية لحماية حسابك.
        </p>

        <div className="max-w-md space-y-2">
          <label htmlFor="backup-export-pass" className="block text-xs font-mono text-slate-300">
            كلمة مرور تشفير النسخة الاحتياطية (موصى به)
          </label>
          <div className="relative">
            <input
              id="backup-export-pass"
              type={showExportKey ? 'text' : 'password'}
              dir="ltr"
              value={exportPassphrase}
              onChange={(e) => {
                setExportPassphrase(e.target.value);
                setBackupError('');
              }}
              placeholder="أدخل مفتاح التشفير (6 أحرف فأكثر)"
              className="w-full pl-4 pr-11 py-2.5 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm font-mono outline-none focus:border-theme-primary"
            />
            <button
              type="button"
              onClick={() => setShowExportKey((v) => !v)}
              aria-label={showExportKey ? 'إخفاء' : 'إظهار'}
              className="absolute top-1/2 -translate-y-1/2 right-3 p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              {showExportKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleExport(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-theme-primary hover:brightness-110 text-white font-bold text-xs cursor-pointer shadow-md disabled:opacity-60"
          >
            <Lock className="w-4 h-4" />
            <span>تصدير نسخة مشفرة (.enc.json)</span>
          </button>

          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleExport(false)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 text-slate-200 font-bold text-xs cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>تصدير JSON غير مشفر</span>
          </button>
        </div>
      </div>

      <div className="p-6 quantix-card space-y-4">
        <h3 className="font-bold text-white text-sm flex items-center gap-2">
          <Upload className="w-4 h-4 text-theme-secondary" />
          <span>استيراد بيانات من ملف JSON أو ملف مشفر (.enc.json):</span>
        </h3>

        <div className="max-w-md space-y-2">
          <label htmlFor="backup-import-pass" className="block text-xs font-mono text-slate-300">
            كلمة مرور فك التشفير (مطلوبة فقط للملفات المشفرة .enc.json)
          </label>
          <div className="relative">
            <input
              id="backup-import-pass"
              type={showImportKey ? 'text' : 'password'}
              dir="ltr"
              value={importPassphrase}
              onChange={(e) => {
                setImportPassphrase(e.target.value);
                setBackupError('');
              }}
              placeholder="كلمة مرور فك التشفير (إن وجدت)"
              className="w-full pl-4 pr-11 py-2.5 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm font-mono outline-none focus:border-theme-primary"
            />
            <button
              type="button"
              onClick={() => setShowImportKey((v) => !v)}
              aria-label={showImportKey ? 'إخفاء' : 'إظهار'}
              className="absolute top-1/2 -translate-y-1/2 right-3 p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              {showImportKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <input
          type="file"
          accept=".json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setBackupError('');
            const reader = new FileReader();
            reader.onload = (event) => {
              const content = event.target?.result as string;
              if (!content) return;
              const encryptedFile = isEncryptedBackupContent(content);
              if (encryptedFile && !importPassphrase.trim()) {
                setBackupError('هذا الملف مشفر (.enc.json). يرجى إدخال كلمة مرور فك التشفير أعلاه أولاً ثم اختيار الملف.');
                return;
              }
              requestConfirm({
                variant: 'edit',
                title: 'تأكيد استيراد النسخة الاحتياطية',
                description: encryptedFile
                  ? 'سيتم فك تشفير النسخة الاحتياطية واستبدال بيانات البورتفوليو الحالية بمحتواها.'
                  : 'سيتم استبدال بيانات البورتفوليو الحالية بمحتوى ملف JSON المختار.',
                confirmLabel: 'تأكيد الاستيراد',
                onConfirm: () => {
                  void (async () => {
                    const ok = await importData(content, importPassphrase.trim());
                    if (!ok) {
                      setBackupError('فشل الاستيراد: كلمة مرور فك التشفير غير صحيحة أو الملف تالف.');
                    } else {
                      setImportPassphrase('');
                      onSaved?.();
                    }
                  })();
                },
              });
            };
            reader.readAsText(file);
            e.target.value = '';
          }}
          className="text-xs text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#14151B] file:text-slate-200 hover:file:bg-slate-700"
        />
      </div>

      <div className="p-6 rounded-2xl bg-red-950/20 border border-red-900/40 space-y-3">
        <h3 className="font-bold text-red-400 text-sm">إعادة ضبط المصنع (Reset Defaults):</h3>
        <p className="text-xs text-slate-400">
          استعادة المشاريع والشهادات والإعدادات الأولية الافتراضية.
        </p>
        <button
          type="button"
          onClick={() =>
            requestConfirm({
              variant: 'danger',
              title: 'تأكيد إعادة ضبط المصنع',
              description: 'سيتم مسح التعديلات واستعادة كافة البيانات إلى الإعدادات الأولية الافتراضية.',
              confirmLabel: 'إعادة ضبط المصنع',
              onConfirm: () => {
                resetToDefault();
                onSaved?.();
              },
            })
          }
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>إعادة ضبط المصنع</span>
        </button>
      </div>
    </div>
  );
};
