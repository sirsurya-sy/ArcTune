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
    recentlyPlayedSubtitle: string;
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
    playFailedCode: (title: string, code: number) => string;
    youtubeApiFailed: string;
  };
  queue: {
    empty: string;
    heading: (count: number) => string;
    clearAll: string;
    listAria: string;
    playFromQueue: (title: string) => string;
    removeFromQueue: (title: string) => string;
    mobileButton: (count: number) => string;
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
    info: string;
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
    subtitle: string;
    closeAria: string;
    displayMode: string;
    lightMode: string;
    darkMode: string;
    colorSource: string;
    dynamicTitle: string;
    dynamicHint: string;
    presetTitle: string;
    presetHint: string;
    paletteLabel: string;
    customColor: string;
    customColorAria: string;
    hexLabel: string;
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
  shelves: Record<string, { title: string; subtitle: string }>;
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
  },
  header: {
    searchPlaceholder: 'Search songs, artists, or paste a YouTube link...',
    searchLabel: 'Search songs, artists, or paste a YouTube URL',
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
    urlVideoReady: 'YouTube video link ready to load',
    urlPlaylistReady: 'YouTube playlist link ready to load',
    loadUrlAction: 'Load Link',
    searchAction: 'Search',
    searchActionAria: 'Search on YouTube',
    searching: 'Searching music...',
    resolvingTrack: 'Finding playable video...',
    noMatches: 'No matching tracks found locally yet.',
    tryAnotherKeyword: 'Press Enter or click Search for YouTube, or paste a YouTube URL.',
    resultsHeader: 'YouTube Results',
    localMatchesHeader: 'Ready to Play',
    suggestionsHeader: 'Free Suggestions',
    cachedResultsHeader: 'Saved Results',
    pressEnterHint: 'Press Enter for YouTube search',
    openYoutubeSearch: 'Find on YouTube',
    quotaFallbackBanner:
      'YouTube API daily quota is full. Showing local tracks & free suggestions — paste a YouTube URL above to play any song.',
    minCharsError: 'Type at least 2 characters or paste a YouTube URL.',
    genericError: 'Could not search music right now.',
    rateLimitError: 'Too many searches in a moment. Wait briefly or paste a YouTube link.',
    closePreview: 'Close search results',
    previewLabel: 'Instant search results',
  },
  home: {
    regionGroupLabel: 'Select chart region',
    regionGlobal: 'Global',
    regionIndonesia: 'Indonesia',
    headingGlobal: 'Global Popular Music',
    headingIndonesia: 'Indonesia Popular Music',
    categoriesHeading: 'Categories',
    categoryAll: 'All',
    filterGroupLabel: 'Filter music by category',
    chartHeadingGlobal: 'Global Charts',
    chartHeadingIndonesia: 'Indonesia Charts',
    loadingTracks: 'Loading tracks',
    loadErrorTitle: 'Could not load music',
    reloadButton: 'Reload',
    emptyCategory: 'No tracks available in this category yet.',
    viewAllTracks: 'View All Tracks',
    recentlyPlayedHeading: 'Recently Played',
    recentlyPlayedSubtitle: 'Listening history on this device',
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
    selectTrackPrompt: 'Choose a song to play through the official YouTube player.',
    loading: 'Loading...',
    controlsRegion: 'Music player controls',
    prevTrack: 'Previous track',
    nextTrack: 'Next track',
    play: 'Play track',
    pause: 'Pause track',
    seekLabel: 'Seek track position',
    shuffleLabel: 'Shuffle queue',
    repeatLabel: (mode) => `Repeat mode: ${mode}`,
    muteLabel: 'Mute audio',
    unmuteLabel: 'Unmute audio',
    volumeLabel: 'Adjust volume',
    openQueuePanel: 'Open queue and video panel',
    dismissNotice: 'Dismiss notice',
    openOnYoutube: 'Open on YouTube',
    addedToQueueNotice: (title) => `"${title}" added to queue.`,
    playNextNotice: (title) => `"${title}" will play next.`,
    embedBlockedNext: (title) => `"${title}" cannot be embedded. Skipping to the next track.`,
    embedBlockedOnly: (title) => `"${title}" cannot be embedded. Open directly on YouTube.`,
    playFailedCode: (title, code) => `Could not play "${title}" (code ${code}).`,
    youtubeApiFailed: 'Could not load the YouTube Player API.',
  },
  queue: {
    empty: 'Your queue is empty. Play a song or add tracks to build Up Next.',
    heading: (count) => `Up Next (${count})`,
    clearAll: 'Clear',
    listAria: 'Up next queue list',
    playFromQueue: (title) => `Play ${title} from queue`,
    removeFromQueue: (title) => `Remove ${title} from queue`,
    mobileButton: (count) => `Queue (${count})`,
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
    info: 'Anyone opening this link can stream the playlist immediately or save it locally without an account.',
    tooLongWarning: (length) =>
      `Link exceeds 4000 characters (${length}) and may be truncated in chat apps. Use JSON backup in Library for very large playlists.`,
    linkLabel: 'Compressed Playlist Link',
    copy: 'Copy',
    copied: 'Copied',
  },
  sharePage: {
    invalidTitle: 'Invalid Playlist Link',
    backHome: 'Back to Home',
    subtitle: (count) => `Shared playlist with ${count} ${count === 1 ? 'track' : 'tracks'}. Play now or save to your library.`,
    playPlaylist: 'Play Playlist',
    saveToLibrary: 'Save to My Library',
    savedOpenPlaylist: 'Saved, Open Playlist',
    trackListAria: 'Shared tracks',
  },
  settingsModal: {
    title: 'Settings',
    subtitle: 'Adjust screen brightness mode, cover colors, and accent palette.',
    closeAria: 'Close settings dialog',
    displayMode: 'Appearance Mode',
    lightMode: 'Light Mode',
    darkMode: 'Dark Mode',
    colorSource: 'Color Source',
    dynamicTitle: 'Follow Cover Art',
    dynamicHint: 'Accent shifts with song artwork',
    presetTitle: 'Selected Color',
    presetHint: 'Lock one custom palette',
    paletteLabel: 'Color Palette',
    customColor: 'Custom Color',
    customColorAria: 'Pick custom color',
    hexLabel: 'Color Hex Code',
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
  shelves: {
    'electronic-ncs': {
      title: 'Electronic & Synth',
      subtitle: 'High-energy electronic tracks to keep you moving',
    },
    'global-hits': {
      title: 'Global Hits & Classics',
      subtitle: 'Popular songs across eras ready for instant playback',
    },
    'focus-chill': {
      title: 'Focus & Late Night',
      subtitle: 'Instrumental beats and synthwave for deep work or winding down',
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
  },
  header: {
    searchPlaceholder: 'Cari lagu, artis, atau tempel tautan YouTube...',
    searchLabel: 'Cari lagu, artis, atau tempel URL YouTube',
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
    urlVideoReady: 'Tautan video YouTube siap dimuat',
    urlPlaylistReady: 'Tautan playlist YouTube siap dimuat',
    loadUrlAction: 'Muat Tautan',
    searchAction: 'Cari',
    searchActionAria: 'Cari di YouTube',
    searching: 'Mencari musik...',
    resolvingTrack: 'Mencari video untuk diputar...',
    noMatches: 'Belum ada lagu yang cocok di koleksi lokal.',
    tryAnotherKeyword: 'Tekan Enter atau klik Cari untuk mencari di YouTube, atau tempel tautan YouTube.',
    resultsHeader: 'Hasil YouTube',
    localMatchesHeader: 'Siap Diputar',
    suggestionsHeader: 'Saran Lagu Gratis',
    cachedResultsHeader: 'Hasil Tersimpan',
    pressEnterHint: 'Tekan Enter untuk cari di YouTube',
    openYoutubeSearch: 'Cari di YouTube',
    quotaFallbackBanner:
      'Kuota harian YouTube API penuh. Menampilkan lagu lokal & saran gratis — tempel tautan YouTube di atas untuk memutar langsung.',
    minCharsError: 'Ketik minimal 2 karakter atau tempel URL YouTube.',
    genericError: 'Gagal memproses pencarian lagu.',
    rateLimitError: 'Terlalu banyak pencarian beruntun. Tunggu sebentar atau tempel link YouTube.',
    closePreview: 'Tutup pratinjau pencarian',
    previewLabel: 'Pratinjau hasil pencarian langsung',
  },
  home: {
    regionGroupLabel: 'Pilih wilayah chart',
    regionGlobal: 'Global',
    regionIndonesia: 'Indonesia',
    headingGlobal: 'Musik Populer Dunia',
    headingIndonesia: 'Musik Populer Indonesia',
    categoriesHeading: 'Kategori',
    categoryAll: 'Semua',
    filterGroupLabel: 'Filter kategori musik',
    chartHeadingGlobal: 'Tangga Lagu Dunia',
    chartHeadingIndonesia: 'Tangga Lagu Indonesia',
    loadingTracks: 'Memuat daftar lagu',
    loadErrorTitle: 'Gagal memuat musik',
    reloadButton: 'Muat Ulang',
    emptyCategory: 'Belum ada lagu untuk kategori ini.',
    viewAllTracks: 'Lihat Semua Lagu',
    recentlyPlayedHeading: 'Diputar Terakhir',
    recentlyPlayedSubtitle: 'Riwayat putar di perangkat ini',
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
    selectTrackPrompt: 'Pilih lagu untuk memutar lewat player resmi YouTube.',
    loading: 'Memuat...',
    controlsRegion: 'Kontrol pemutar musik',
    prevTrack: 'Lagu sebelumnya',
    nextTrack: 'Lagu berikutnya',
    play: 'Putar lagu',
    pause: 'Jeda lagu',
    seekLabel: 'Geser posisi lagu',
    shuffleLabel: 'Acak antrean',
    repeatLabel: (mode) => `Mode ulangi: ${mode}`,
    muteLabel: 'Bisukan suara',
    unmuteLabel: 'Bunyikan suara',
    volumeLabel: 'Atur volume',
    openQueuePanel: 'Buka panel antrean dan video',
    dismissNotice: 'Tutup notifikasi pemutar',
    openOnYoutube: 'Buka di YouTube',
    addedToQueueNotice: (title) => `"${title}" ditambahkan ke antrean.`,
    playNextNotice: (title) => `"${title}" akan diputar berikutnya.`,
    embedBlockedNext: (title) => `"${title}" tidak mengizinkan pemutaran embed. Melompat ke lagu berikutnya.`,
    embedBlockedOnly: (title) => `"${title}" tidak mengizinkan pemutaran embed. Buka langsung di YouTube.`,
    playFailedCode: (title, code) => `Gagal memutar "${title}" (kode ${code}).`,
    youtubeApiFailed: 'Gagal memuat YouTube Player API.',
  },
  queue: {
    empty: 'Antrean masih kosong. Putar lagu atau tambahkan ke antrean untuk menyusun daftar putar.',
    heading: (count) => `Antrean Putar (${count})`,
    clearAll: 'Kosongkan',
    listAria: 'Daftar antrean musik',
    playFromQueue: (title) => `Putar ${title} dari antrean`,
    removeFromQueue: (title) => `Hapus ${title} dari antrean`,
    mobileButton: (count) => `Antrean (${count})`,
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
    info: 'Siapa pun yang membuka tautan ini bisa langsung memutar semua lagu atau menyimpannya ke koleksi browser mereka tanpa login.',
    tooLongWarning: (length) =>
      `Panjang URL melebihi 4000 karakter (${length} karakter) dan bisa terpotong di beberapa aplikasi chat. Gunakan Cadangan JSON di halaman Koleksi untuk playlist sangat besar.`,
    linkLabel: 'Tautan Playlist Terkompresi',
    copy: 'Salin',
    copied: 'Tersalin',
  },
  sharePage: {
    invalidTitle: 'Tautan Playlist Tidak Valid',
    backHome: 'Kembali ke Home',
    subtitle: (count) => `Playlist dibagikan dengan ${count} lagu. Putar langsung atau simpan ke koleksimu.`,
    playPlaylist: 'Putar Playlist',
    saveToLibrary: 'Simpan ke Library Saya',
    savedOpenPlaylist: 'Tersimpan, Buka Playlist',
    trackListAria: 'Daftar lagu dibagikan',
  },
  settingsModal: {
    title: 'Pengaturan',
    subtitle: 'Atur mode layar dan warna aksen sesuai kenyamananmu.',
    closeAria: 'Tutup pengaturan',
    displayMode: 'Mode Layar',
    lightMode: 'Light Mode',
    darkMode: 'Dark Mode',
    colorSource: 'Sumber Warna',
    dynamicTitle: 'Ikuti Sampul Lagu',
    dynamicHint: 'Aksen adaptif lagu aktif',
    presetTitle: 'Warna Pilihan',
    presetHint: 'Kunci palet tetap',
    paletteLabel: 'Palet Warna',
    customColor: 'Warna Kustom',
    customColorAria: 'Pilih warna kustom',
    hexLabel: 'Kode Hex Warna',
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
  shelves: {
    'electronic-ncs': {
      title: 'Elektronik & Synth',
      subtitle: 'Trek elektronik bertenaga untuk menemani aktivitas',
    },
    'global-hits': {
      title: 'Hits Dunia & Klasik',
      subtitle: 'Lagu populer lintas era yang siap diputar langsung',
    },
    'focus-chill': {
      title: 'Fokus & Larut Malam',
      subtitle: 'Alunan instrumental dan synthwave untuk kerja atau santai',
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
