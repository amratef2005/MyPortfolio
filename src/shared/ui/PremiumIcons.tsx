import React from 'react';

interface IconProps {
  className?: string;
}

/**
 * Custom duotone hexagonal identity emblem for "About Me & Specialization".
 */
export const AboutEmblemIcon: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M12 2.5L20 7.1V16.9L12 21.5L4 16.9V7.1L12 2.5Z"
      fill="currentColor"
      fillOpacity="0.18"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
    <circle cx="12" cy="9.5" r="2.35" stroke="currentColor" strokeWidth="1.75" />
    <path
      d="M7.8 16.4C8.6 14.3 10.1 13.4 12 13.4C13.9 13.4 15.4 14.3 16.2 16.4"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Custom duotone architectural braces emblem for "Technical Skills & Capabilities".
 */
export const SkillsEmblemIcon: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect
      x="3"
      y="3.5"
      width="18"
      height="17"
      rx="4.5"
      fill="currentColor"
      fillOpacity="0.16"
      stroke="currentColor"
      strokeWidth="1.75"
    />
    <path
      d="M9.5 8.5L6.75 12L9.5 15.5"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M14.5 8.5L17.25 12L14.5 15.5"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12.9 7.8L11.1 16.2"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Custom duotone rosette seal for "Verified Credentials & Certificates".
 */
export const CredentialsSealIcon: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M12 2.5L14.3 4.3L17.2 4L18.3 6.7L20.8 8.2L20.2 11.1L21.5 13.7L19.4 15.7L19.2 18.6L16.3 19.3L14.5 21.5L12 20.3L9.5 21.5L7.7 19.3L4.8 18.6L4.6 15.7L2.5 13.7L3.8 11.1L3.2 8.2L5.7 6.7L6.8 4L9.7 4.3L12 2.5Z"
      fill="currentColor"
      fillOpacity="0.18"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
    />
    <path
      d="M9 12.2L11.1 14.3L15.3 9.9"
      stroke="currentColor"
      strokeWidth="1.95"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Custom duotone verified shield crest for certificate metadata pills.
 */
export const VerifiedCrestIcon: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M12 2.75L19.25 5.6V11.6C19.25 16.15 16.15 19.95 12 21.35C7.85 19.95 4.75 16.15 4.75 11.6V5.6L12 2.75Z"
      fill="currentColor"
      fillOpacity="0.2"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
    <path
      d="M9.1 12.1L11.15 14.15L15.1 10"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

interface PremiumBadgePillProps {
  icon: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * Glassmorphic section badge pill with an illuminated icon medallion.
 */
export const PremiumBadgePill: React.FC<PremiumBadgePillProps> = ({
  icon,
  children,
  className = '',
}) => (
  <div
    className={`premium-badge-pill inline-flex items-center gap-2.5 ps-1.5 pe-3.5 py-1 rounded-full text-theme-secondary text-xs font-mono ${className}`}
  >
    <span className="w-5 h-5 rounded-full bg-theme-primary/15 border border-theme-primary/35 flex items-center justify-center text-theme-primary shadow-[0_0_12px_rgba(var(--theme-primary-rgb),0.32)] shrink-0">
      {icon}
    </span>
    <span className="tracking-tight">{children}</span>
  </div>
);
