import React, { useRef, useState, useEffect } from 'react';
import { motion, useMotionValue, useSpring, useTransform, useScroll } from 'framer-motion';
import { Camera } from 'lucide-react';
import type { AvatarFrameStyle } from '@shared/types';

interface SignatureGlowAvatarProps {
  imageUrl?: string;
  alt?: string;
  variant?: 'hero' | 'about' | 'nav';
  className?: string;
  showRings?: boolean;
  frameStyle?: AvatarFrameStyle;
  scale?: number;
  offsetY?: number;
  glowIntensity?: number;
  showEditButton?: boolean;
  onEditClick?: () => void;
}

export const SignatureGlowAvatar: React.FC<SignatureGlowAvatarProps> = ({
  imageUrl = '/drama_hero.png',
  alt = 'Amr Atef - .NET Backend Developer',
  variant = 'hero',
  className = '',
  showRings = true,
  frameStyle = 'orbit',
  scale = 1,
  offsetY = 0,
  glowIntensity = 1,
  showEditButton = false,
  onEditClick,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const [isFinePointer, setIsFinePointer] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsFinePointer(window.matchMedia('(pointer: fine)').matches);
    }
  }, []);

  // Subtle scroll-linked parallax for desktop depth
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });
  const scrollParallaxY = useSpring(
    useTransform(scrollYProgress, [0, 1], [14, -14]),
    { stiffness: 120, damping: 24 }
  );

  // Smooth mouse tilt & parallax
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const springConfig = { damping: 25, stiffness: 180 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);

  const rotateX = useTransform(smoothY, [-0.5, 0.5], [7, -7]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-7, 7]);
  const auraX = useTransform(smoothX, [-0.5, 0.5], [-28, 28]);
  const auraY = useTransform(smoothY, [-0.5, 0.5], [-28, 28]);
  const lightX = useTransform(smoothX, [-0.5, 0.5], [-32, 32]);
  const lightY = useTransform(smoothY, [-0.5, 0.5], [-24, 24]);

  const handleMouseEnter = () => {
    if (!isFinePointer || !containerRef.current) return;
    setIsHovered(true);
    rectRef.current = containerRef.current.getBoundingClientRect();
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isFinePointer || !containerRef.current) return;
    const rect = rectRef.current || containerRef.current.getBoundingClientRect();
    rectRef.current = rect;
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(x);
    mouseY.set(y);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    rectRef.current = null;
    mouseX.set(0);
    mouseY.set(0);
  };

  // Dimensions based on variant
  const isHero = variant === 'hero';
  const isAbout = variant === 'about';
  const effectiveScale = scale * (isAbout ? 1.18 : isHero ? 1.08 : 1);

  const containerSizes = isHero
    ? 'w-[320px] h-[390px] xs:w-[370px] xs:h-[440px] sm:w-[450px] sm:h-[520px] lg:w-[490px] lg:h-[570px]'
    : isAbout
    ? 'w-[320px] h-[400px] xs:w-[360px] xs:h-[450px] sm:w-[430px] sm:h-[520px] lg:w-[470px] lg:h-[560px]'
    : 'w-10 h-10';

  const auraSizes = isHero
    ? 'w-[280px] h-[280px] xs:w-[330px] xs:h-[330px] sm:w-[410px] sm:h-[410px]'
    : 'w-[270px] h-[270px] sm:w-[360px] sm:h-[360px]';

  return (
    <div
      ref={containerRef}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative flex items-center justify-center select-none ${containerSizes} ${className}`}
      style={{ perspective: 1000 }}
    >
      {/* 1. Optimized Studio Backlight Aura (Pure circular radial glow — expands & brightens on hover) */}
      {showRings && frameStyle !== 'none' && (
        <motion.div
          animate={{
            scale: isHovered ? 1.32 : 1,
            opacity: isHovered
              ? Math.min(1.6, Math.max(0.5, glowIntensity * 1.35))
              : Math.min(1.3, Math.max(0.3, glowIntensity)),
          }}
          transition={{ type: 'spring', stiffness: 180, damping: 22 }}
          style={{
            x: isFinePointer ? auraX : 0,
            y: isFinePointer ? auraY : 0,
          }}
          className={`absolute rounded-full pointer-events-none ${auraSizes} z-0`}
        >
          <div
            className="w-full h-full rounded-full animate-breathe"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, rgba(var(--theme-secondary-rgb), 0.85) 0%, rgba(var(--theme-primary-rgb), 0.5) 34%, rgba(var(--theme-accent-rgb), 0.16) 56%, transparent 72%)',
              filter: `blur(${Math.min(40, Math.round((isHovered ? 34 : 28) * glowIntensity))}px)`,
            }}
          />
        </motion.div>
      )}

      {/* 1b. Mouse-Reactive Spotlight Halo (intensifies behind portrait on hover) */}
      {isFinePointer && showRings && frameStyle !== 'none' && (
        <motion.div
          aria-hidden="true"
          animate={{
            scale: isHovered ? 1.2 : 0.85,
            opacity: isHovered ? 0.9 : 0,
          }}
          transition={{ type: 'spring', stiffness: 220, damping: 26 }}
          style={{
            x: auraX,
            y: auraY,
            background:
              'radial-gradient(circle at 50% 50%, rgba(var(--theme-secondary-rgb), 0.72) 0%, rgba(var(--theme-primary-rgb), 0.32) 40%, transparent 70%)',
            filter: 'blur(32px)',
          }}
          className={`absolute rounded-full pointer-events-none ${auraSizes} z-0`}
        />
      )}

      {/* 2. Selectable Backdrop Frame Shapes */}
      {showRings && frameStyle === 'orbit' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-[1]">
          <div
            className={`rounded-full border border-theme-primary/35 ${
              isHero ? 'w-[270px] h-[270px] xs:w-[320px] xs:h-[320px] sm:w-[390px] sm:h-[390px]' : 'w-[250px] h-[250px] sm:w-[330px] sm:h-[330px]'
            } shadow-[0_0_45px_rgba(var(--theme-primary-rgb),0.45),inset_0_0_35px_rgba(var(--theme-secondary-rgb),0.2)]`}
          />
          <div
            className={`absolute rounded-full border border-dashed border-theme-secondary/25 animate-spin-slow ${
              isHero ? 'w-[310px] h-[310px] xs:w-[360px] xs:h-[360px] sm:w-[440px] sm:h-[440px]' : 'w-[290px] h-[290px] sm:w-[370px] sm:h-[370px]'
            }`}
          />
        </div>
      )}

      {showRings && frameStyle === 'double-ring' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-[1]">
          <div
            className={`rounded-full border-2 border-theme-primary/45 ${
              isHero ? 'w-[255px] h-[255px] xs:w-[300px] xs:h-[300px] sm:w-[365px] sm:h-[365px]' : 'w-[235px] h-[235px] sm:w-[310px] sm:h-[310px]'
            } shadow-[0_0_40px_rgba(var(--theme-primary-rgb),0.4),inset_0_0_30px_rgba(var(--theme-primary-rgb),0.2)]`}
          />
          <div
            className={`absolute rounded-full border border-theme-secondary/35 ${
              isHero ? 'w-[295px] h-[295px] xs:w-[345px] xs:h-[345px] sm:w-[420px] sm:h-[420px]' : 'w-[275px] h-[275px] sm:w-[355px] sm:h-[355px]'
            } shadow-[0_0_30px_rgba(var(--theme-secondary-rgb),0.25)]`}
          />
        </div>
      )}

      {showRings && frameStyle === 'rounded-frame' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-[1]">
          <div
            className={`rounded-[3rem] border border-theme-primary/40 bg-gradient-to-b from-theme-primary/10 via-transparent to-transparent ${
              isHero ? 'w-[260px] h-[280px] xs:w-[305px] xs:h-[330px] sm:w-[370px] sm:h-[400px]' : 'w-[240px] h-[265px] sm:w-[315px] sm:h-[345px]'
            } shadow-[0_0_45px_rgba(var(--theme-primary-rgb),0.32),inset_0_0_32px_rgba(var(--theme-secondary-rgb),0.14)]`}
          />
        </div>
      )}

      {showRings && frameStyle === 'diamond-glow' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-[1]">
          <div
            className={`rotate-45 rounded-[2.5rem] border border-theme-primary/40 ${
              isHero ? 'w-[215px] h-[215px] xs:w-[255px] xs:h-[255px] sm:w-[305px] sm:h-[305px]' : 'w-[200px] h-[200px] sm:w-[260px] sm:h-[260px]'
            } shadow-[0_0_42px_rgba(var(--theme-primary-rgb),0.35),inset_0_0_28px_rgba(var(--theme-secondary-rgb),0.15)]`}
          />
          <div
            className={`absolute rotate-45 rounded-[2.5rem] border border-dashed border-theme-secondary/25 ${
              isHero ? 'w-[245px] h-[245px] xs:w-[290px] xs:h-[290px] sm:w-[345px] sm:h-[345px]' : 'w-[230px] h-[230px] sm:w-[295px] sm:h-[295px]'
            }`}
          />
        </div>
      )}

      {/* 3. Portrait Silhouette + Feathered Edges + Cinematic Face Lighting */}
      <motion.div
        style={isFinePointer ? { rotateX, rotateY, y: scrollParallaxY } : undefined}
        transition={{ type: 'spring', damping: 20, stiffness: 200 }}
        className="relative z-10 w-full h-full flex items-center justify-center overflow-visible transform-gpu"
      >
        {/* Isolated & Feathered Portrait Container (nested single masks — 100% iOS Safari safe) */}
        <div
          className="relative w-full h-full flex items-center justify-center"
          style={{
            maskImage:
              'radial-gradient(ellipse 78% 82% at 50% 48%, #000 48%, rgba(0,0,0,0.65) 68%, transparent 94%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 78% 82% at 50% 48%, #000 48%, rgba(0,0,0,0.65) 68%, transparent 94%)',
          }}
        >
          <div
            className="relative w-full h-full flex items-center justify-center"
            style={{
              maskImage:
                'linear-gradient(to bottom, transparent 0%, #000 8%, #000 82%, transparent 98%)',
              WebkitMaskImage:
                'linear-gradient(to bottom, transparent 0%, #000 8%, #000 82%, transparent 98%)',
            }}
          >
            {/* Main Portrait with Balanced Cinematic Color Grading */}
            <img
              src={imageUrl}
              alt={alt}
              loading={isHero ? 'eager' : 'lazy'}
              fetchPriority={isHero ? 'high' : 'auto'}
              decoding="async"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.onerror = null;
                target.src = '/my_transparent.png';
              }}
              style={{
                transform: `scale(${effectiveScale}) translateY(${offsetY}px)`,
                transformOrigin: 'center center',
                filter: 'contrast(1.06) saturate(1.04) brightness(1.01)',
              }}
              className="max-h-full max-w-full w-auto object-contain object-center transition-transform duration-200 pointer-events-none relative z-10"
            />

            {/* Masked Foreground Cinematic Lighting (Desktop fine-pointer only to avoid WebKit WebP mask issues) */}
            {isFinePointer && (
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none z-20 overflow-hidden"
                style={{
                  transform: `scale(${effectiveScale}) translateY(${offsetY}px)`,
                  transformOrigin: 'center center',
                  maskImage: `url("${imageUrl}")`,
                  WebkitMaskImage: `url("${imageUrl}")`,
                  maskSize: 'contain',
                  WebkitMaskSize: 'contain',
                  maskPosition: 'center center',
                  WebkitMaskPosition: 'center center',
                  maskRepeat: 'no-repeat',
                  WebkitMaskRepeat: 'no-repeat',
                }}
              >
                {/* Focused Theme Key Light on face & cheekbone (mouse-reactive on desktop) */}
                <motion.div
                  style={{
                    x: lightX,
                    y: lightY,
                    background:
                      'radial-gradient(ellipse 46% 40% at 58% 30%, rgba(var(--theme-secondary-rgb), 0.36) 0%, rgba(var(--theme-primary-rgb), 0.16) 48%, transparent 78%)',
                    mixBlendMode: 'soft-light',
                  }}
                  className="absolute inset-[-8%]"
                />

                {/* Subtle Theme Rim Light along right shoulder & cheek without washing out hair */}
                <div
                  style={{
                    background:
                      'radial-gradient(ellipse 35% 58% at 78% 48%, rgba(var(--theme-secondary-rgb), 0.24) 0%, transparent 70%)',
                    mixBlendMode: 'soft-light',
                  }}
                  className="absolute inset-0"
                />

                {/* Subtle Cool Teal Shadow Fill on opposite side for Teal & Orange contrast */}
                <div
                  style={{
                    background:
                      'radial-gradient(ellipse 52% 60% at 20% 44%, rgba(56, 189, 248, 0.16) 0%, transparent 65%)',
                    mixBlendMode: 'soft-light',
                  }}
                  className="absolute inset-0"
                />
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {/* 4. On-Avatar Quick Edit Trigger Button */}
      {showEditButton && onEditClick && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onEditClick();
          }}
          className="absolute top-3 end-3 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#050505]/85 hover:bg-gradient-to-r hover:from-theme-primary hover:to-theme-secondary border border-theme-primary/40 text-theme-secondary hover:text-white text-xs font-mono font-bold shadow-[0_0_20px_rgba(var(--theme-primary-rgb),0.45)] backdrop-blur-md transition-all duration-300 hover:scale-105 cursor-pointer"
          title="تعديل وضبط الصورة"
        >
          <Camera className="w-3.5 h-3.5" />
          <span>تعديل الصورة</span>
        </button>
      )}
    </div>
  );
};

export default SignatureGlowAvatar;
