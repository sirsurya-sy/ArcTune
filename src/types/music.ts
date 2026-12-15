export type RepeatMode = 'off' | 'all' | 'one';
export type CountryMarketCode = 'ID' | 'US' | 'JP' | 'KR' | 'GB';
export type RegionCode = 'GLOBAL' | CountryMarketCode;

export interface MarketDescriptor {
  code: RegionCode;
  label: string;
  countryName: string;
}

export interface Track {
  id: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string;
  durationSec: number;
  category?: string;
  fallbackIds?: string[];
  viewCount?: number;
  publishedAt?: string;
  language?: 'id' | 'en' | 'ko' | 'ja' | 'es' | 'other';
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  coverUrl?: string;
  tracks: Track[];
  createdAt: number;
  updatedAt: number;
}

export type ApiSource = 'youtube-api' | 'oembed' | 'curated-fallback' | 'cache';

export interface ApiSuccess<T> {
  ok: true;
  data: T;
  cached: boolean;
  source: ApiSource;
}

export interface ApiError {
  ok: false;
  error: {
    code: string;
    message: string;
  };
}

export type ApiResult<T> = ApiSuccess<T> | ApiError;
