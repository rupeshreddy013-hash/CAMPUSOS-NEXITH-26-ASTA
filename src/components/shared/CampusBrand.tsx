import React, { Component, ReactNode, useState } from 'react';
import { GraduationCap, ImageIcon } from 'lucide-react';

export function CampusLogo({
  subtitle = false,
  compact = false,
  brandText = 'CampusOS',
  accentColor = '#7C3AED',
}: {
  subtitle?: boolean;
  compact?: boolean;
  brandText?: string;
  accentColor?: string;
}) {
  return (
    <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <div
        className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-lg"
        style={{
          background: `linear-gradient(135deg, ${accentColor} 0%, #A855F7 65%, #2563EB 100%)`,
          boxShadow: `0 0 22px -6px ${accentColor}`,
        }}
      >
        <GraduationCap className="h-5 w-5" />
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-[17px] font-bold tracking-tight text-[var(--text-primary)]">
            {brandText}
          </span>
          {subtitle && (
            <span className="mt-1 text-[10px] font-medium text-[var(--text-muted)]">
              Unified Campus Platform
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function NeonWaveBackground({ className = '' }: { className?: string }) {
  return (
    <div className={`hero-wave-container absolute inset-0 overflow-hidden ${className}`} aria-hidden="true">
      <div
        className="absolute -left-32 top-6 h-80 w-80 rounded-full blur-[110px]"
        style={{ background: 'rgba(124, 58, 237, 0.36)' }}
      />
      <div
        className="absolute right-[-60px] top-12 h-96 w-96 rounded-full blur-[120px]"
        style={{ background: 'rgba(37, 99, 235, 0.36)' }}
      />
      <div
        className="absolute left-1/3 bottom-12 h-64 w-96 rounded-full blur-[110px]"
        style={{ background: 'rgba(217, 70, 239, 0.24)' }}
      />
      <svg
        viewBox="0 0 1440 420"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute bottom-0 left-0 w-full min-w-[1100px] h-[340px]"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="campusWaveA" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.9" />
            <stop offset="32%" stopColor="#7C3AED" stopOpacity="0.95" />
            <stop offset="62%" stopColor="#D946EF" stopOpacity="0.88" />
            <stop offset="82%" stopColor="#F59E0B" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#2563EB" stopOpacity="0.85" />
          </linearGradient>
          <linearGradient id="campusWaveB" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.5" />
            <stop offset="45%" stopColor="#A855F7" stopOpacity="0.75" />
            <stop offset="78%" stopColor="#EC4899" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0.65" />
          </linearGradient>
          <filter id="waveGlow" x="-10%" y="-40%" width="120%" height="180%">
            <feGaussianBlur stdDeviation="14" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <path
          d="M-40 270 C190 360, 410 170, 690 250 C960 328, 1180 120, 1480 215 L1480 420 L-40 420 Z"
          fill="url(#campusWaveA)"
          fillOpacity="0.22"
        />
        <path
          d="M-40 260 C210 355, 420 155, 700 245 C980 335, 1180 115, 1480 205"
          stroke="url(#campusWaveA)"
          strokeWidth="6"
          filter="url(#waveGlow)"
          fill="none"
        />
        <path
          d="M-40 292 C230 190, 470 330, 740 210 C1010 92, 1210 260, 1480 175"
          stroke="url(#campusWaveB)"
          strokeWidth="4"
          filter="url(#waveGlow)"
          fill="none"
        />
      </svg>
    </div>
  );
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  proxyFallback = false,
  altSources = [],
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  proxyFallback?: boolean;
  altSources?: string[];
}) {
  const candidates = React.useMemo(() => {
    const rawList = [src, ...altSources].filter((u) => Boolean(u && u.trim()));
    const unique = Array.from(new Set(rawList));
    const expanded: string[] = [];
    for (const u of unique) {
      expanded.push(u);
      if (proxyFallback && /^https?:\/\//i.test(u)) {
        expanded.push(`/api/discovery/image-proxy?url=${encodeURIComponent(u)}`);
      }
    }
    return expanded;
  }, [src, altSources, proxyFallback]);

  const [idx, setIdx] = useState(0);

  React.useEffect(() => {
    setIdx(0);
  }, [src]);

  const currentSrc = candidates[idx];

  if (!currentSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#171d36] via-[#221949] to-[#11162b] text-[var(--text-muted)] ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageIcon className="h-8 w-8 text-[#A855F7]/70" />
        {fallbackTitle && (
          <span className="mt-2 px-3 text-center text-xs font-medium text-[var(--text-secondary)]">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setIdx((prev) => prev + 1)}
      className={className}
    />
  );
}

export class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-6 text-[var(--text-primary)]">
          <div className="campus-card-glow max-w-lg p-8 text-center">
            <h2 className="text-xl font-bold">Something went wrong</h2>
            <p className="mt-2 text-sm text-[var(--text-muted)] break-words">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="campus-btn-primary mt-6 rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              Reload CampusOS
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
