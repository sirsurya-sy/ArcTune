import type { RegionCode } from '@/types/music';

export type LanguageCode = 'en' | 'id';

export interface Messages {
  nav: {
    mainLabel: string;
    home: string;
    categories: string;
    artists: string;
    library: string;
    playlists: string;
    openPlaylists: string;
    collapsePlaylists: string;
    allLibrary: string;
    noPlaylistsYet: string;
    settings: string;
    mobileNav: string;
    resizeSidebar: string;
  };
  header: {
    searchPlaceholder: string;
    searchLabel: string;
    clearSearch: string;
    languageLabel: string;
    englishShort: string;
    indonesianShort: string;
    englishName: string;
    indonesianName: string;
    settingsButtonLabel: string;
    mobileSettingsLabel: string;
    hideRightPanel: string;
    showRightPanel: string;
    likedSongsAria: string;
  };
  likedPage: {
    title: string;
    listAria: string;
  };
  search: {
    instantHint: string;
    urlVideoReady: string;
    urlPlaylistReady: string;
    loadUrlAction: string;
    searchAction: string;
    searchActionAria: string;
    searching: string;
    resolvingTrack: string;
    noMatches: string;
    tryAnotherKeyword: string;
    resultsHeader: string;
    localMatchesHeader: string;
    suggestionsHeader: string;
    cachedResultsHeader: string;
    pressEnterHint: string;
    openYoutubeSearch: string;
    quotaFallbackBanner: string;
    minCharsError: string;
    genericError: string;
    rateLimitError: string;
    closePreview: string;
    previewLabel: string;
  };
  home: {
    regionGroupLabel: string;
    regionGlobal: string;
    regionIndonesia: string;
    markets: Record<RegionCode, string>;
    marketOriginLabel: (market: string, code: string) => string;
    headingGlobal: string;
    headingIndonesia: string;
    categoriesHeading: string;
    categoryAll: string;
    filterGroupLabel: string;
    chartHeadingGlobal: string;
    chartHeadingIndonesia: string;
    loadingTracks: string;
    loadErrorTitle: string;
    reloadButton: string;
    emptyCategory: string;
    viewAllTracks: string;
    recentlyPlayedHeading: string;
    newMusicFridayTitle: string;
    newMusicFridaySubtitle: string;
    madeForYouTitle: string;
    madeForYouSubtitle: string;
    dailyMixLabel: (index: number) => string;
    discoverWeeklyLabel: string;
    releaseRadarLabel: string;
    followingFeedTitle: string;
    followingFeedEmpty: string;
    upcomingReleasesTitle: string;
    upcomingReleasesSubtitle: string;
    presave: string;
    presaved: string;
    personalRecsTitle: string;
    moreLikeTitle: (artist: string) => string;
    popularWithListenersTitle: (artist: string) => string;
    basedOnRecentTitle: string;
    tracksCount: (count: number) => string;
  };
  categories: {
    title: string;
    allTracks: string;
    trackCount: (count: number) => string;
    playCategory: string;
    emptyTitle: string;
  };
  artists: {
    title: string;
    allArtists: string;
    searchArtistPlaceholder: string;
    songCount: (count: number) => string;
    playArtist: string;
    backToAllArtists: string;
    emptyTitle: string;
    tracksByArtist: string;
    follow: string;
    following: string;
  };
  spotlight: {
    viewTrack: (title: string) => string;
    playTrack: (title: string) => string;
    pauseTrack: (title: string) => string;
    previous: string;
    next: string;
  };
  track: {
    play: (title: string) => string;
    pause: (title: string) => string;
    like: (title: string) => string;
    unlike: (title: string) => string;
    addToQueue: (title: string) => string;
    saveToPlaylist: (title: string) => string;
  };
  player: {
    nothingPlayingTitle: string;
    nothingPlayingBody: string;
    panelAria: string;
    nowPlayingPanelAria: string;
    nowPlayingTitle: string;
    closeNowPlaying: string;
    expandNowPlaying: string;
    adaptiveCoverActive: string;
    lockedThemeActive: string;
    selectTrackPrompt: string;
    loading: string;
    controlsRegion: string;
    prevTrack: string;
    nextTrack: string;
    play: string;
    pause: string;
    videoPlay: string;
    videoPause: string;
    videoSeekLabel: string;
    enterFullscreen: string;
    exitFullscreen: string;
    seekLabel: string;
    shuffleLabel: string;
    repeatLabel: (mode: 'off' | 'all' | 'one') => string;
    muteLabel: string;
    unmuteLabel: string;
    volumeLabel: string;
    openQueuePanel: string;
    dismissNotice: string;
    openOnYoutube: string;
    addedToQueueNotice: (title: string) => string;
    playNextNotice: (title: string) => string;
    embedBlockedNext: (title: string) => string;
    embedBlockedOnly: (title: string) => string;
    switchedFallback: (title: string) => string;
    html5ErrorNext: (title: string) => string;
    html5ErrorOnly: (title: string) => string;
    playFailedCode: (title: string, code: number) => string;
    youtubeApiFailed: string;
    sleepTimerLabel: string;
    sleepTimerTitle: string;
    sleepTimerOff: string;
    sleepTimerEndOfTrack: string;
    sleepTimerMinutes: (minutes: number) => string;
    sleepTimerHour: string;
    sleepTimerCustomPlaceholder: string;
    sleepTimerSetButton: string;
    sleepTimerActiveLabel: (clock: string) => string;
    sleepTimerEndOfTrackActive: string;
    sleepTimerSetNotice: (minutes: number) => string;
    sleepTimerEndOfTrackNotice: string;
    sleepTimerEndedNotice: string;
  };
  queue: {
    empty: string;
    heading: (count: number) => string;
    clearAll: string;
    listAria: string;
    playFromQueue: (title: string) => string;
    removeFromQueue: (title: string) => string;
    mobileButton: (count: number) => string;
    nextInQueueTitle: string;
    openQueue: string;
    tabQueue: string;
    tabRecentlyPlayed: string;
    nowPlayingSection: string;
    nextUpSection: string;
    clearUpcomingLabel: string;
    clearUpcomingAria: string;
    recentlyPlayedEmpty: string;
    closeQueueView: string;
    lyricsPreviewTitle: string;
    lyricsExpand: string;
    lyricsCollapse: string;
    lyricsUnavailable: string;
    lyricsLoading: string;
    lyricsWordSynced: string;
    lyricsLineSynced: string;
    lyricsPlainLabel: string;
    lyricsSyncToCurrent: string;
    lyricsFullscreenAria: string;
    creditsTitle: string;
    showAll: string;
    showLess: string;
  };
  library: {
    title: string;
    tabListAria: string;
    tabs: {
      playlists: (count: number) => string;
      liked: (count: number) => string;
      recent: (count: number) => string;
      backup: string;
    };
    newPlaylistPlaceholder: string;
    newPlaylistLabel: string;
    newPlaylistCoverButton: string;
    createPlaylist: string;
    emptyPlaylists: string;
    emptyPlaylistsHint: string;
    songsCount: (count: number) => string;
    openPlaylist: string;
    playPlaylist: (name: string) => string;
    changeCover: string;
    changeCoverAria: (name: string) => string;
    emptyLiked: string;
    emptyLikedHint: string;
    emptyRecent: string;
    emptyRecentHint: string;
    backupExportTitle: string;
    backupExportHint: string;
    backupDownload: string;
    backupImportTitle: string;
    backupImportHint: string;
    backupChooseFile: string;
    backupDownloadedMsg: string;
    backupRestoredMsg: string;
    backupReadError: string;
  };
  playlistDetail: {
    notFoundTitle: string;
    notFoundBody: string;
    backToLibrary: string;
    newNameLabel: string;
    save: string;
    playAll: string;
    shareAria: string;
    share: string;
    changeCover: string;
    changeCoverAria: (name: string) => string;
    renameAria: string;
    rename: string;
    backupAria: string;
    backup: string;
    deleteAria: string;
    delete: string;
    confirmDelete: string;
    emptyTitle: string;
    emptyHint: string;
    browseHome: string;
    removeTrackAria: (title: string, playlistName: string) => string;
  };
  playlistModal: {
    title: string;
    closeAria: string;
    empty: string;
    newPlaylistLabel: string;
    newPlaylistPlaceholder: string;
    chooseCoverAria: string;
    create: string;
  };
  createPlaylistModal: {
    title: string;
    closeAria: string;
    cancel: string;
  };
  backupModal: {
    title: string;
    closeAria: string;
  };
  playlistCoverModal: {
    title: string;
    subtitleNew: string;
    closeAria: string;
    previewLabel: string;
    uploadDevice: string;
    uploadHint: string;
    orDivider: string;
    urlLabel: string;
    urlPlaceholder: string;
    applyUrl: string;
    removeCover: string;
    save: string;
    cancel: string;
    processing: string;
    invalidFileError: string;
    fileTooLargeError: string;
    imageDecodeError: string;
    invalidUrlError: string;
    storageQuotaError: string;
  };
  shareModal: {
    title: string;
    closeAria: string;
    tooLongWarning: (length: number) => string;
    linkLabel: string;
    copy: string;
    copied: string;
  };
  sharePage: {
    invalidTitle: string;
    backHome: string;
    subtitle: (count: number) => string;
    playPlaylist: string;
    saveToLibrary: string;
    savedOpenPlaylist: string;
    trackListAria: string;
  };
  settingsModal: {
    title: string;
    closeAria: string;
    appearanceSection: string;
    audioSection: string;
    interactionSection: string;
    displayMode: string;
    lightMode: string;
    darkMode: string;
    darkModeHint: string;
    colorSource: string;
    dynamicTitle: string;
    dynamicHint: string;
    presetTitle: string;
    presetHint: string;
    paletteLabel: string;
    customColor: string;
    customColorHint: string;
    customColorAria: string;
    hexLabel: string;
    crossfadeTitle: string;
    crossfadeHint: string;
    audioFadeTitle: string;
    audioFadeHint: string;
    autoRecommendTitle: string;
    autoRecommendHint: string;
    glassMotionTitle: string;
    glassMotionHint: string;
    smoothScrollTitle: string;
    smoothScrollHint: string;
    wavyProgressTitle: string;
    wavyProgressHint: string;
    lowEndModeTitle: string;
    lowEndModeHint: string;
    showScrollbarsTitle: string;
    showScrollbarsHint: string;
    aboutSection: string;
    appVersionTitle: string;
    appVersionHint: string;
    paletteCharacter: string;
    variants: {
      tonal: { label: string; hint: string };
      expressive: { label: string; hint: string };
      vibrant: { label: string; hint: string };
    };
    previewTitle: string;
    previewAccent: string;
    previewCard: string;
    previewSecondary: string;
    previewHighlight: string;
    presetTaglines: Record<string, string>;
  };
  updates: {
    bannerTitle: string;
    whatsNew: string;
    updateNow: string;
    updatingNow: string;
    later: string;
    closeAria: string;
    currentVersionLabel: string;
    latestVersionLabel: string;
    lastCheckedLabel: string;
    updateStatusLabel: string;
    checkForUpdatesButton: string;
    checkingStatus: string;
    latestStatus: string;
    availableStatus: string;
    errorStatus: string;
    neverChecked: string;
    applyFailed: string;
    readyWaiting: string;
    desktopDownloadHint: string;
  };
  shelves: Record<string, { title: string }>;
}

const EN_MESSAGES: Messages = {
  nav: {
    mainLabel: 'Main navigation',
    home: 'Home',
    categories: 'Categories',
    artists: 'Artists',
    library: 'Library',
    playlists: 'Playlists',
    openPlaylists: 'Show playlists',
    collapsePlaylists: 'Hide playlists',
    allLibrary: 'Library & Saved',
    noPlaylistsYet: 'No playlists yet',
    settings: 'Settings',
    mobileNav: 'Mobile navigation',
    resizeSidebar: 'Drag to resize sidebar or switch to icon-only mini sidebar',
  },
  header: {
    searchPlaceholder: 'Search song..',
    searchLabel: 'Search song',
    clearSearch: 'Clear search query',
    languageLabel: 'Website language',
    englishShort: 'EN',
    indonesianShort: 'ID',
    englishName: 'English',
    indonesianName: 'Indonesian',
    settingsButtonLabel: 'Open settings',
    mobileSettingsLabel: 'Settings',
    hideRightPanel: 'Hide Now Playing panel',
    showRightPanel: 'Show Now Playing panel',
    likedSongsAria: 'Liked songs',
  },
  likedPage: {
    title: 'Liked Songs',
    listAria: 'Liked tracks',
  },
  search: {
    instantHint: 'Results update automatically as you type',
    urlVideoReady: 'Song link ready to load',
    urlPlaylistReady: 'Playlist link ready to load',
    loadUrlAction: 'Load Link',
    searchAction: 'Search',
    searchActionAria: 'Search songs',
    searching: 'Searching music...',
    resolvingTrack: 'Finding playable audio...',
    noMatches: 'No matching tracks found locally yet.',
    tryAnotherKeyword: 'Press Enter or click search, or paste a song link.',
    resultsHeader: 'Search Results',
    localMatchesHeader: 'Ready to Play',
    suggestionsHeader: 'Free Suggestions',
    cachedResultsHeader: 'Saved Results',
    pressEnterHint: '',
    openYoutubeSearch: 'Open external search',
    quotaFallbackBanner:
      'Search quota is full right now. Showing local tracks & suggestions — paste a song link above to play any song.',
    minCharsError: 'Type at least 2 characters or paste a song link.',
    genericError: 'Could not search music right now.',
    rateLimitError: 'Too many searches in a moment. Wait briefly or paste a song link.',
    closePreview: 'Close search results',
    previewLabel: 'Instant search results',
  },
  home: {
    regionGroupLabel: 'Select music market',
    regionGlobal: 'Global',
    regionIndonesia: 'Indonesia',
    markets: {
      GLOBAL: 'Global',
      ID: 'Indonesia',
      US: 'United States',
      JP: 'Japan',
      KR: 'South Korea',
      GB: 'United Kingdom',
    },
    marketOriginLabel: (market, code) =>
      code === 'GLOBAL'
        ? `YouTube Trends · ${market} (US, UK, JP, KR)`
        : `YouTube Trends · ${market} (${code})`,
    headingGlobal: 'Worldwave',
    headingIndonesia: 'Worldwave',
    categoriesHeading: 'Categories',
    categoryAll: 'All',
    filterGroupLabel: 'Filter music by category',
    chartHeadingGlobal: 'My Wave',
    chartHeadingIndonesia: 'My Wave',
    loadingTracks: 'Loading tracks',
    loadErrorTitle: 'Could not load music',
    reloadButton: 'Reload',
    emptyCategory: 'No tracks available in this category yet.',
    viewAllTracks: 'View All Tracks',
    recentlyPlayedHeading: 'Recently Played',
    newMusicFridayTitle: 'New Music Friday',
    newMusicFridaySubtitle: 'Fresh editorial releases curated every Friday',
    madeForYouTitle: 'Made for You',
    madeForYouSubtitle: 'Personalized mixes shaped by your listening taste',
    dailyMixLabel: (index) => `Daily Mix ${index}`,
    discoverWeeklyLabel: 'Discover Weekly',
    releaseRadarLabel: 'Release Radar',
    followingFeedTitle: 'Following Feed',
    followingFeedEmpty: 'Follow artists from Artists or Now Playing to get their latest drops here.',
    upcomingReleasesTitle: 'Upcoming Releases',
    upcomingReleasesSubtitle: 'Countdown pages — pre-save upcoming albums and singles',
    presave: 'Pre-save',
    presaved: 'Pre-saved',
    personalRecsTitle: 'Recommended For You',
    moreLikeTitle: (artist) => `More like ${artist}`,
    popularWithListenersTitle: (artist) => `Popular with listeners of ${artist}`,
    basedOnRecentTitle: 'Based on your recent listening',
    tracksCount: (count) => `${count} ${count === 1 ? 'track' : 'tracks'}`,
  },
  categories: {
    title: 'Music Categories',
    allTracks: 'All',
    trackCount: (count) => `${count} ${count === 1 ? 'track' : 'tracks'}`,
    playCategory: 'Play Category',
    emptyTitle: 'No tracks matched this category.',
  },
  artists: {
    title: 'Artists',
    allArtists: 'All Artists',
    searchArtistPlaceholder: 'Filter artists by name...',
    songCount: (count) => `${count} ${count === 1 ? 'track' : 'tracks'}`,
    playArtist: 'Play Artist',
    backToAllArtists: 'All Artists',
    emptyTitle: 'No artists found.',
    tracksByArtist: 'Available Tracks',
    follow: 'Follow',
    following: 'Following',
  },
  spotlight: {
    viewTrack: (title) => `Select highlight ${title}`,
    playTrack: (title) => `Play highlight ${title}`,
    pauseTrack: (title) => `Pause highlight ${title}`,
    previous: 'Previous highlight',
    next: 'Next highlight',
  },
  track: {
    play: (title) => `Play ${title}`,
    pause: (title) => `Pause ${title}`,
    like: (title) => `Like ${title}`,
    unlike: (title) => `Unlike ${title}`,
    addToQueue: (title) => `Add ${title} to queue`,
    saveToPlaylist: (title) => `Save ${title} to playlist`,
  },
  player: {
    nothingPlayingTitle: 'Nothing Playing',
    nothingPlayingBody: 'Pick a song or search from the top bar to start listening.',
    panelAria: 'Now Playing panel',
    nowPlayingPanelAria: 'Now Playing and Queue',
    nowPlayingTitle: 'Now Playing',
    closeNowPlaying: 'Close now playing panel',
    expandNowPlaying: 'Expand now playing panel',
    adaptiveCoverActive: 'Colors follow cover',
    lockedThemeActive: 'Custom theme color',
    selectTrackPrompt: 'Choose a song to start playing.',
    loading: 'Loading...',
    controlsRegion: 'Music player controls',
    prevTrack: 'Previous track',
    nextTrack: 'Next track',
    play: 'Play track',
    pause: 'Pause track',
    videoPlay: 'Play video',
    videoPause: 'Pause video',
    videoSeekLabel: 'Video playback position',
    enterFullscreen: 'Enter fullscreen video',
    exitFullscreen: 'Exit fullscreen video',
    seekLabel: 'Seek track position',
    shuffleLabel: 'Shuffle queue',
    repeatLabel: (mode) => `Repeat mode: ${mode}`,
    muteLabel: 'Mute audio',
    unmuteLabel: 'Unmute audio',
    volumeLabel: 'Adjust volume',
    openQueuePanel: 'Open queue and video panel',
    dismissNotice: 'Dismiss notice',
    openOnYoutube: 'Open source',
    addedToQueueNotice: (title) => `"${title}" added to queue.`,
    playNextNotice: (title) => `"${title}" will play next.`,
    embedBlockedNext: (title) => `"${title}" cannot be embedded. Skipping to the next track.`,
    embedBlockedOnly: (title) => `"${title}" cannot be embedded. Open source directly.`,
    switchedFallback: (title) => `Stream interrupted — switched to an alternate version of "${title}".`,
    html5ErrorNext: (title) =>
      `"${title}" hit an HTML5 player error (code 5). Skipping to the next track.`,
    html5ErrorOnly: (title) =>
      `Playback interrupted on "${title}" (code 5). Check any ad-blocker or open source.`,
    playFailedCode: (title, code) => `Could not play "${title}" (code ${code}).`,
    youtubeApiFailed: 'Could not load the audio player.',
    sleepTimerLabel: 'Sleep timer',
    sleepTimerTitle: 'Sleep Timer',
    sleepTimerOff: 'Turn off timer',
    sleepTimerEndOfTrack: 'End of current track',
    sleepTimerMinutes: (minutes) => `${minutes} min`,
    sleepTimerHour: '1 hour',
    sleepTimerCustomPlaceholder: 'Custom min',
    sleepTimerSetButton: 'Set',
    sleepTimerActiveLabel: (clock) => `Stops in ${clock}`,
    sleepTimerEndOfTrackActive: 'Stops after track',
    sleepTimerSetNotice: (minutes) => `Sleep timer set for ${minutes} min.`,
    sleepTimerEndOfTrackNotice: 'Music will stop after the current track.',
    sleepTimerEndedNotice: 'Sleep timer ended — playback paused.',
  },
  queue: {
    empty: 'Your queue is empty. Play a song or add tracks to build Up Next.',
    heading: (count) => `Up Next (${count})`,
    clearAll: 'Clear',
    listAria: 'Up next queue list',
    playFromQueue: (title) => `Play ${title} from queue`,
    removeFromQueue: (title) => `Remove ${title} from queue`,
    mobileButton: (count) => `Queue (${count})`,
    nextInQueueTitle: 'Next in queue',
    openQueue: 'Open queue',
    tabQueue: 'Queue',
    tabRecentlyPlayed: 'Recently played',
    nowPlayingSection: 'Now playing',
    nextUpSection: 'Next up',
    clearUpcomingLabel: 'Clear queue',
    clearUpcomingAria: 'Clear upcoming queue',
    recentlyPlayedEmpty: 'Tracks you listen to will appear here.',
    closeQueueView: 'Close queue panel view',
    lyricsPreviewTitle: 'Lyrics preview',
    lyricsExpand: 'Expand lyrics',
    lyricsCollapse: 'Collapse lyrics',
    lyricsUnavailable: 'Lyrics are unavailable for this track.',
    lyricsLoading: 'Loading lyrics...',
    lyricsWordSynced: 'Word-level synced lyrics',
    lyricsLineSynced: 'Synced lyrics',
    lyricsPlainLabel: 'Unsynced lyrics',
    lyricsSyncToCurrent: 'Sync',
    lyricsFullscreenAria: 'Fullscreen lyrics player',
    creditsTitle: 'Credits',
    showAll: 'Show all',
    showLess: 'Show less',
  },
  library: {
    title: 'My Library',
    tabListAria: 'Library sections',
    tabs: {
      playlists: (count) => `Playlists (${count})`,
      liked: (count) => `Liked (${count})`,
      recent: (count) => `History (${count})`,
      backup: 'Backup',
    },
    newPlaylistPlaceholder: 'New playlist name...',
    newPlaylistLabel: 'New playlist name',
    newPlaylistCoverButton: 'Choose cover image',
    createPlaylist: 'Create Playlist',
    emptyPlaylists: 'No playlists created yet.',
    emptyPlaylistsHint: 'Tap the + button at the bottom right or save songs from Home and Search.',
    songsCount: (count) => `${count} ${count === 1 ? 'track' : 'tracks'}`,
    openPlaylist: 'Open Playlist',
    playPlaylist: (name) => `Play all songs in ${name}`,
    changeCover: 'Change cover',
    changeCoverAria: (name) => `Change cover for ${name}`,
    emptyLiked: 'No liked songs yet.',
    emptyLikedHint: 'Click the heart icon on any song to keep it here.',
    emptyRecent: 'No listening history yet.',
    emptyRecentHint: 'Songs you play will show up here automatically.',
    backupExportTitle: 'Download Backup',
    backupExportHint: 'Save all playlists and liked songs into one JSON file to keep or move devices.',
    backupDownload: 'Download Backup',
    backupImportTitle: 'Restore from JSON File',
    backupImportHint: 'Merge playlists and liked songs from an existing backup file.',
    backupChooseFile: 'Restore JSON File',
    backupDownloadedMsg: 'Backup JSON file downloaded.',
    backupRestoredMsg: 'Library restored from backup file.',
    backupReadError: 'Failed to read backup file.',
  },
  playlistDetail: {
    notFoundTitle: 'Playlist not found',
    notFoundBody: 'This playlist may have been deleted.',
    backToLibrary: 'Back to Library',
    newNameLabel: 'New playlist name',
    save: 'Save',
    playAll: 'Play All',
    shareAria: 'Share playlist link',
    share: 'Share',
    changeCover: 'Change Cover',
    changeCoverAria: (name) => `Change cover for ${name}`,
    renameAria: 'Rename playlist',
    rename: 'Rename',
    backupAria: 'Backup and restore library',
    backup: 'Backup',
    deleteAria: 'Delete playlist',
    delete: 'Delete',
    confirmDelete: 'Confirm Delete',
    emptyTitle: 'This playlist is empty.',
    emptyHint: 'Add songs from Home or instant search using the + button.',
    browseHome: 'Browse Music',
    removeTrackAria: (title, playlistName) => `Remove ${title} from ${playlistName}`,
  },
  playlistModal: {
    title: 'Save to Playlist',
    closeAria: 'Close playlist dialog',
    empty: 'No playlists yet. Create your first playlist below.',
    newPlaylistLabel: 'Or create a new playlist',
    newPlaylistPlaceholder: 'Example: Night Drive',
    chooseCoverAria: 'Choose cover for new playlist',
    create: 'Create',
  },
  createPlaylistModal: {
    title: 'Create Playlist',
    closeAria: 'Close create playlist dialog',
    cancel: 'Cancel',
  },
  backupModal: {
    title: 'Backup & Restore',
    closeAria: 'Close backup dialog',
  },
  playlistCoverModal: {
    title: 'Playlist Cover',
    subtitleNew: 'Choose an image before creating the playlist',
    closeAria: 'Close cover dialog',
    previewLabel: 'Cover Preview',
    uploadDevice: 'Upload from Device',
    uploadHint: 'JPG, PNG, WebP, or GIF (resized automatically for local storage)',
    orDivider: 'or paste image URL',
    urlLabel: 'Image URL',
    urlPlaceholder: 'https://example.com/cover.jpg',
    applyUrl: 'Use URL',
    removeCover: 'Use ArcTune Default',
    save: 'Save Cover',
    cancel: 'Cancel',
    processing: 'Processing image...',
    invalidFileError: 'Please select a valid image file (PNG, JPG, WebP, GIF, or AVIF).',
    fileTooLargeError: 'Image file is too large (max 10 MB).',
    imageDecodeError: 'Could not process this image file. Try another image.',
    invalidUrlError: 'Enter a valid http:// or https:// image URL.',
    storageQuotaError: 'Could not save cover because browser storage is full. Try a smaller image or an image URL.',
  },
  shareModal: {
    title: 'Share Playlist',
    closeAria: 'Close share dialog',
    tooLongWarning: (length) =>
      `Link exceeds 4000 characters (${length}) and may be truncated in chat apps. Use JSON backup in Library for very large playlists.`,
    linkLabel: 'Compressed Playlist Link',
    copy: 'Copy',
    copied: 'Copied',
  },
  sharePage: {
    invalidTitle: 'Invalid Playlist Link',
    backHome: 'Back to Home',
    subtitle: (count) => `${count} ${count === 1 ? 'track' : 'tracks'}`,
    playPlaylist: 'Play Playlist',
    saveToLibrary: 'Save to My Library',
    savedOpenPlaylist: 'Saved, Open Playlist',
    trackListAria: 'Shared tracks',
  },
  settingsModal: {
    title: 'Settings',
    closeAria: 'Close settings dialog',
    appearanceSection: 'Appearance',
    audioSection: 'Playback & Audio',
    interactionSection: 'Motion & Visuals',
    displayMode: 'Appearance Mode',
    lightMode: 'Light Mode',
    darkMode: 'Dark Mode',
    darkModeHint: 'Switch between clean daylight and low-light dark theme',
    colorSource: 'Color Source',
    dynamicTitle: 'Follow Cover Art',
    dynamicHint: 'Adapt accent colors dynamically from the active track artwork',
    presetTitle: 'Selected Color',
    presetHint: 'Lock one custom palette',
    paletteLabel: 'Color Palette',
    customColor: 'Custom Accent Color',
    customColorHint: 'Active when cover art color matching is turned off',
    customColorAria: 'Pick custom color',
    hexLabel: 'Color Hex Code',
    crossfadeTitle: 'Crossfade Tracks',
    crossfadeHint: 'Blend smoothly between ending and incoming songs',
    audioFadeTitle: 'Audio Fade In / Out',
    audioFadeHint: 'Gradually soften volume on play, pause, stop, and track end',
    autoRecommendTitle: 'Auto-Play Recommendations',
    autoRecommendHint: 'Append matching songs automatically from search playback',
    glassMotionTitle: 'Liquid Glass & Bounce',
    glassMotionHint: 'Optical lens refraction, elastic bounce, and tactile press physics',
    smoothScrollTitle: 'Smooth Scrolling',
    smoothScrollHint: 'Use fluid wheel and touchpad inertia across pages',
    wavyProgressTitle: 'Wavy Progress Bar',
    wavyProgressHint: 'Animate soundwave ripples along the active playback seek bar',
    lowEndModeTitle: 'Low-End Performance Mode',
    lowEndModeHint: 'Disable glass blur, ambient animations, and standby deck preloading to save RAM and GPU',
    showScrollbarsTitle: 'Show Scrollbars',
    showScrollbarsHint: 'Display thin scrollbars along scrollable panels and pages',
    aboutSection: 'Application Info',
    appVersionTitle: 'ArcTune Version',
    appVersionHint: 'Current desktop and web build version',
    paletteCharacter: 'Palette Character',
    variants: {
      tonal: { label: 'Tonal', hint: 'Balanced & calm' },
      expressive: { label: 'Expressive', hint: 'Dynamic contrast' },
      vibrant: { label: 'Vibrant', hint: 'Richer accents' },
    },
    previewTitle: 'Active Color Preview',
    previewAccent: 'Accent',
    previewCard: 'Card',
    previewSecondary: 'Secondary',
    previewHighlight: 'Highlight',
    presetTaglines: {
      'arctune-gold': 'Signature warm gold',
      'emerald-pulse': 'Modern & balanced',
      'cyan-wave': 'Crisp & clear',
      'violet-groove': 'Late night & warm',
      'coral-pulse': 'Warm & energetic',
      'sage-chill': 'Calm & focused',
      'amber-vinyl': 'Warm analog glow',
      'rose-echo': 'Expressive pop',
    },
  },
  updates: {
    bannerTitle: 'New Update Available',
    whatsNew: "What's New",
    updateNow: 'Update Now',
    updatingNow: 'Updating...',
    later: 'Later',
    closeAria: 'Dismiss update notification',
    currentVersionLabel: 'Current Version',
    latestVersionLabel: 'Latest Version',
    lastCheckedLabel: 'Last Checked',
    updateStatusLabel: 'Update Status',
    checkForUpdatesButton: 'Check for Updates',
    checkingStatus: 'Checking for updates...',
    latestStatus: "You're using the latest version.",
    availableStatus: 'New update available.',
    errorStatus: 'Unable to check for updates.',
    neverChecked: 'Not checked yet',
    applyFailed: 'Unable to load the update cleanly. Staying on your current version.',
    readyWaiting: 'A newer version is ready to load.',
    desktopDownloadHint: 'Opens official installer release without interrupting music.',
  },
  shelves: {
    'electronic-ncs': {
      title: 'Electronic & Synth',
    },
    'global-hits': {
      title: 'Global Hits & Classics',
    },
    'focus-chill': {
      title: 'Focus & Late Night',
    },
  },
};

const ID_MESSAGES: Messages = {
  nav: {
    mainLabel: 'Navigasi utama',
    home: 'Home',
    categories: 'Kategori',
    artists: 'Artis',
    library: 'Library',
    playlists: 'Playlist',
    openPlaylists: 'Tampilkan daftar playlist',
    collapsePlaylists: 'Sembunyikan daftar playlist',
    allLibrary: 'Semua Koleksi',
    noPlaylistsYet: 'Belum ada playlist',
    settings: 'Pengaturan',
    mobileNav: 'Navigasi bawah mobile',
    resizeSidebar: 'Geser untuk ubah lebar sidebar atau ke mode mini ikon',
  },
  header: {
    searchPlaceholder: 'Cari lagu..',
    searchLabel: 'Cari lagu',
    clearSearch: 'Hapus teks pencarian',
    languageLabel: 'Bahasa tampilan',
    englishShort: 'EN',
    indonesianShort: 'ID',
    englishName: 'English',
    indonesianName: 'Indonesia',
    settingsButtonLabel: 'Buka pengaturan',
    mobileSettingsLabel: 'Pengaturan',
    hideRightPanel: 'Sembunyikan panel Now Playing',
    showRightPanel: 'Tampilkan panel Now Playing',
    likedSongsAria: 'Lagu disukai',
  },
  likedPage: {
    title: 'Lagu Disukai',
    listAria: 'Daftar lagu disukai',
  },
  search: {
    instantHint: 'Hasil pencarian muncul langsung saat kamu mengetik',
    urlVideoReady: 'Tautan lagu siap dimuat',
    urlPlaylistReady: 'Tautan playlist siap dimuat',
    loadUrlAction: 'Muat Tautan',
    searchAction: 'Cari',
    searchActionAria: 'Cari lagu',
    searching: 'Mencari musik...',
    resolvingTrack: 'Mencari lagu untuk diputar...',
    noMatches: 'Belum ada lagu yang cocok di koleksi lokal.',
    tryAnotherKeyword: 'Tekan Enter atau klik ikon cari, atau tempel tautan lagu.',
    resultsHeader: 'Hasil Pencarian',
    localMatchesHeader: 'Siap Diputar',
    suggestionsHeader: 'Saran Lagu Gratis',
    cachedResultsHeader: 'Hasil Tersimpan',
    pressEnterHint: '',
    openYoutubeSearch: 'Cari sumber eksternal',
    quotaFallbackBanner:
      'Kuota pencarian harian sedang penuh. Menampilkan lagu lokal & saran lagu — tempel tautan lagu di atas untuk memutar langsung.',
    minCharsError: 'Ketik minimal 2 karakter atau tempel tautan lagu.',
    genericError: 'Gagal memproses pencarian lagu.',
    rateLimitError: 'Terlalu banyak pencarian beruntun. Tunggu sebentar atau tempel tautan lagu.',
    closePreview: 'Tutup pratinjau pencarian',
    previewLabel: 'Pratinjau hasil pencarian langsung',
  },
  home: {
    regionGroupLabel: 'Pilih wilayah musik',
    regionGlobal: 'Global',
    regionIndonesia: 'Indonesia',
    markets: {
      GLOBAL: 'Global',
      ID: 'Indonesia',
      US: 'United States',
      JP: 'Japan',
      KR: 'South Korea',
      GB: 'United Kingdom',
    },
    marketOriginLabel: (market, code) =>
      code === 'GLOBAL'
        ? `Tren YouTube · ${market} (US, UK, JP, KR)`
        : `Tren YouTube · ${market} (${code})`,
    headingGlobal: 'Worldwave',
    headingIndonesia: 'Worldwave',
    categoriesHeading: 'Kategori',
    categoryAll: 'Semua',
    filterGroupLabel: 'Filter kategori musik',
    chartHeadingGlobal: 'My Wave',
    chartHeadingIndonesia: 'My Wave',
    loadingTracks: 'Memuat daftar lagu',
    loadErrorTitle: 'Gagal memuat musik',
    reloadButton: 'Muat Ulang',
    emptyCategory: 'Belum ada lagu untuk kategori ini.',
    viewAllTracks: 'Lihat Semua Lagu',
    recentlyPlayedHeading: 'Diputar Terakhir',
    newMusicFridayTitle: 'New Music Friday',
    newMusicFridaySubtitle: 'Rilis terbaru pilihan editorial yang diperbarui tiap Jumat',
    madeForYouTitle: 'Dibuat Untukmu',
    madeForYouSubtitle: 'Playlist berbasis algoritma dari selera putarmu',
    dailyMixLabel: (index) => `Daily Mix ${index}`,
    discoverWeeklyLabel: 'Discover Weekly',
    releaseRadarLabel: 'Release Radar',
    followingFeedTitle: 'Following Feed',
    followingFeedEmpty: 'Ikuti artis favoritmu di halaman Artis atau panel Sedang Diputar agar rilisnya tampil di sini.',
    upcomingReleasesTitle: 'Rilis Mendatang',
    upcomingReleasesSubtitle: 'Halaman hitung mundur — pre-save album & single yang akan segera rilis',
    presave: 'Pre-save',
    presaved: 'Tersimpan',
    personalRecsTitle: 'Rekomendasi Personal',
    moreLikeTitle: (artist) => `Lebih banyak seperti ${artist}`,
    popularWithListenersTitle: (artist) => `Populer di pendengar ${artist}`,
    basedOnRecentTitle: 'Berdasarkan putaran terakhirmu',
    tracksCount: (count) => `${count} lagu`,
  },
  categories: {
    title: 'Kategori Musik',
    allTracks: 'Semua',
    trackCount: (count) => `${count} lagu`,
    playCategory: 'Putar Kategori',
    emptyTitle: 'Belum ada lagu pada kategori ini.',
  },
  artists: {
    title: 'Daftar Artis',
    allArtists: 'Semua Artis',
    searchArtistPlaceholder: 'Cari nama artis...',
    songCount: (count) => `${count} lagu`,
    playArtist: 'Putar Lagu Artis',
    backToAllArtists: 'Semua Artis',
    emptyTitle: 'Artis tidak ditemukan.',
    tracksByArtist: 'Daftar Lagu',
    follow: 'Ikuti',
    following: 'Mengikuti',
  },
  spotlight: {
    viewTrack: (title) => `Lihat sorotan ${title}`,
    playTrack: (title) => `Putar sorotan ${title}`,
    pauseTrack: (title) => `Jeda sorotan ${title}`,
    previous: 'Sorotan sebelumnya',
    next: 'Sorotan berikutnya',
  },
  track: {
    play: (title) => `Putar ${title}`,
    pause: (title) => `Jeda ${title}`,
    like: (title) => `Sukai ${title}`,
    unlike: (title) => `Hapus suka ${title}`,
    addToQueue: (title) => `Tambah ${title} ke antrean`,
    saveToPlaylist: (title) => `Simpan ${title} ke playlist`,
  },
  player: {
    nothingPlayingTitle: 'Belum Ada Lagu Diputar',
    nothingPlayingBody: 'Pilih lagu atau cari langsung di kolom atas untuk mulai mendengarkan.',
    panelAria: 'Panel Sedang Diputar',
    nowPlayingPanelAria: 'Sedang Diputar dan Antrean',
    nowPlayingTitle: 'Sedang Diputar',
    closeNowPlaying: 'Tutup panel sedang diputar',
    expandNowPlaying: 'Perluas panel sedang diputar',
    adaptiveCoverActive: 'Warna mengikuti sampul',
    lockedThemeActive: 'Warna tema terkunci',
    selectTrackPrompt: 'Pilih lagu untuk mulai memutar.',
    loading: 'Memuat...',
    controlsRegion: 'Kontrol pemutar musik',
    prevTrack: 'Lagu sebelumnya',
    nextTrack: 'Lagu berikutnya',
    play: 'Putar lagu',
    pause: 'Jeda lagu',
    videoPlay: 'Putar video',
    videoPause: 'Jeda video',
    videoSeekLabel: 'Geser posisi video',
    enterFullscreen: 'Tampilkan layar penuh',
    exitFullscreen: 'Keluar dari layar penuh',
    seekLabel: 'Geser posisi lagu',
    shuffleLabel: 'Acak antrean',
    repeatLabel: (mode) => `Mode ulangi: ${mode}`,
    muteLabel: 'Bisukan suara',
    unmuteLabel: 'Bunyikan suara',
    volumeLabel: 'Atur volume',
    openQueuePanel: 'Buka panel antrean dan video',
    dismissNotice: 'Tutup notifikasi pemutar',
    openOnYoutube: 'Buka tautan sumber',
    addedToQueueNotice: (title) => `"${title}" ditambahkan ke antrean.`,
    playNextNotice: (title) => `"${title}" akan diputar berikutnya.`,
    embedBlockedNext: (title) => `"${title}" tidak mengizinkan pemutaran embed. Melompat ke lagu berikutnya.`,
    embedBlockedOnly: (title) => `"${title}" tidak mengizinkan pemutaran embed. Buka tautan sumber langsung.`,
    switchedFallback: (title) => `Stream terganggu — beralih ke versi alternatif "${title}".`,
    html5ErrorNext: (title) =>
      `"${title}" mengalami gangguan pemutar HTML5 (kode 5). Beralih ke lagu berikutnya.`,
    html5ErrorOnly: (title) =>
      `Pemutaran "${title}" terhenti (kode 5). Cek ekstensi ad-blocker atau buka tautan sumber.`,
    playFailedCode: (title, code) => `Gagal memutar "${title}" (kode ${code}).`,
    youtubeApiFailed: 'Gagal memuat pemutar musik.',
    sleepTimerLabel: 'Timer tidur',
    sleepTimerTitle: 'Timer Tidur',
    sleepTimerOff: 'Matikan timer',
    sleepTimerEndOfTrack: 'Akhir lagu ini',
    sleepTimerMinutes: (minutes) => `${minutes} menit`,
    sleepTimerHour: '1 jam',
    sleepTimerCustomPlaceholder: 'Menit',
    sleepTimerSetButton: 'Atur',
    sleepTimerActiveLabel: (clock) => `Berhenti dalam ${clock}`,
    sleepTimerEndOfTrackActive: 'Berhenti usai lagu',
    sleepTimerSetNotice: (minutes) => `Timer tidur diatur ${minutes} menit.`,
    sleepTimerEndOfTrackNotice: 'Musik akan berhenti setelah lagu ini selesai.',
    sleepTimerEndedNotice: 'Timer tidur selesai — pemutaran dijeda.',
  },
  queue: {
    empty: 'Antrean masih kosong. Putar lagu atau tambahkan ke antrean untuk menyusun daftar putar.',
    heading: (count) => `Antrean Putar (${count})`,
    clearAll: 'Kosongkan',
    listAria: 'Daftar antrean musik',
    playFromQueue: (title) => `Putar ${title} dari antrean`,
    removeFromQueue: (title) => `Hapus ${title} dari antrean`,
    mobileButton: (count) => `Antrean (${count})`,
    nextInQueueTitle: 'Berikutnya di antrean',
    openQueue: 'Buka antrean',
    tabQueue: 'Antrean',
    tabRecentlyPlayed: 'Terakhir diputar',
    nowPlayingSection: 'Sedang diputar',
    nextUpSection: 'Berikutnya',
    clearUpcomingLabel: 'Kosongkan',
    clearUpcomingAria: 'Kosongkan antrean berikutnya',
    recentlyPlayedEmpty: 'Lagu yang baru kamu dengarkan akan muncul di sini.',
    closeQueueView: 'Tutup tampilan antrean penuh',
    lyricsPreviewTitle: 'Pratinjau lirik',
    lyricsExpand: 'Perbesar lirik',
    lyricsCollapse: 'Perkecil lirik',
    lyricsUnavailable: 'Lirik belum tersedia untuk lagu ini.',
    lyricsLoading: 'Memuat lirik...',
    lyricsWordSynced: 'Lirik sinkronisasi per kata',
    lyricsLineSynced: 'Lirik tersinkronisasi',
    lyricsPlainLabel: 'Lirik teks biasa (tanpa timestamp)',
    lyricsSyncToCurrent: 'Sync',
    lyricsFullscreenAria: 'Pemutar lirik layar penuh',
    creditsTitle: 'Kredit',
    showAll: 'Lihat semua',
    showLess: 'Lebih sedikit',
  },
  library: {
    title: 'Koleksi Saya',
    tabListAria: 'Bagian Koleksi',
    tabs: {
      playlists: (count) => `Playlist (${count})`,
      liked: (count) => `Disukai (${count})`,
      recent: (count) => `Baru Diputar (${count})`,
      backup: 'Cadangan',
    },
    newPlaylistPlaceholder: 'Nama playlist baru...',
    newPlaylistLabel: 'Nama playlist baru',
    newPlaylistCoverButton: 'Pilih gambar cover',
    createPlaylist: 'Buat Playlist',
    emptyPlaylists: 'Belum ada playlist buatanmu.',
    emptyPlaylistsHint: 'Tekan tombol + di kanan bawah atau simpan lagu dari Home dan pencarian.',
    songsCount: (count) => `${count} lagu`,
    openPlaylist: 'Buka Playlist',
    playPlaylist: (name) => `Putar semua lagu di ${name}`,
    changeCover: 'Ubah cover',
    changeCoverAria: (name) => `Ubah cover untuk ${name}`,
    emptyLiked: 'Belum ada lagu yang disukai.',
    emptyLikedHint: 'Tekan tombol hati pada lagu mana pun untuk menyimpannya di sini.',
    emptyRecent: 'Belum ada riwayat putar.',
    emptyRecentHint: 'Lagu yang kamu putar akan muncul di sini otomatis.',
    backupExportTitle: 'Unduh Cadangan',
    backupExportHint: 'Simpan seluruh playlist dan daftar lagu disukai ke satu file JSON.',
    backupDownload: 'Unduh Cadangan',
    backupImportTitle: 'Pulihkan dari File JSON',
    backupImportHint: 'Gabungkan isi playlist dan lagu disukai dari file cadangan sebelumnya.',
    backupChooseFile: 'Pulihkan File JSON',
    backupDownloadedMsg: 'File backup JSON berhasil diunduh.',
    backupRestoredMsg: 'Koleksi berhasil dipulihkan dari file cadangan.',
    backupReadError: 'Gagal membaca file backup.',
  },
  playlistDetail: {
    notFoundTitle: 'Playlist tidak ditemukan',
    notFoundBody: 'Playlist ini mungkin sudah dihapus.',
    backToLibrary: 'Kembali ke Koleksi',
    newNameLabel: 'Nama playlist baru',
    save: 'Simpan',
    playAll: 'Putar Semua',
    shareAria: 'Bagikan tautan playlist',
    share: 'Bagikan',
    changeCover: 'Ubah Cover',
    changeCoverAria: (name) => `Ubah cover untuk ${name}`,
    renameAria: 'Ubah nama playlist',
    rename: 'Ubah Nama',
    backupAria: 'Cadangan dan pulihkan koleksi',
    backup: 'Cadangan',
    deleteAria: 'Hapus playlist',
    delete: 'Hapus',
    confirmDelete: 'Konfirmasi Hapus',
    emptyTitle: 'Playlist ini masih kosong.',
    emptyHint: 'Tambahkan lagu dari halaman Home atau pencarian lewat tombol tambah (+).',
    browseHome: 'Jelajahi Musik',
    removeTrackAria: (title, playlistName) => `Keluarkan ${title} dari ${playlistName}`,
  },
  playlistModal: {
    title: 'Simpan ke Playlist',
    closeAria: 'Tutup dialog playlist',
    empty: 'Belum ada playlist lokal. Buat playlist pertama kamu di bawah.',
    newPlaylistLabel: 'Atau buat playlist baru',
    newPlaylistPlaceholder: 'Contoh: Lagu Favorit',
    chooseCoverAria: 'Pilih cover untuk playlist baru',
    create: 'Buat',
  },
  createPlaylistModal: {
    title: 'Buat Playlist',
    closeAria: 'Tutup dialog buat playlist',
    cancel: 'Batal',
  },
  backupModal: {
    title: 'Cadangan & Pulihkan',
    closeAria: 'Tutup dialog cadangan',
  },
  playlistCoverModal: {
    title: 'Cover Playlist',
    subtitleNew: 'Pilih gambar sebelum membuat playlist',
    closeAria: 'Tutup dialog cover',
    previewLabel: 'Pratinjau Cover',
    uploadDevice: 'Unggah dari Perangkat',
    uploadHint: 'JPG, PNG, WebP, atau GIF (diperkecil otomatis agar hemat ruang)',
    orDivider: 'atau tempel URL gambar',
    urlLabel: 'URL Gambar',
    urlPlaceholder: 'https://contoh.com/cover.jpg',
    applyUrl: 'Pakai URL',
    removeCover: 'Pakai Placeholder ArcTune',
    save: 'Simpan Cover',
    cancel: 'Batal',
    processing: 'Memproses gambar...',
    invalidFileError: 'Pilih file gambar yang valid (PNG, JPG, WebP, GIF, atau AVIF).',
    fileTooLargeError: 'Ukuran file gambar terlalu besar (maksimal 10 MB).',
    imageDecodeError: 'Gagal memproses gambar ini. Coba gambar lain.',
    invalidUrlError: 'Masukkan URL gambar http:// atau https:// yang valid.',
    storageQuotaError: 'Gagal menyimpan cover karena penyimpanan browser penuh. Coba gambar lebih kecil atau URL gambar.',
  },
  shareModal: {
    title: 'Bagikan Playlist',
    closeAria: 'Tutup dialog bagikan',
    tooLongWarning: (length) =>
      `Panjang URL melebihi 4000 karakter (${length} karakter) dan bisa terpotong di beberapa aplikasi chat. Gunakan Cadangan JSON di halaman Koleksi untuk playlist sangat besar.`,
    linkLabel: 'Tautan Playlist Terkompresi',
    copy: 'Salin',
    copied: 'Tersalin',
  },
  sharePage: {
    invalidTitle: 'Tautan Playlist Tidak Valid',
    backHome: 'Kembali ke Home',
    subtitle: (count) => `${count} lagu`,
    playPlaylist: 'Putar Playlist',
    saveToLibrary: 'Simpan ke Library Saya',
    savedOpenPlaylist: 'Tersimpan, Buka Playlist',
    trackListAria: 'Daftar lagu dibagikan',
  },
  settingsModal: {
    title: 'Pengaturan',
    closeAria: 'Tutup pengaturan',
    appearanceSection: 'Tampilan',
    audioSection: 'Pemutaran & Audio',
    interactionSection: 'Animasi & Interaksi',
    displayMode: 'Mode Layar',
    lightMode: 'Light Mode',
    darkMode: 'Dark Mode',
    darkModeHint: 'Ganti antara tema terang dan mode gelap nyaman di mata',
    colorSource: 'Sumber Warna',
    dynamicTitle: 'Ikuti Sampul Lagu',
    dynamicHint: 'Sesuaikan warna aksen otomatis mengikuti sampul lagu aktif',
    presetTitle: 'Warna Pilihan',
    presetHint: 'Kunci palet tetap',
    paletteLabel: 'Palet Warna',
    customColor: 'Warna Kustom',
    customColorHint: 'Dipakai ketika mode ikuti sampul dimatikan',
    customColorAria: 'Pilih warna kustom',
    hexLabel: 'Kode Hex Warna',
    crossfadeTitle: 'Crossfade Antar Lagu',
    crossfadeHint: 'Transisi pudar silang halus saat berpindah lagu',
    audioFadeTitle: 'Efek Audio Fade In & Out',
    audioFadeHint: 'Naikkan dan turunkan volume perlahan saat play, pause, stop, dan akhir lagu',
    autoRecommendTitle: 'Rekomendasi Otomatis',
    autoRecommendHint: 'Tambahkan antrean lagu serupa secara otomatis dari pencarian',
    glassMotionTitle: 'Efek Liquid Glass & Bounce',
    glassMotionHint: 'Refraksi lensa kaca cair, pantulan pegas, dan respons sentuhan',
    smoothScrollTitle: 'Scroll Halus',
    smoothScrollHint: 'Inersia gulir halus untuk mouse wheel dan touchpad',
    wavyProgressTitle: 'Gelombang Progres Putar',
    wavyProgressHint: 'Tampilkan animasi gelombang riak pada progress bar saat lagu diputar',
    lowEndModeTitle: 'Mode Hemat Performa (Low-End)',
    lowEndModeHint: 'Matikan blur kaca, animasi ambien, dan preload deck ke-2 agar ringan di RAM dan GPU',
    showScrollbarsTitle: 'Tampilkan Scrollbar',
    showScrollbarsHint: 'Tampilkan bilah gulir tipis di sisi halaman dan panel yang dapat digulir',
    aboutSection: 'Informasi Aplikasi',
    appVersionTitle: 'Versi ArcTune',
    appVersionHint: 'Versi rilis aplikasi desktop dan web saat ini',
    paletteCharacter: 'Karakter Palet',
    variants: {
      tonal: { label: 'Tonal', hint: 'Seimbang & natural' },
      expressive: { label: 'Expressive', hint: 'Kontras dinamis' },
      vibrant: { label: 'Vibrant', hint: 'Aksen lebih cerah' },
    },
    previewTitle: 'Pratinjau Warna Aktif',
    previewAccent: 'Aksen',
    previewCard: 'Kartu',
    previewSecondary: 'Sekunder',
    previewHighlight: 'Sorotan',
    presetTaglines: {
      'arctune-gold': 'Emas khas yang elegan',
      'emerald-pulse': 'Modern & seimbang',
      'cyan-wave': 'Segar & jernih',
      'violet-groove': 'Malam & ritmis',
      'coral-pulse': 'Hangat & bertenaga',
      'sage-chill': 'Tenang & fokus',
      'amber-vinyl': 'Analog & akustik',
      'rose-echo': 'Ekspresif & pop',
    },
  },
  updates: {
    bannerTitle: 'Pembaruan Baru Tersedia',
    whatsNew: 'Yang Baru',
    updateNow: 'Perbarui Sekarang',
    updatingNow: 'Memperbarui...',
    later: 'Nanti',
    closeAria: 'Tutup notifikasi pembaruan',
    currentVersionLabel: 'Versi Saat Ini',
    latestVersionLabel: 'Versi Terbaru',
    lastCheckedLabel: 'Terakhir Diperiksa',
    updateStatusLabel: 'Status Pembaruan',
    checkForUpdatesButton: 'Periksa Pembaruan',
    checkingStatus: 'Memeriksa pembaruan...',
    latestStatus: 'Anda menggunakan versi terbaru.',
    availableStatus: 'Pembaruan baru tersedia.',
    errorStatus: 'Tidak dapat memeriksa pembaruan.',
    neverChecked: 'Belum diperiksa',
    applyFailed: 'Pembaruan gagal dimuat. Versi yang berjalan saat ini tetap dipertahankan.',
    readyWaiting: 'Versi terbaru siap dimuat.',
    desktopDownloadHint: 'Membuka halaman rilis installer resmi tanpa menghentikan pemutaran.',
  },
  shelves: {
    'electronic-ncs': {
      title: 'Elektronik & Synth',
    },
    'global-hits': {
      title: 'Hits Dunia & Klasik',
    },
    'focus-chill': {
      title: 'Fokus & Larut Malam',
    },
  },
};

export const MESSAGES: Record<LanguageCode, Messages> = {
  en: EN_MESSAGES,
  id: ID_MESSAGES,
};

export function getMessages(lang: LanguageCode): Messages {
  return MESSAGES[lang] ?? EN_MESSAGES;
}
