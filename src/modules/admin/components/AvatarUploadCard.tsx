import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Link2,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { AvatarFrameStyle } from '@shared/types';
import { compressImageFile } from '@shared/utils/imageCompressor';

export interface AvatarPreset {
  label: string;
  url: string;
  tag: string;
}

const FRAME_STYLE_OPTIONS: Array<{ id: AvatarFrameStyle; label: string; desc: string }> = [
  { id: 'orbit', label: 'مدار متقطع', desc: 'دائرة + مدار' },
  { id: 'double-ring', label: 'حلقتان', desc: 'مزدوجة' },
  { id: 'rounded-frame', label: 'إطار ناعم', desc: 'Squircle' },
  { id: 'diamond-glow', label: 'ماسي', desc: 'زاوية 45°' },
  { id: 'minimal-glow', label: 'هالة فقط', desc: 'إضاءة ناعمة' },
  { id: 'none', label: 'بدون خلفية', desc: 'صورة صافية' },
];

interface AvatarUploadCardProps {
  storageKey?: string;
  title: string;
  description: string;
  previewLabel: string;
  value: string;
  defaultUrl: string;
  presets: AvatarPreset[];
  maxDimension: number;
  maxBase64Length: number;
  previewShape?: 'contain' | 'cover';
  accent?: 'primary' | 'secondary';
  showRings?: boolean;
  frameStyle?: AvatarFrameStyle;
  onToggleShowRings?: (nextShow: boolean) => Promise<{ ok: boolean; error?: string }>;
  onChangeFrameStyle?: (nextStyle: AvatarFrameStyle) => Promise<{ ok: boolean; error?: string }>;
  onSaveValue: (nextUrl: string) => Promise<{ ok: boolean; error?: string }>;
  onLocalChange: (nextUrl: string) => void;
  onSyncComplete?: () => void;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function describeDataUrl(dataUrl: string): { sizeLabel: string; formatLabel: string } {
  const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.*)$/);
  const rawFormat = match?.[1]?.toUpperCase() || 'IMAGE';
  const formatLabel = rawFormat === 'JPEG' ? 'JPG' : rawFormat;
  const base64Len = match?.[2]?.length ?? dataUrl.length;
  const approxBytes = Math.round((base64Len * 3) / 4);
  return { sizeLabel: formatBytes(approxBytes), formatLabel };
}

type StatusState =
  | { state: 'idle' }
  | { state: 'uploading'; message: string }
  | { state: 'saved'; message: string }
  | { state: 'error'; message: string; retryValue?: string };

export const AvatarUploadCard: React.FC<AvatarUploadCardProps> = ({
  storageKey,
  title,
  description,
  previewLabel,
  value,
  defaultUrl,
  presets,
  maxDimension,
  maxBase64Length,
  previewShape = 'contain',
  accent = 'primary',
  showRings,
  frameStyle,
  onToggleShowRings,
  onChangeFrameStyle,
  onSaveValue,
  onLocalChange,
  onSyncComplete,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [sizeStats, setSizeStats] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusState>({ state: 'idle' });
  const [savingFrame, setSavingFrame] = useState(false);

  // Remember the last uploaded image so it stays as a selectable button inside the grid
  const [rememberedUpload, setRememberedUpload] = useState<string>(() => {
    if (value && value.startsWith('data:image/')) return value;
    if (!storageKey) return '';
    try {
      const saved = localStorage.getItem(storageKey);
      return saved && saved.startsWith('data:image/') ? saved : '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    if (value && value.startsWith('data:image/')) {
      setRememberedUpload(value);
      if (storageKey) {
        try {
          localStorage.setItem(storageKey, value);
        } catch {
          // ignore quota error
        }
      }
    }
  }, [value, storageKey]);

  const resolvedValue = value || defaultUrl;
  const isDataUrl = resolvedValue.startsWith('data:image/');
  const dataUrlMeta = isDataUrl ? describeDataUrl(resolvedValue) : null;
  const rememberedMeta = rememberedUpload ? describeDataUrl(rememberedUpload) : null;
  const isUploading = status.state === 'uploading';

  const persistValue = async (nextUrl: string, successMessage: string) => {
    onLocalChange(nextUrl);
    if (nextUrl.startsWith('data:image/')) {
      setRememberedUpload(nextUrl);
      if (storageKey) {
        try {
          localStorage.setItem(storageKey, nextUrl);
        } catch {
          // ignore quota error
        }
      }
    }
    setStatus({ state: 'uploading', message: 'جاري الحفظ والمزامنة مع السيرفر...' });
    try {
      const res = await onSaveValue(nextUrl);
      if (res.ok) {
        setStatus({ state: 'saved', message: successMessage });
        onSyncComplete?.();
        window.setTimeout(() => {
          setStatus((prev) => (prev.state === 'saved' ? { state: 'idle' } : prev));
        }, 4500);
      } else {
        setStatus({
          state: 'error',
          message: res.error || 'تعذر حفظ الصورة على السيرفر. حاول مرة أخرى.',
          retryValue: nextUrl,
        });
      }
    } catch {
      setStatus({
        state: 'error',
        message: 'فشل الاتصال بالسيرفر أثناء حفظ الصورة.',
        retryValue: nextUrl,
      });
    }
  };

  const processFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setStatus({ state: 'error', message: 'الملف المختار ليس صورة صالحة (اختر PNG أو JPG أو WebP).' });
      return;
    }

    setStatus({ state: 'uploading', message: 'جاري ضغط الصورة بصيغة WebP ورفعها...' });
    try {
      const originalSize = formatBytes(file.size);
      const compressed = await compressImageFile(file, maxDimension, 0.85, maxBase64Length);
      if (!compressed) {
        setStatus({ state: 'error', message: 'تعذر قراءة ملف الصورة. تأكد من سلامة الملف.' });
        return;
      }

      const compressedMeta = describeDataUrl(compressed);
      setSizeStats(`${originalSize} → ${compressedMeta.sizeLabel} ${compressedMeta.formatLabel}`);
      setShowUrlInput(false);
      await persistValue(
        compressed,
        `تم رفع وحفظ الصورة (${originalSize} → ${compressedMeta.sizeLabel} ${compressedMeta.formatLabel}) ومزامنتها!`
      );
    } catch (err) {
      console.error('Avatar upload error:', err);
      setStatus({ state: 'error', message: 'حدث خطأ أثناء معالجة الصورة.' });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processFile(file);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isUploading) return;
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processFile(file);
  };

  const handlePresetClick = async (presetUrl: string) => {
    if (isUploading) return;
    setSizeStats(null);
    setShowUrlInput(false);
    await persistValue(presetUrl, `تم تفعيل الصورة (${presetUrl}) وحفظها على السيرفر!`);
  };

  const handleApplyUrl = async () => {
    const clean = urlDraft.trim();
    if (!clean) return;
    if (!/^(https?:\/\/|\/|data:image\/)/i.test(clean)) {
      setStatus({
        state: 'error',
        message: 'يرجى إدخال رابط يبدأ بـ https:// أو مسار يبدأ بـ /',
      });
      return;
    }
    setSizeStats(null);
    await persistValue(clean, 'تم تطبيق الرابط وحفظه على السيرفر!');
    setUrlDraft('');
    setShowUrlInput(false);
  };

  const handleReset = async () => {
    if (isUploading) return;
    setSizeStats(null);
    await persistValue(defaultUrl, 'تمت استعادة الصورة الافتراضية وحفظها على السيرفر!');
  };

  const handleToggleRings = async () => {
    if (!onToggleShowRings || savingFrame) return;
    setSavingFrame(true);
    try {
      const next = !(showRings ?? true);
      const res = await onToggleShowRings(next);
      if (res.ok) {
        setStatus({
          state: 'saved',
          message: next ? 'تم إظهار الإطار الخلفي وحفظه في قاعدة البيانات!' : 'تم إخفاء الإطار الخلفي وحفظه في قاعدة البيانات!',
        });
        window.setTimeout(() => setStatus((prev) => (prev.state === 'saved' ? { state: 'idle' } : prev)), 3000);
      } else {
        setStatus({ state: 'error', message: res.error || 'تعذر حفظ إعداد الإطار.' });
      }
    } finally {
      setSavingFrame(false);
    }
  };

  const handleSelectFrame = async (nextStyle: AvatarFrameStyle) => {
    if (!onChangeFrameStyle || savingFrame) return;
    setSavingFrame(true);
    try {
      const res = await onChangeFrameStyle(nextStyle);
      if (res.ok) {
        const label = FRAME_STYLE_OPTIONS.find((o) => o.id === nextStyle)?.label || nextStyle;
        setStatus({
          state: 'saved',
          message: `تم تطبيق شكل الخلفية (${label}) وحفظه في قاعدة البيانات!`,
        });
        window.setTimeout(() => setStatus((prev) => (prev.state === 'saved' ? { state: 'idle' } : prev)), 3000);
      } else {
        setStatus({ state: 'error', message: res.error || 'تعذر حفظ شكل الخلفية.' });
      }
    } finally {
      setSavingFrame(false);
    }
  };

  const borderAccentClass =
    accent === 'secondary'
      ? 'border-theme-secondary/50 shadow-[0_0_15px_rgba(var(--theme-secondary-rgb),0.25)]'
      : 'border-theme-primary/50 shadow-[0_0_15px_rgba(var(--theme-primary-rgb),0.25)]';

  const hasFrameControls = Boolean(onToggleShowRings || onChangeFrameStyle);
  const ringsVisible = showRings ?? true;
  const activeStyle: AvatarFrameStyle = frameStyle || 'orbit';

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!isUploading) setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`p-4 quantix-card space-y-4 transition-all ${
        isDragging ? 'border-theme-primary ring-2 ring-theme-primary/30 bg-theme-primary/5' : ''
      }`}
    >
      {/* Header & Live Preview */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <label className="block text-sm font-bold text-white">{title}</label>
          <p className="text-xs text-slate-400">{description}</p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div
            className={`w-16 h-16 rounded-2xl overflow-hidden bg-[#0B0C10] border-2 ${borderAccentClass} p-1 flex items-center justify-center`}
          >
            <img
              src={resolvedValue}
              alt={previewLabel}
              className={`w-full h-full ${
                previewShape === 'cover' ? 'object-cover object-top rounded-xl' : 'object-contain filter drop-shadow'
              }`}
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.onerror = null;
                target.src = defaultUrl;
              }}
            />
          </div>
          <div className="flex flex-col text-start">
            <span className="text-[11px] font-mono text-slate-300 font-semibold">{previewLabel}</span>
            {isDataUrl && dataUrlMeta ? (
              <span dir="ltr" className="text-[10px] font-mono text-emerald-400 mt-0.5 text-end sm:text-start">
                {dataUrlMeta.sizeLabel} • {dataUrlMeta.formatLabel}
              </span>
            ) : (
              <span dir="ltr" className="text-[10px] font-mono text-slate-500 mt-0.5 truncate max-w-[110px]">
                {resolvedValue}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Drag & Drop Upload Zone */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <button
          type="button"
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
          className={`flex-1 flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl border border-dashed transition-all text-xs font-bold cursor-pointer ${
            isDragging
              ? 'border-theme-primary bg-theme-primary/20 text-white'
              : 'border-theme-primary/40 bg-theme-primary/10 hover:bg-theme-primary/20 text-theme-primary'
          } ${isUploading ? 'opacity-60 pointer-events-none' : ''}`}
        >
          {isUploading ? (
            <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
          ) : (
            <Upload className="w-4 h-4 shrink-0" />
          )}
          <span>
            {isUploading
              ? 'جاري الضغط والحفظ...'
              : 'اضغط لاختيار صورة أو اسحبها وأفلتها هنا (تُضغط تلقائياً إلى WebP)'}
          </span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          disabled={isUploading}
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowUrlInput((prev) => !prev)}
            className="flex items-center justify-center gap-1.5 px-3 py-3 rounded-xl bg-[#0B0C10] hover:bg-white/[0.06] border border-white/[0.08] text-slate-300 text-xs font-medium transition-colors"
            title="إدخال رابط خارجي للصورة"
          >
            <Link2 className="w-3.5 h-3.5 text-theme-primary" />
            <span>رابط</span>
          </button>

          {resolvedValue !== defaultUrl && (
            <button
              type="button"
              disabled={isUploading}
              onClick={handleReset}
              className="flex items-center justify-center gap-1.5 px-3 py-3 rounded-xl bg-[#0B0C10] hover:bg-white/[0.06] border border-white/[0.08] text-slate-300 text-xs font-medium transition-colors disabled:opacity-50"
              title="استعادة الصورة الافتراضية"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              <span className="hidden sm:inline">افتراضي</span>
            </button>
          )}
        </div>
      </div>

      {/* Uploaded Badge */}
      {isDataUrl && dataUrlMeta && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/5 border border-emerald-500/20 text-xs">
          <div className="flex items-center gap-2 text-emerald-300 font-medium">
            <ImageIcon className="w-3.5 h-3.5 shrink-0" />
            <span>
              آخر صورة مرفوعة ومحفوظة في قاعدة البيانات (
              <span dir="ltr" className="font-mono">
                {dataUrlMeta.sizeLabel} {dataUrlMeta.formatLabel}
              </span>
              )
            </span>
          </div>
          {sizeStats && (
            <span dir="ltr" className="text-[11px] font-mono text-emerald-400/90">
              {sizeStats}
            </span>
          )}
        </div>
      )}

      {/* Optional External URL Input */}
      {showUrlInput && (
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            dir="ltr"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="https://example.com/image.webp أو /drama_hero.png"
            className="flex-1 px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.1] focus:border-theme-primary text-white text-xs font-mono outline-none"
          />
          <button
            type="button"
            disabled={isUploading || !urlDraft.trim()}
            onClick={handleApplyUrl}
            className="px-4 py-2 rounded-xl bg-theme-primary hover:brightness-110 text-white text-xs font-bold transition-all disabled:opacity-50"
          >
            تطبيق وحفظ
          </button>
        </div>
      )}

      {/* Presets Grid + Dedicated Saved Upload Button */}
      {(presets.length > 0 || rememberedUpload) && (
        <div>
          <span className="block text-xs font-mono text-slate-400 mb-2">
            صور جاهزة (حفظ فوري عند الاختيار):
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {rememberedUpload && rememberedMeta && (
              <button
                type="button"
                disabled={isUploading}
                onClick={() => persistValue(rememberedUpload, 'تم تفعيل آخر صورة مرفوعة وحفظها في قاعدة البيانات!')}
                className={`p-2.5 rounded-xl text-start border transition-all flex items-center gap-2.5 text-xs disabled:opacity-50 ${
                  resolvedValue === rememberedUpload
                    ? 'bg-emerald-500/15 border-emerald-400 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
                    : 'bg-[#0B0C10] border-emerald-500/30 text-emerald-200 hover:border-emerald-400'
                }`}
              >
                <img
                  src={rememberedUpload}
                  alt="Uploaded"
                  className="w-9 h-9 rounded-lg object-cover bg-black/50 shrink-0 border border-emerald-500/30"
                />
                <div className="min-w-0 flex-1">
                  <span className="font-bold block truncate">آخر صورة مرفوعة</span>
                  <div className="flex items-center justify-between mt-0.5 text-[10px] font-mono text-emerald-400/90">
                    <span>مرفوعة</span>
                    <span dir="ltr">{rememberedMeta.sizeLabel}</span>
                  </div>
                </div>
              </button>
            )}

            {presets.map((item) => {
              const isSelected = resolvedValue === item.url;
              return (
                <button
                  key={item.url}
                  type="button"
                  disabled={isUploading}
                  onClick={() => handlePresetClick(item.url)}
                  className={`p-2.5 rounded-xl text-start border transition-all flex flex-col justify-between text-xs disabled:opacity-50 ${
                    isSelected
                      ? 'bg-theme-primary/15 border-theme-primary text-theme-primary shadow-[0_0_12px_rgba(var(--theme-primary-rgb),0.25)]'
                      : 'bg-[#0B0C10] border-white/[0.08] text-slate-300 hover:border-theme-primary/40'
                  }`}
                >
                  <span className="font-bold truncate">{item.label}</span>
                  <div className="flex items-center justify-between mt-1 text-[10px] font-mono text-slate-400">
                    <span className="text-theme-primary">{item.tag}</span>
                    <span dir="ltr" className="truncate max-w-[100px]">
                      {item.url}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Backdrop Circle / Frame Controls */}
      {hasFrameControls && (
        <div className="pt-3 border-t border-white/[0.07] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
              <Sparkles className="w-3.5 h-3.5 text-theme-primary" />
              <span>الدائرة والشكل الخلفي للصورة</span>
            </div>

            {onToggleShowRings && (
              <button
                type="button"
                disabled={savingFrame}
                onClick={handleToggleRings}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all disabled:opacity-50 ${
                  ringsVisible
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/20'
                    : 'bg-[#0B0C10] border-white/[0.12] text-slate-300 hover:border-theme-primary/40'
                }`}
              >
                {ringsVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{ringsVisible ? 'الدائرة ظاهرة' : 'الدائرة مخفية'}</span>
              </button>
            )}
          </div>

          {onChangeFrameStyle && ringsVisible && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {FRAME_STYLE_OPTIONS.map((opt) => {
                const selected = activeStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={savingFrame}
                    onClick={() => handleSelectFrame(opt.id)}
                    className={`p-2 rounded-xl border text-center transition-all text-xs disabled:opacity-50 ${
                      selected
                        ? 'bg-theme-primary/15 border-theme-primary text-theme-primary shadow-[0_0_12px_rgba(var(--theme-primary-rgb),0.25)]'
                        : 'bg-[#0B0C10] border-white/[0.08] text-slate-300 hover:border-theme-primary/40'
                    }`}
                  >
                    <span className="block font-bold">{opt.label}</span>
                    <span className="block text-[10px] font-mono text-slate-400 mt-0.5">{opt.desc}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Status Banner */}
      {status.state !== 'idle' && (
        <div
          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium border ${
            status.state === 'saved'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : status.state === 'error'
                ? 'bg-red-500/10 border-red-500/30 text-red-300'
                : 'bg-theme-primary/10 border-theme-primary/30 text-theme-primary'
          }`}
        >
          <div className="flex items-center gap-2">
            {status.state === 'saved' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            {status.state === 'error' && <AlertCircle className="w-4 h-4 shrink-0" />}
            {status.state === 'uploading' && <Loader2 className="w-4 h-4 shrink-0 animate-spin" />}
            <span>{status.message}</span>
          </div>
          {status.state === 'error' && status.retryValue && (
            <button
              type="button"
              onClick={() => persistValue(status.retryValue!, 'تم حفظ الصورة بعد إعادة المحاولة!')}
              className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-200 text-[11px] font-bold shrink-0"
            >
              إعادة المحاولة
            </button>
          )}
        </div>
      )}
    </div>
  );
};
