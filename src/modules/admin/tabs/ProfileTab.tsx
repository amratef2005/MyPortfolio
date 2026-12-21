import React from 'react';
import { Image as ImageIcon, Save } from 'lucide-react';
import type { ProfileInfo } from '@shared/types';
import { usePortfolio } from '@/app/providers/PortfolioContext';
import { AvatarUploadCard } from '../components/AvatarUploadCard';
import type { RequestConfirmFn } from '../types';

interface ProfileTabProps {
  profileForm: ProfileInfo;
  setProfileForm: React.Dispatch<React.SetStateAction<ProfileInfo>>;
  requestConfirm: RequestConfirmFn;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({
  profileForm,
  setProfileForm,
  requestConfirm,
}) => {
  const { updateProfile, refreshPortfolio } = usePortfolio();

  return (
    <div className="space-y-5 quantix-card p-6">
      <div>
        <h2 className="text-xl font-bold text-white">البيانات الشخصية والصور</h2>
        <p className="text-xs text-slate-400 font-mono mt-0.5">تعديل الاسم والنبذة ومسار الصورة العلوية</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-mono text-slate-300 mb-1">الاسم الكامل (عربي - للأعلى والـ CV)</label>
          <input
            type="text"
            value={profileForm.nameAr}
            onChange={(e) => setProfileForm({ ...profileForm, nameAr: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-mono text-slate-300 mb-1">الاسم المختصر (عربي - للهيرو الرئيسي)</label>
          <input
            type="text"
            value={profileForm.shortNameAr || 'عمرو قنديل'}
            onChange={(e) => setProfileForm({ ...profileForm, shortNameAr: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm"
          />
        </div>
        <div>
          <label htmlFor="profile-name-en" className="block text-xs font-mono text-slate-300 mb-1">الاسم الكامل (English - Top &amp; CV)</label>
          <input
            id="profile-name-en"
            name="name"
            type="text"
            autoComplete="name"
            value={profileForm.name}
            onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm font-mono"
          />
        </div>
        <div>
          <label htmlFor="profile-shortname-en" className="block text-xs font-mono text-slate-300 mb-1">الاسم المختصر (English - Hero)</label>
          <input
            id="profile-shortname-en"
            name="given-name"
            type="text"
            autoComplete="nickname"
            value={profileForm.shortName || 'Amr Kandel'}
            onChange={(e) => setProfileForm({ ...profileForm, shortName: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm font-mono"
          />
        </div>
        <div>
          <label className="block text-xs font-mono text-slate-300 mb-1">اسم الشعار في الناف بار (عربي - Navbar Logo)</label>
          <input
            type="text"
            value={profileForm.brandNameAr || ''}
            onChange={(e) => setProfileForm({ ...profileForm, brandNameAr: e.target.value })}
            placeholder="عمرو قنديل"
            className="w-full px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-mono text-slate-300 mb-1">اسم الشعار في الناف بار (English - Navbar Logo)</label>
          <input
            type="text"
            value={profileForm.brandName || ''}
            onChange={(e) => setProfileForm({ ...profileForm, brandName: e.target.value })}
            placeholder="Amr Kandel"
            className="w-full px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm font-mono"
          />
        </div>
        <div>
          <label htmlFor="profile-title-en" className="block text-xs font-mono text-slate-300 mb-1">المسمى الوظيفي (English - Title)</label>
          <input
            id="profile-title-en"
            name="organization-title"
            type="text"
            autoComplete="organization-title"
            value={profileForm.title}
            onChange={(e) => setProfileForm({ ...profileForm, title: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm font-mono"
          />
        </div>
        <div>
          <label className="block text-xs font-mono text-slate-300 mb-1">المسمى الوظيفي (عربي)</label>
          <input
            type="text"
            value={profileForm.titleAr}
            onChange={(e) => setProfileForm({ ...profileForm, titleAr: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm"
          />
        </div>
        <div>
          <label htmlFor="profile-github" className="block text-xs font-mono text-slate-300 mb-1">رابط GitHub</label>
          <input
            id="profile-github"
            name="github"
            type="url"
            dir="ltr"
            autoComplete="url"
            autoCapitalize="none"
            value={profileForm.github}
            onChange={(e) => setProfileForm({ ...profileForm, github: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm font-mono"
          />
        </div>
        <div>
          <label htmlFor="profile-linkedin" className="block text-xs font-mono text-slate-300 mb-1">رابط LinkedIn</label>
          <input
            id="profile-linkedin"
            name="linkedin"
            type="url"
            dir="ltr"
            autoComplete="url"
            autoCapitalize="none"
            value={profileForm.linkedin}
            onChange={(e) => setProfileForm({ ...profileForm, linkedin: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm font-mono"
          />
        </div>
        <div>
          <label htmlFor="profile-email" className="block text-xs font-mono text-slate-300 mb-1">البريد الإلكتروني</label>
          <input
            id="profile-email"
            name="email"
            type="email"
            dir="ltr"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            value={profileForm.email}
            onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm font-mono"
          />
        </div>
        <div>
          <label htmlFor="profile-phone" className="block text-xs font-mono text-slate-300 mb-1">واتساب (WhatsApp)</label>
          <input
            id="profile-phone"
            name="tel"
            type="text"
            dir="ltr"
            autoComplete="tel"
            value={profileForm.phone}
            onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm font-mono"
          />
        </div>
        <div>
          <label htmlFor="profile-location-en" className="block text-xs font-mono text-slate-300 mb-1">الموقع الجغرافي (English)</label>
          <input
            id="profile-location-en"
            name="location"
            type="text"
            autoComplete="address-level2"
            value={profileForm.location}
            onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm font-mono"
          />
        </div>
        <div>
          <label className="block text-xs font-mono text-slate-300 mb-1">الموقع الجغرافي (عربي)</label>
          <input
            type="text"
            value={profileForm.locationAr}
            onChange={(e) => setProfileForm({ ...profileForm, locationAr: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm"
          />
        </div>
      </div>

      {/* HERO AVATAR & NAVBAR IMAGE CONTROLS */}
      <div className="p-6 rounded-2xl bg-[#0B0C10]/80 border border-theme-primary/30 space-y-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <div className="flex items-center gap-2 text-theme-primary font-bold text-base">
            <ImageIcon className="w-5 h-5 text-theme-primary" />
            <span>إدارة الصور والهوية البصرية للموقع</span>
          </div>
          <span className="text-[11px] font-mono text-theme-primary/80 bg-theme-primary/10 px-3 py-1 rounded-full border border-theme-primary/25">
            تحديث مباشر ومزامنة لحظية
          </span>
        </div>

        <AvatarUploadCard
          storageKey="portfolio_last_upload_hero"
          title="صورة الهيرو التفاعلية 3D (Hero Main Avatar):"
          description="الصورة الكبيرة في مقدمة الموقع التي تتفاعل بحركة ثلاثية الأبعاد مع الماوس وتُفرز هالات ضوئية متناغمة."
          previewLabel="معاينة الهيرو"
          value={profileForm.heroAvatarUrl || ''}
          defaultUrl="/drama_hero.png"
          maxDimension={720}
          maxBase64Length={450_000}
          previewShape="contain"
          accent="primary"
          showRings={profileForm.heroShowRings ?? true}
          frameStyle={profileForm.heroFrameStyle || 'orbit'}
          onToggleShowRings={async (nextShow) => {
            setProfileForm((prev) => ({ ...prev, heroShowRings: nextShow }));
            return updateProfile({ heroShowRings: nextShow });
          }}
          onChangeFrameStyle={async (nextStyle) => {
            setProfileForm((prev) => ({ ...prev, heroFrameStyle: nextStyle }));
            return updateProfile({ heroFrameStyle: nextStyle });
          }}
          presets={[
            { label: 'الصورة المفرغة الجديدة', url: '/drama_hero.png', tag: 'الموصى بها' },
            { label: 'الصورة الكلاسيكية المفرغة', url: '/my_transparent.png', tag: 'السابقة' },
            { label: 'صورة البورتريه مع الخلفية', url: '/WhatsApp Image 2026-11-22 at 7.04.38 AM.jpeg', tag: 'الأصلية' },
            { label: 'الصورة المربعة الرسمية', url: '/my.jpg', tag: 'الرسمية' },
          ]}
          onLocalChange={(nextUrl) => setProfileForm((prev) => ({ ...prev, heroAvatarUrl: nextUrl }))}
          onSaveValue={(nextUrl) => updateProfile({ heroAvatarUrl: nextUrl })}
          onSyncComplete={() => void refreshPortfolio()}
        />

        <AvatarUploadCard
          storageKey="portfolio_last_upload_about"
          title="صورة قسم نبذة عني (About Avatar):"
          description="الصورة الجانبية الظاهرة في قسم «نبذة عني» (About Me) أسفل الصفحة الرئيسية."
          previewLabel="معاينة About"
          value={profileForm.aboutAvatarUrl || ''}
          defaultUrl="/about_avatar.png"
          maxDimension={720}
          maxBase64Length={450_000}
          previewShape="contain"
          accent="secondary"
          showRings={profileForm.aboutShowRings ?? true}
          frameStyle={profileForm.aboutFrameStyle || 'orbit'}
          onToggleShowRings={async (nextShow) => {
            setProfileForm((prev) => ({ ...prev, aboutShowRings: nextShow }));
            return updateProfile({ aboutShowRings: nextShow });
          }}
          onChangeFrameStyle={async (nextStyle) => {
            setProfileForm((prev) => ({ ...prev, aboutFrameStyle: nextStyle }));
            return updateProfile({ aboutFrameStyle: nextStyle });
          }}
          presets={[
            { label: 'الصورة الجانبية المفرغة', url: '/about_avatar.png', tag: 'الافتراضية' },
            { label: 'الصورة المفرغة الجديدة', url: '/drama_hero.png', tag: 'الهيرو' },
            { label: 'الصورة الكلاسيكية المفرغة', url: '/my_transparent.png', tag: 'السابقة' },
            { label: 'الصورة المربعة الرسمية', url: '/my.jpg', tag: 'الرسمية' },
          ]}
          onLocalChange={(nextUrl) => setProfileForm((prev) => ({ ...prev, aboutAvatarUrl: nextUrl }))}
          onSaveValue={(nextUrl) => updateProfile({ aboutAvatarUrl: nextUrl })}
          onSyncComplete={() => void refreshPortfolio()}
        />

        <AvatarUploadCard
          storageKey="portfolio_last_upload_top"
          title="صورة شريط التنقل (Navbar Avatar):"
          description="الصورة الرمزية الصغيرة الظاهرة بجانب اسمك في لوحة الإدارة والنافبار."
          previewLabel="معاينة النافبار"
          value={profileForm.topAvatarUrl || ''}
          defaultUrl="/my.jpg"
          maxDimension={256}
          maxBase64Length={180_000}
          previewShape="cover"
          accent="primary"
          presets={[
            { label: 'الصورة المربعة الرسمية', url: '/my.jpg', tag: 'الرسمية' },
            { label: 'الصورة المفرغة الجديدة', url: '/drama_hero.png', tag: 'الهيرو' },
            { label: 'الصورة الجانبية المفرغة', url: '/about_avatar.png', tag: 'About' },
            { label: 'الصورة الكلاسيكية المفرغة', url: '/my_transparent.png', tag: 'السابقة' },
          ]}
          onLocalChange={(nextUrl) => setProfileForm((prev) => ({ ...prev, topAvatarUrl: nextUrl }))}
          onSaveValue={(nextUrl) => updateProfile({ topAvatarUrl: nextUrl })}
          onSyncComplete={() => void refreshPortfolio()}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-mono text-slate-300 mb-1">النبذة التعريفية (عربي - Bio)</label>
          <textarea
            rows={4}
            value={profileForm.bioAr}
            onChange={(e) => setProfileForm({ ...profileForm, bioAr: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-mono text-slate-300 mb-1">النبذة التعريفية (English - Bio)</label>
          <textarea
            rows={4}
            value={profileForm.bio}
            onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#0B0C10] border border-white/[0.08] text-white text-sm font-mono"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() =>
          requestConfirm({
            variant: 'edit',
            title: 'تأكيد تعديل البيانات الشخصية',
            description: 'هل تريد حفظ وتطبيق التعديلات الجديدة على الملف الشخصي في البورتفوليو؟',
            confirmLabel: 'تأكيد الحفظ',
            onConfirm: () => {
              updateProfile(profileForm);
            },
          })
        }
        className="px-6 py-2.5 rounded-xl bg-theme-primary hover:bg-theme-primary text-white font-bold text-xs flex items-center gap-2 shadow-lg"
      >
        <Save className="w-4 h-4" />
        <span>تحديث البيانات الشخصية</span>
      </button>
    </div>
  );
};
