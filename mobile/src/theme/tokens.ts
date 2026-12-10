/**
 * Visual design tokens calibrated against the reference video frames.
 * Values are centralized here for consistent refinement across all screens.
 */
export const COLORS = {
  background: '#FFFFFF',
  surfaceSubtle: '#F7F7FC',
  surfaceCard: '#FFFFFF',
  surfaceRowHover: '#F3F4FB',
  primaryBlue: '#2940F5',
  primaryBluePressed: '#1F33D6',
  primaryBlueDark: '#1E32D0',
  lavenderAccent: '#ECECFA',
  lavenderSoft: '#F2F3FC',
  lavenderChipText: '#2E3FE8',
  textPrimary: '#20212B',
  textSecondary: '#8C8D9D',
  textMuted: '#A5A6B5',
  borderLight: '#ECECF5',
  borderSubtle: '#F0F0F8',
  dangerSoft: '#FDECEE',
  dangerText: '#D94352',
  successSoft: '#E8F7EE',
  successText: '#1A8A4B',
  warningSoft: '#FFF4E5',
  warningText: '#B76E00',
  scannerOverlayControl: 'rgba(255, 255, 255, 0.24)',
  scannerOverlayBorder: 'rgba(255, 255, 255, 0.35)',
  scannerDarkScrim: 'rgba(12, 14, 24, 0.35)',
  badgeTintLavender: '#ECECFA',
  badgeTintPeach: '#FBECE8',
  badgeTintRose: '#FBEAF2',
  badgeTintMint: '#E8F5EE',
  white: '#FFFFFF',
} as const;

export const TYPOGRAPHY = {
  screenTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '600' as const,
  },
  invoiceHeroTotal: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700' as const,
  },
  dashboardHeroTotal: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700' as const,
  },
  bodyMedium: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '500' as const,
  },
  bodyRegular: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '400' as const,
  },
  bodyCompact: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500' as const,
  },
  meta: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '400' as const,
  },
  micro: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '500' as const,
  },
} as const;

export const RADII = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  pill: 999,
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
} as const;
