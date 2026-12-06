import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePortfolio } from '@/app/providers/PortfolioContext';
import { Building2, Download, Eye, ExternalLink, X } from 'lucide-react';
import { CredentialsSealIcon, VerifiedCrestIcon, PremiumBadgePill } from '@shared/ui/PremiumIcons';
import { AssembleItem, MOTION_EASE } from '@shared/ui/KineticAssemble';
import { Certificate } from '@shared/types';
import { sanitizeUrl } from '@shared/utils/sanitizeUrl';

export const Certificates: React.FC = () => {
  const { certificates, lang } = usePortfolio();
  const [selectedCert, setSelectedCert] = useState<Certificate | null>(null);

  if (!certificates || certificates.length === 0) return null;

  return (
    <section id="certificates" className="py-8 sm:py-16 lg:py-20 relative overflow-hidden">
      {/* Background Soft Glow */}
      <div 
        className="absolute top-1/3 -right-20 w-[420px] h-[420px] rounded-full blur-[64px] pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(var(--theme-primary-rgb), 0.1) 0%, transparent 70%)' }}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <AssembleItem direction="top" distance={22} delay={0.12}>
          <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-12 lg:mb-16">
            <PremiumBadgePill icon={<CredentialsSealIcon className="w-3.5 h-3.5" />} className="mb-3">
              {lang === 'ar' ? 'الشهادات والاعتمادات الاحترافية' : 'Verified Credentials & Certificates'}
            </PremiumBadgePill>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-[1.2]">
              {lang === 'ar' ? (
                <>
                  اعتمادات موثوقة في <span className="text-theme-primary drop-shadow-[0_0_20px_rgba(var(--theme-primary-rgb),0.4)]">تطوير النظم الخلفية وهندسة البرمجيات</span>
                </>
              ) : (
                <>
                  Certified Excellence in <span className="text-theme-primary drop-shadow-[0_0_20px_rgba(var(--theme-primary-rgb),0.4)]">Backend Engineering & Architecture</span>
                </>
              )}
            </h2>
            <p className="text-slate-400 mt-4 text-sm sm:text-base leading-relaxed">
              {lang === 'ar'
                ? 'شهادات واعتمادات مهنية تثبت الكفاءة في تطوير النظم الخلفية، معمارية البرمجيات، وأحدث التقنيات الهندسية.'
                : 'Recognized professional credentials validating backend architecture, enterprise engineering, and modern software standards.'}
            </p>
          </div>
        </AssembleItem>

        {/* Certificates Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 items-stretch">
          {certificates.map((cert, idx) => {
            const isLeft = idx % 2 === 0;

            return (
              <AssembleItem 
                key={cert.id}
                direction={isLeft ? 'left' : 'right'}
                distance={24}
                delay={0.14 + Math.min(idx, 4) * 0.08}
                className="h-full"
              >
                <div className="premium-card p-4 sm:p-6 lg:p-8 rounded-3xl border border-white/10 hover:border-theme-primary/40 flex flex-col justify-between group overflow-hidden h-full relative">
                  
                  {/* Subtle Corner Ambient Light */}
                  <div className="absolute top-0 right-0 w-32 h-32 bg-theme-primary/5 rounded-full blur-2xl group-hover:bg-theme-primary/15 transition-all pointer-events-none" />

                  <div>
                    {/* Badge & Date */}
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <span className="inline-flex items-center gap-2 ps-1.5 pe-3 py-1 rounded-full bg-gradient-to-b from-theme-primary/15 to-theme-primary/5 border border-theme-primary/25 text-theme-secondary text-xs font-mono font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                        <span className="w-4 h-4 rounded-full bg-theme-primary/20 flex items-center justify-center text-theme-primary">
                          <VerifiedCrestIcon className="w-3 h-3" />
                        </span>
                        {lang === 'ar' ? (cert.badgeAr || cert.badge || 'شهادة معتمدة') : (cert.badge || 'Certified')}
                      </span>
                      <span className="text-xs font-mono text-slate-400">
                        {cert.date}
                      </span>
                    </div>

                    {/* Certificate Title */}
                    <h3 className="text-xl sm:text-2xl font-black text-white group-hover:text-theme-secondary transition-colors mb-2">
                      {lang === 'ar' ? cert.titleAr : cert.title}
                    </h3>

                    {/* Issuer Organization */}
                    <p className="text-sm font-semibold text-theme-secondary/90 mb-4 flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-theme-primary shrink-0" />
                      <span>{lang === 'ar' ? cert.issuerAr : cert.issuer}</span>
                    </p>

                    {/* Description */}
                    <p className="text-slate-300 text-sm leading-relaxed mb-6">
                      {lang === 'ar' ? cert.descriptionAr : cert.description}
                    </p>
                  </div>

                  {/* Actions: View Certificate & Download */}
                  <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                    <button
                      onClick={() => setSelectedCert(cert)}
                      className="flex-1 flex items-center justify-center gap-2 h-11 rounded-xl bg-theme-primary/10 hover:bg-theme-primary/20 border border-theme-primary/30 text-theme-secondary hover:text-white text-xs sm:text-sm font-bold transition-all active:scale-95"
                    >
                      <Eye className="w-4 h-4" />
                      <span>{lang === 'ar' ? 'معاينة الشهادة' : 'View Certificate'}</span>
                    </button>

                    <a
                      href={sanitizeUrl(cert.fileUrl) || '#'}
                      download
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-center w-11 h-11 rounded-xl bg-[#18181f] hover:bg-[#22222b] border border-white/10 text-slate-300 hover:text-white transition-colors"
                      title={lang === 'ar' ? 'تحميل ملف PDF' : 'Download PDF'}
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>

                </div>
              </AssembleItem>
            );
          })}
        </div>

      </div>

      {/* Certificate Modal */}
      <AnimatePresence>
        {selectedCert && (
          <motion.div
            key={selectedCert.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: MOTION_EASE }}
            onClick={() => setSelectedCert(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.36, ease: MOTION_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-3xl bg-[#0e0e12] border border-theme-primary/30 rounded-3xl p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.9)] overflow-hidden transform-gpu"
            >
              {/* Close Button */}
              <button
                onClick={() => setSelectedCert(null)}
                className="absolute top-5 end-5 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Modal Content */}
              <div className="text-start">
                <span className="text-xs font-mono text-theme-secondary font-semibold uppercase tracking-wider">
                  {lang === 'ar' ? selectedCert.issuerAr : selectedCert.issuer}
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-white mt-1 mb-3">
                  {lang === 'ar' ? selectedCert.titleAr : selectedCert.title}
                </h3>
                <p className="text-slate-300 text-sm mb-6 leading-relaxed">
                  {lang === 'ar' ? selectedCert.descriptionAr : selectedCert.description}
                </p>

                {/* PDF Preview Frame or Embed */}
                <div className="w-full h-80 sm:h-96 rounded-2xl overflow-hidden bg-[#050505] border border-white/10 flex items-center justify-center mb-6">
                  {sanitizeUrl(selectedCert.fileUrl) && (
                    <iframe
                      src={sanitizeUrl(selectedCert.fileUrl)}
                      title={selectedCert.title}
                      className="w-full h-full border-0"
                    />
                  )}
                </div>

                {/* Download / Open full file */}
                <div className="flex justify-end gap-3">
                  {sanitizeUrl(selectedCert.fileUrl) && (
                    <a
                      href={sanitizeUrl(selectedCert.fileUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-theme-primary to-theme-secondary text-white font-bold text-sm shadow-[0_0_20px_rgba(var(--theme-primary-rgb),0.4)]"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>{lang === 'ar' ? 'فتح في علامة تبويب جديدة' : 'Open Full Certificate'}</span>
                    </a>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

export default Certificates;
