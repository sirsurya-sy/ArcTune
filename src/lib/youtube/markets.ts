import type { MarketDescriptor, RegionCode } from '@/types/music';

/** Separate official YouTube Data API regional music markets (never mixed into a combined global ranking). */
export const YOUTUBE_SUPPORTED_MARKETS: readonly MarketDescriptor[] = [
  { code: 'ID', label: 'Indonesia', countryName: 'Indonesia' },
  { code: 'US', label: 'United States', countryName: 'United States' },
  { code: 'JP', label: 'Japan', countryName: 'Japan' },
  { code: 'KR', label: 'South Korea', countryName: 'South Korea' },
  { code: 'GB', label: 'United Kingdom', countryName: 'United Kingdom' },
] as const;

export const MARKET_BY_CODE: Record<RegionCode, MarketDescriptor> = {
  ID: YOUTUBE_SUPPORTED_MARKETS[0],
  US: YOUTUBE_SUPPORTED_MARKETS[1],
  JP: YOUTUBE_SUPPORTED_MARKETS[2],
  KR: YOUTUBE_SUPPORTED_MARKETS[3],
  GB: YOUTUBE_SUPPORTED_MARKETS[4],
};

export function normalizeRegionCode(raw: string | null | undefined, fallback: RegionCode = 'US'): RegionCode {
  const upper = raw?.trim().toUpperCase();
  if (upper === 'ID' || upper === 'US' || upper === 'JP' || upper === 'KR' || upper === 'GB') {
    return upper;
  }
  return fallback;
}
