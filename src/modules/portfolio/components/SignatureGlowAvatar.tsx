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
  const auraX = useTransform(smoothX, [-0.5, 0.5], [-14, 14]);
  const auraY = useTransform(smoothY, [-0.5, 0.5], [-14, 14]);
  const lightX = useTransform(smoothX, [-0.5, 0.5], [-28, 28]);
  const lightY = useTransform(smoothY, [-0.5, 0.5], [-20, 20]);

  const handleMouseEnter = () => {
    if (!isFinePointer || !containerRef.current) return;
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
    rectRef.current = null;
    mouseX.set(0);
    mouseY.set(0);
  };

  // Dimensions based on variant
  const isHero = variant === 'hero';
  const isAbout = variant === 'about';

  const containerSizes = isHero
    ? 'w-[300px] h-[340px] xs:w-[350px] xs:h-[400px] sm:w-[420px] sm:h-[480px] lg:w-[450px] lg:h-[520px]'
    : isAbout
    ? 'w-[280px] h-[320px] xs:w-[320px] xs:h-[370px] sm:w-[380px] sm:h-[440px]'
    : 'w-10 h-10';

  const auraSizes = isHero
    ? 'w-[260px] h-[260px] xs:w-[310px] xs:h-[310px] sm:w-[380px] sm:h-[380px]'
    : 'w-[240px] h-[240px] sm:w-[320px] sm:h-[320px]';

  return (
    <div
      ref={containerRef}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative flex items-center justify-center select-none ${containerSizes} ${className}`}
      style={{ perspective: 1000 }}
    >
      {/* 1. Optimized Studio Backlight Aura (Pure circular radial glow — no rectangular top box) */}
      {showRings && frameStyle !== 'none' && (
        <motion.div
          style={{
            x: isFinePointer ? auraX : 0,
            y: isFinePointer ? auraY : 0,
            opacity: Math.min(1.5, Math.max(0.3, glowIntensity)),
          }}
          className={`absolute rounded-full pointer-events-none ${auraSizes} z-0`}
        >
          <div
            className="w-full h-full rounded-full animate-breathe"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, rgba(var(--theme-secondary-rgb), 0.78) 0%, rgba(var(--theme-primary-rgb), 0.44) 34%, rgba(var(--theme-accent-rgb), 0.14) 56%, transparent 72%)',
              filter: `blur(${Math.min(36, Math.round(28 * glowIntensity))}px)`,
            }}
          />
        </motion.div>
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
        className="relative z-10 w-full h-full flex items-end justify-center overflow-visible transform-gpu"
      >
        {/* Isolated & Feathered Portrait Container (nested single masks — 100% iOS Safari safe) */}
        <div
          className="relative w-full h-full flex items-end justify-center"
          style={{
            maskImage:
              'radial-gradient(ellipse 68% 72% at 50% 48%, #000 42%, rgba(0,0,0,0.6) 62%, transparent 88%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 68% 72% at 50% 48%, #000 42%, rgba(0,0,0,0.6) 62%, transparent 88%)',
          }}
        >
          <div
            className="relative w-full h-full flex items-end justify-center"
            style={{
              maskImage:
                'linear-gradient(to bottom, transparent 0%, #000 10%, #000 72%, transparent 96%)',
              WebkitMaskImage:
                'linear-gradient(to bottom, transparent 0%, #000 10%, #000 72%, transparent 96%)',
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
                transform: `scale(${scale}) translateY(${offsetY}px)`,
                transformOrigin: 'bottom center',
                filter: 'contrast(1.06) saturate(1.04) brightness(1.01)',
              }}
              className="max-h-full max-w-full w-auto object-contain object-bottom transition-transform duration-200 pointer-events-none relative z-10"
            />

            {/* Masked Foreground Cinematic Lighting (Desktop fine-pointer only to avoid WebKit WebP mask issues) */}
            {isFinePointer && (
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none z-20 overflow-hidden"
                style={{
                  transform: `scale(${scale}) translateY(${offsetY}px)`,
                  transformOrigin: 'bottom center',
                  maskImage: `url("${imageUrl}")`,
                  WebkitMaskImage: `url("${imageUrl}")`,
                  maskSize: 'contain',
                  WebkitMaskSize: 'contain',
                  maskPosition: 'bottom center',
                  WebkitMaskPosition: 'bottom center',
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
