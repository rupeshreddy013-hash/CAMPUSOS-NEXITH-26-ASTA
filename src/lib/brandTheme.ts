import type { CSSProperties } from 'react';
import type { CollegeBrandTheme, CollegeSiteConfig } from '../types/campus';

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function normalizeHex(input: string | undefined, fallback: string): string {
  if (!input) return fallback;
  const trimmed = input.trim();
  if (HEX_RE.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = normalizeHex(hex, '#0F172A').slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export function pickReadableTextColor(bgHex: string): string {
  const whiteContrast = contrastRatio(bgHex, '#FFFFFF');
  const darkContrast = contrastRatio(bgHex, '#0F172A');
  return whiteContrast >= darkContrast ? '#FFFFFF' : '#0F172A';
}

export function buildDefaultThemeFromSite(site: CollegeSiteConfig): CollegeBrandTheme {
  const isLightTemplate = site.templateId === 'academic-classic';
  const primary = normalizeHex(site.primaryColor, '#7C3AED');
  const secondary = normalizeHex(site.secondaryColor, '#2563EB');
  if (site.brandTheme) {
    return ensureAccessibleTheme(site.brandTheme);
  }
  if (isLightTemplate) {
    return {
      primaryColor: primary,
      secondaryColor: secondary,
      accentColor: secondary,
      backgroundColor: '#F8FAFC',
      surfaceColor: '#FFFFFF',
      textColor: '#0F172A',
      appearance: 'light',
      fontPreset: 'academic-editorial',
      headerStyle: 'classic',
      footerStyle: 'columns',
      buttonStyle: 'soft',
    };
  }
  return {
    primaryColor: primary,
    secondaryColor: secondary,
    accentColor: secondary,
    backgroundColor: '#080D1C',
    surfaceColor: '#10162B',
    textColor: '#F1F5F9',
    appearance: 'dark',
    fontPreset: 'modern-institutional',
    headerStyle: 'classic',
    footerStyle: 'columns',
    buttonStyle: 'rounded',
  };
}

export function ensureAccessibleTheme(theme: CollegeBrandTheme): CollegeBrandTheme {
  const appearance = theme.appearance === 'light' ? 'light' : 'dark';
  const bg = normalizeHex(
    theme.backgroundColor,
    appearance === 'light' ? '#F8FAFC' : '#080D1C'
  );
  const surface = normalizeHex(
    theme.surfaceColor,
    appearance === 'light' ? '#FFFFFF' : '#10162B'
  );
  let text = normalizeHex(
    theme.textColor,
    appearance === 'light' ? '#0F172A' : '#F1F5F9'
  );
  if (contrastRatio(bg, text) < 4.5) {
    text = pickReadableTextColor(bg);
  }
  return {
    ...theme,
    primaryColor: normalizeHex(theme.primaryColor, '#1D4ED8'),
    secondaryColor: normalizeHex(theme.secondaryColor, '#0F172A'),
    accentColor: normalizeHex(theme.accentColor, '#D97706'),
    backgroundColor: bg,
    surfaceColor: surface,
    textColor: text,
    appearance,
  };
}

export function getFontFamilyForPreset(
  preset: CollegeBrandTheme['fontPreset']
): string {
  switch (preset) {
    case 'academic-editorial':
      return "'Georgia', 'Playfair Display', 'Times New Roman', serif";
    case 'technical-crisp':
      return "'DM Sans', 'Manrope', system-ui, sans-serif";
    default:
      return "'Plus Jakarta Sans', 'DM Sans', system-ui, sans-serif";
  }
}

export function getButtonRadiusClass(style: CollegeBrandTheme['buttonStyle']): string {
  if (style === 'sharp') return 'rounded-sm';
  if (style === 'soft') return 'rounded-full';
  return 'rounded-xl';
}

export function buildSiteThemeStyle(theme: CollegeBrandTheme): CSSProperties {
  const safe = ensureAccessibleTheme(theme);
  const isLight = safe.appearance === 'light';
  const primaryFg = pickReadableTextColor(safe.primaryColor);
  return {
    ['--bg-canvas' as string]: safe.backgroundColor,
    ['--bg-surface' as string]: safe.surfaceColor,
    ['--bg-surface-elevated' as string]: isLight ? '#F1F5F9' : '#161F3B',
    ['--text-primary' as string]: safe.textColor,
    ['--text-secondary' as string]: isLight ? '#334155' : '#CBD5E1',
    ['--text-muted' as string]: isLight ? '#64748B' : '#94A3B8',
    ['--border-card' as string]: isLight ? 'rgba(15, 23, 42, 0.12)' : 'rgba(255, 255, 255, 0.10)',
    ['--border-subtle' as string]: isLight ? 'rgba(15, 23, 42, 0.18)' : 'rgba(255, 255, 255, 0.16)',
    ['--site-primary' as string]: safe.primaryColor,
    ['--site-primary-fg' as string]: primaryFg,
    ['--site-secondary' as string]: safe.secondaryColor,
    ['--site-accent' as string]: safe.accentColor,
    fontFamily: getFontFamilyForPreset(safe.fontPreset),
  };
}

export function buildProxiedImageUrl(rawUrl: string): string {
  return `/api/discovery/image-proxy?url=${encodeURIComponent(rawUrl)}`;
}
