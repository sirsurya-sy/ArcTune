import type { CountryMarketCode, MarketDescriptor, RegionCode } from '@/types/music';

/** Individual official YouTube Data API country music feeds queried for daily trends. */
export const GLOBAL_SOURCE_MARKETS: readonly CountryMarketCode[] = ['US', 'GB', 'JP', 'KR'] as const;

export const YOUTUBE_SUPPORTED_MARKETS: readonly MarketDescriptor[] = [
  { code: 'ID', label: 'Indonesia', countryName: 'Indonesia' },
  { code: 'US', label: 'United States', countryName: 'United States' },
  { code: 'JP', label: 'Japan', countryName: 'Japan' },
  { code: 'KR', label: 'South Korea', countryName: 'South Korea' },
  { code: 'GB', label: 'United Kingdom', countryName: 'United Kingdom' },
] as const;

/** Homepage selector shows only Global (US + UK + JP + KR combined) and Indonesia. */
export const SELECTOR_MARKETS: readonly MarketDescriptor[] = [
  { code: 'GLOBAL', label: 'Global', countryName: 'Global (US, UK, JP, KR)' },
  { code: 'ID', label: 'Indonesia', countryName: 'Indonesia' },
] as const;

export const MARKET_BY_CODE: Record<RegionCode, MarketDescriptor> = {
  GLOBAL: SELECTOR_MARKETS[0],
  ID: YOUTUBE_SUPPORTED_MARKETS[0],
  US: YOUTUBE_SUPPORTED_MARKETS[1],
  JP: YOUTUBE_SUPPORTED_MARKETS[2],
  KR: YOUTUBE_SUPPORTED_MARKETS[3],
  GB: YOUTUBE_SUPPORTED_MARKETS[4],
};

export function normalizeRegionCode(raw: string | null | undefined, fallback: RegionCode = 'GLOBAL'): RegionCode {
  const upper = raw?.trim().toUpperCase();
  if (upper === 'GLOBAL' || upper === 'ALL') return 'GLOBAL';
  if (upper === 'ID' || upper === 'US' || upper === 'JP' || upper === 'KR' || upper === 'GB') {
    return upper;
  }
  return fallback;
}
