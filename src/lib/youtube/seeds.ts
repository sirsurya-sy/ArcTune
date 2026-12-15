import type { Track } from '@/types/music';
import { buildYouTubeThumbnailUrl } from '@/lib/youtube/parsers';

export interface CuratedShelf {
  id: string;
  title: string;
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
    title: 'Elektronik & Synth',
    tracks: CURATED_GLOBAL_TRACKS.filter((track) => track.category === 'Electronic'),
  },
  {
    id: 'global-hits',
    title: 'Hits Dunia & Klasik',
    tracks: CURATED_GLOBAL_TRACKS.filter(
      (track) => track.category === 'Global Pop' || track.category === 'Rock & Classics',
    ),
  },
  {
    id: 'focus-chill',
    title: 'Fokus & Larut Malam',
    tracks: CURATED_GLOBAL_TRACKS.filter(
      (track) => track.category === 'Focus & Chill' || track.id === 'fzQ6gRAEoy0',
    ),
  },
];

export const RELATED_MOOD_POOL: readonly Track[] = [
  ...CURATED_GLOBAL_TRACKS,
  makeSeedTrack('lTRiuFIWV54', '1 A.M Study Session - lofi hip hop chill beats', 'Lofi Girl', 'Focus & Chill'),
  makeSeedTrack('5qap5aO4i9A', 'chill synthwave radio - late night focus', 'Lofi Girl', 'Focus & Chill'),
  makeSeedTrack('rUxyKA_-grg', 'chill beats for coding and focus', 'Lofi Girl', 'Focus & Chill'),
  makeSeedTrack('B9synWjqBn8', 'Rex Orange County - Best Friend', 'Rex Orange County', 'Indie & Chill'),
  makeSeedTrack('LHCob76kigA', 'Lukas Graham - 7 Years', 'Lukas Graham', 'Indie & Chill'),
  makeSeedTrack('uelHwf8o7_U', 'Eminem - Love The Way You Lie ft. Rihanna', 'EminemMusic', 'Global Pop'),
  makeSeedTrack('8UVNT4wvIGY', 'Gotye - Somebody That I Used To Know', 'gotyemusic', 'Indie & Chill'),
  makeSeedTrack('ktvTqknDobU', 'Imagine Dragons - Radioactive', 'ImagineDragons', 'Rock & Classics'),
  makeSeedTrack('hT_nvWreIhg', 'OneRepublic - Counting Stars', 'OneRepublic', 'Global Pop'),
  makeSeedTrack('RgKAFK5djSk', 'Wiz Khalifa - See You Again ft. Charlie Puth', 'Wiz Khalifa', 'Global Pop'),
  makeSeedTrack('HCjNJDNzw8Y', 'Camila Cabello - Havana', 'Camila Cabello', 'Global Pop'),
  makeSeedTrack('pRpeEdMmmQ0', 'Shakira - Waka Waka', 'Shakira', 'Global Pop'),
  makeSeedTrack('SlPhMPnQ58k', 'Maroon 5 - Memories', 'Maroon 5', 'Indie & Chill'),
  makeSeedTrack('papuvlVeZg8', 'Clean Bandit - Rockabye', 'Clean Bandit', 'Electronic'),
  makeSeedTrack('M-P4QBt-FWw', 'Alan Walker & K-391 - Ignite', 'Alan Walker', 'Electronic'),
  makeSeedTrack('u6wOyMUs74I', 'keshi - LIMBO', 'keshi', 'R&B & Soul'),
  makeSeedTrack('_N6vSc_mT6I', 'Tulus - Hati-Hati di Jalan', 'Tulus', 'Indonesian Pop'),
  makeSeedTrack('zyLmavBAY7k', 'Tulus - Teh Hijau', 'Tulus', 'Indonesian Pop'),
  makeSeedTrack('fT5PiiQ0VXg', 'Tulus - Interaksi', 'Tulus', 'Indonesian Pop'),
  makeSeedTrack('Wc2ykyBEgIw', 'Tulus - Kelana', 'Tulus', 'Indonesian Pop'),
];
