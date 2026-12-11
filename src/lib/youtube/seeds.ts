import type { Track } from '@/types/music';
import { buildYouTubeThumbnailUrl } from '@/lib/youtube/parsers';

export interface CuratedShelf {
  id: string;
  title: string;
  subtitle: string;
  tracks: Track[];
}

const makeSeedTrack = (
  id: string,
  title: string,
  channelTitle: string,
  category: string,
): Track => ({
  id,
  title,
  channelTitle,
  thumbnailUrl: buildYouTubeThumbnailUrl(id),
  durationSec: 0,
  category,
});

export const CURATED_GLOBAL_TRACKS: readonly Track[] = [
  makeSeedTrack('K4DyBUG242c', 'Cartoon, Jéja - On & On (feat. Daniel Levi)', 'NoCopyrightSounds', 'Electronic'),
  makeSeedTrack('3nQNiWdeH2Q', 'Janji - Heroes Tonight (feat. Johnning)', 'NoCopyrightSounds', 'Electronic'),
  makeSeedTrack('__CRWE-L45k', 'Electro-Light - Symbolism', 'NoCopyrightSounds', 'Electronic'),
  makeSeedTrack('fzQ6gRAEoy0', 'Porter Robinson & Madeon - Shelter', 'Porter Robinson', 'Electronic'),
  makeSeedTrack('60ItHLz5WEA', 'Alan Walker - Faded', 'Alan Walker', 'Global Pop'),
  makeSeedTrack('4NRXx6U8ABQ', 'The Weeknd - Blinding Lights', 'TheWeekndVEVO', 'Global Pop'),
  makeSeedTrack('JGwWNGJdvx8', 'Ed Sheeran - Shape of You', 'Ed Sheeran', 'Global Pop'),
  makeSeedTrack('dvgZkm1xWPE', 'Coldplay - Viva La Vida', 'Coldplay', 'Global Pop'),
  makeSeedTrack('FGBhQbmPwH8', 'Daft Punk - One More Time', 'Daft Punk', 'Electronic'),
  makeSeedTrack('5NV6Rdv1a3I', 'Daft Punk - Get Lucky (feat. Pharrell Williams)', 'DaftPunkVEVO', 'Global Pop'),
  makeSeedTrack('kXYiU_JCYtU', 'Linkin Park - Numb', 'Linkin Park', 'Rock & Classics'),
  makeSeedTrack('4xDzrJKXOOY', 'synthwave radio - beats to chill/game to', 'Lofi Girl', 'Focus & Chill'),
];

export const CURATED_SHELVES: readonly CuratedShelf[] = [
  {
    id: 'electronic-ncs',
    title: 'Electronic & Synth Rotation',
    subtitle: 'Musik elektronik global yang ramah embed tanpa batas pemutaran',
    tracks: CURATED_GLOBAL_TRACKS.filter((track) => track.category === 'Electronic'),
  },
  {
    id: 'global-hits',
    title: 'Global Hits & Classics',
    subtitle: 'Pilihan lagu populer dunia untuk didengarkan kapan saja',
    tracks: CURATED_GLOBAL_TRACKS.filter(
      (track) => track.category === 'Global Pop' || track.category === 'Rock & Classics',
    ),
  },
  {
    id: 'focus-chill',
    title: 'Focus & Late Night',
    subtitle: 'Stream instrumental dan synthwave untuk kerja atau santai',
    tracks: CURATED_GLOBAL_TRACKS.filter(
      (track) => track.category === 'Focus & Chill' || track.id === 'fzQ6gRAEoy0',
    ),
  },
];
