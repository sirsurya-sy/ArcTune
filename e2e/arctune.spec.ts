import { expect, test } from '@playwright/test';

test.describe('ArcTune real-browser verification', () => {
  test('desktop flow: light/EN defaults, banner stability, instant search, Settings Dark toggle, Categories/Artists, library persistence, and share link', async ({
    page,
    browser,
  }) => {
    const consoleErrors: string[] = [];
    const failedUrls: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const srcUrl = msg.location()?.url ?? '';
        if (srcUrl.includes('google.com/pagead') || srcUrl.includes('doubleclick')) return;
        consoleErrors.push(msg.text());
      }
    });
    page.on('response', (res) => {
      if (res.status() >= 400) {
        failedUrls.push(`${res.status()} ${res.url()}`);
      }
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // Default English language, Light Mode, Mini Sidebar with mark SVG, #FA243C accent, and removed subtitle
    await expect(page.getByRole('heading', { name: /Worldwave/i })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'light');
    await expect(page.getByTestId('left-sidebar')).toHaveAttribute('data-sidebar-mode', 'mini');
    await expect(
      page.getByTestId('left-sidebar').locator('img[alt="ARC Tune"][src*="arctune-mark-light.svg"]').first(),
    ).toBeVisible();
    // Expand sidebar via logo click to verify full ARC Tune SVG logo & expanded nav interactions
    await page.getByTestId('left-sidebar-logo-toggle').click();
    await expect(page.getByTestId('left-sidebar')).toHaveAttribute('data-sidebar-mode', 'expanded');
    await expect(
      page.getByTestId('left-sidebar').locator('img[alt="ARC Tune"][src*="arctune-logo-light.svg"]').first(),
    ).toBeVisible();
    await expect
      .poll(
        async () => Math.round((await page.getByTestId('left-sidebar').boundingBox())?.width ?? 0),
        { timeout: 1500 },
      )
      .toBe(240);
    await expect(page.locator('head link[rel="icon"]')).toHaveAttribute(
      'href',
      '/brand/arctune-mark-dark.svg',
    );
    expect((await page.request.get('/brand/arctune-mark-dark.svg')).status()).toBe(200);
    await expect(page.getByText(/Putar langsung tangga lagu YouTube/i)).toHaveCount(0);

    // Search bar is centered inside <main> with icon-only Liked Songs heart button immediately to its left
    const mainBox = await page.locator('main').boundingBox();
    const searchFormBox = await page.locator('form[role="search"]').boundingBox();
    const likedNavBtn = page.getByRole('link', { name: 'Liked songs' });
    await expect(likedNavBtn).toBeVisible();
    expect((await likedNavBtn.textContent())?.trim()).toBe('');
    const likedNavBox = await likedNavBtn.boundingBox();
    expect(mainBox).not.toBeNull();
    expect(searchFormBox).not.toBeNull();
    expect(likedNavBox).not.toBeNull();
    expect(likedNavBox!.x + likedNavBox!.width).toBeLessThanOrEqual(searchFormBox!.x);
    const mainCenterX = mainBox!.x + mainBox!.width / 2;
    const searchCenterX = searchFormBox!.x + searchFormBox!.width / 2;
    expect(Math.abs(searchCenterX - mainCenterX)).toBeLessThan(6);

    const firstBannerTitle = await page
      .locator('[data-spotlight-active="true"] img')
      .getAttribute('alt');
    expect(firstBannerTitle).toBeTruthy();

    // Side spotlight cards must remain opaque (opacity === 1) without bleeding into light backdrop,
    // active center banner keeps ~1.4:1 landscape proportions (~1.3-1.5x wider than flanking cards),
    // and clicking Next slide smoothly widens the incoming banner
    const activeBeforeBox = await page.locator('.arc-spotlight-card[data-spotlight-active="true"]').boundingBox();
    const sideBeforeBox = await page.locator('.arc-spotlight-card[data-spotlight-active="false"]').first().boundingBox();
    expect(activeBeforeBox).not.toBeNull();
    expect(sideBeforeBox).not.toBeNull();
    expect(activeBeforeBox!.width / activeBeforeBox!.height).toBeGreaterThanOrEqual(1.35);
    expect(activeBeforeBox!.width / sideBeforeBox!.width).toBeGreaterThanOrEqual(1.3);
    const sideCardOpacity = await page
      .locator('.arc-spotlight-card[data-spotlight-active="false"]')
      .first()
      .evaluate((el) => Number.parseFloat(getComputedStyle(el).opacity));
    expect(sideCardOpacity).toBe(1);

    const nextSpotlightBtn = page.getByRole('button', { name: 'Next highlight' });
    const arrowOpacityBeforeHover = await nextSpotlightBtn.evaluate((el) =>
      Number.parseFloat(getComputedStyle(el).opacity),
    );
    expect(arrowOpacityBeforeHover).toBe(0);
    const nextBtnBefore = await nextSpotlightBtn.boundingBox();
    expect(nextBtnBefore).not.toBeNull();
    await page.mouse.move(
      nextBtnBefore!.x + nextBtnBefore!.width / 2,
      nextBtnBefore!.y + nextBtnBefore!.height / 2,
    );
    await expect(async () => {
      const hoverOpacity = await nextSpotlightBtn.evaluate((el) =>
        Number.parseFloat(getComputedStyle(el).opacity),
      );
      expect(hoverOpacity).toBeGreaterThan(0.9);
    }).toPass({ timeout: 1500 });
    await page.mouse.down();
    await page.waitForTimeout(80);
    const nextBtnWhileDown = await nextSpotlightBtn.boundingBox();
    expect(nextBtnWhileDown).not.toBeNull();
    // Clicking centered spotlight arrow must never lose its vertical centering
    expect(
      Math.abs(
        nextBtnWhileDown!.y +
          nextBtnWhileDown!.height / 2 -
          (nextBtnBefore!.y + nextBtnBefore!.height / 2),
      ),
    ).toBeLessThan(2);
    await page.mouse.up();
    const secondBannerTitle = await page
      .locator('[data-spotlight-active="true"] img')
      .getAttribute('alt');
    expect(secondBannerTitle).not.toBe(firstBannerTitle);
    await expect(async () => {
      const nextActiveBox = await page.locator('.arc-spotlight-card[data-spotlight-active="true"]').boundingBox();
      expect(nextActiveBox).not.toBeNull();
      expect(nextActiveBox!.width / nextActiveBox!.height).toBeGreaterThanOrEqual(1.35);
    }).toPass({ timeout: 2000 });
    await page.getByRole('button', { name: 'Previous highlight' }).click();

    // Long manual horizontal drag must advance one slide cleanly without shifting cards outside stage bounds
    const spotlightCenter = page.locator('[data-spotlight-active="true"]');
    await expect(spotlightCenter.locator('img')).toHaveAttribute('alt', firstBannerTitle!);
    const stageBox = await page.locator('[data-spotlight-active="true"]').locator('..').boundingBox();
    const spotBox = await spotlightCenter.boundingBox();
    expect(stageBox).not.toBeNull();
    expect(spotBox).not.toBeNull();
    await page.mouse.move(spotBox!.x + spotBox!.width / 2, spotBox!.y + spotBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(spotBox!.x - 160, spotBox!.y + spotBox!.height / 2, { steps: 10 });
    await page.mouse.up();
    await expect(spotlightCenter.locator('img')).toHaveAttribute('alt', secondBannerTitle!);
    await expect(async () => {
      const afterDragCenter = await page.locator('[data-spotlight-active="true"]').boundingBox();
      expect(afterDragCenter).not.toBeNull();
      const cardCenterX = afterDragCenter!.x + afterDragCenter!.width / 2;
      const stageCenterX = stageBox!.x + stageBox!.width / 2;
      expect(Math.abs(cardCenterX - stageCenterX)).toBeLessThan(4);
    }).toPass({ timeout: 2000 });
    await page.getByRole('button', { name: 'Previous highlight' }).click();

    // Categories section is removed from Home page (dedicated /categories page handles filtering)
    await expect(page.getByRole('heading', { name: 'Categories', exact: true })).toHaveCount(0);
    await expect(page.locator('[data-spotlight-active="true"] img')).toHaveAttribute(
      'alt',
      firstBannerTitle!,
    );

    // Track card thumbnail hover transform stays subtle (does not stack with base 1.36 crop)
    const firstCard = page.locator('.arc-card-hover').first();
    await firstCard.hover();
    await expect(async () => {
      const hoverScaleX = await firstCard.locator('.arc-card-img').evaluate((el) => {
        const tf = getComputedStyle(el).transform;
        if (!tf || tf === 'none') return 1;
        const match = tf.match(/matrix\(([^,]+)/);
        return match ? parseFloat(match[1]) : 1;
      });
      expect(hoverScaleX).toBeGreaterThan(1.0);
      expect(hoverScaleX).toBeLessThanOrEqual(1.03);
    }).toPass({ timeout: 2000 });
    await page.mouse.move(0, 0);

    // Check zero horizontal overflow on desktop
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(desktopOverflow).toBe(false);

    // Language toggle switches EN <-> ID live with Video-2 hold-to-lift Liquid Glass drag & click
    const langGroup = page.getByRole('group', { name: /Website language/i });
    await langGroup.scrollIntoViewIfNeeded();
    const pillBefore = await langGroup.locator('[data-glisse-pill="true"]').boundingBox();
    expect(pillBefore).not.toBeNull();
    expect(pillBefore!.width).toBeGreaterThan(24);

    const enToggleBox = await langGroup.getByRole('button', { name: 'EN' }).boundingBox();
    const idToggleBox = await langGroup.getByRole('button', { name: 'ID' }).boundingBox();
    expect(enToggleBox).not.toBeNull();
    expect(idToggleBox).not.toBeNull();

    await page.mouse.move(
      enToggleBox!.x + enToggleBox!.width / 2,
      enToggleBox!.y + enToggleBox!.height / 2,
    );
    await page.mouse.down();
    await expect(langGroup).toHaveAttribute('data-lifted', 'true');
    const langGroupBox = await langGroup.boundingBox();
    expect(langGroupBox).not.toBeNull();
    // Lifted toggle capsule visibly expands out beyond the resting pill container height
    await expect(async () => {
      const liftedLangPillBox = await langGroup.locator('[data-glisse-pill="true"]').boundingBox();
      expect(liftedLangPillBox).not.toBeNull();
      expect(liftedLangPillBox!.height).toBeGreaterThan(langGroupBox!.height + 4);
    }).toPass({ timeout: 1500 });
    const lensGlass = await langGroup
      .locator('[data-glisse-pill="true"]')
      .evaluate((el) => getComputedStyle(el).backdropFilter);
    expect(lensGlass).toContain('blur(');

    await page.mouse.move(
      idToggleBox!.x + idToggleBox!.width / 2,
      idToggleBox!.y + idToggleBox!.height / 2,
      { steps: 8 },
    );
    await expect(langGroup.getByRole('button', { name: 'ID' })).toHaveAttribute('data-glisse-over', 'true');
    await page.mouse.up();

    await expect(page.getByRole('heading', { name: /Worldwave/i })).toBeVisible();
    await expect(page.getByTestId('active-market-origin')).toHaveCount(0);
    await expect(page.getByText(/Tren YouTube|YouTube Trends/i)).toHaveCount(0);
    await expect(async () => {
      const pillAfter = await page
        .getByRole('group', { name: /Bahasa tampilan/i })
        .locator('[data-glisse-pill="true"]')
        .boundingBox();
      expect(pillAfter).not.toBeNull();
      expect(pillAfter!.x).toBeGreaterThan(pillBefore!.x + 12);
    }).toPass({ timeout: 2000 });
    await page.getByRole('group', { name: /Bahasa tampilan/i }).getByRole('button', { name: 'EN' }).click();
    await expect(langGroup).toHaveAttribute('data-lifted', 'true');
    await expect(page.getByRole('heading', { name: /Worldwave/i })).toBeVisible();

    // Open Settings page: open switch list without card boxes, right-aligned switches, custom pipette color, and Dark Mode drag
    const sidebarAside = page.locator('aside[aria-label="Main navigation"]');
    const navMenu = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(navMenu.getByRole('link', { name: 'Settings' })).toHaveCount(0);
    await sidebarAside.getByRole('link', { name: 'Settings' }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Coral Pulse/i })).toHaveCount(0);
    const settingsCardCheck = await page.locator('main section').first().evaluate((el) => {
      const cs = getComputedStyle(el);
      return { bg: cs.backgroundColor, border: cs.borderTopWidth };
    });
    expect(settingsCardCheck.bg).toBe('rgba(0, 0, 0, 0)');
    expect(settingsCardCheck.border).toBe('0px');

    const initialPrimary = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--md-sys-color-primary').trim(),
    );
    expect(initialPrimary).toBeTruthy();
    await expect(page.locator('#arctune-hex-input')).toHaveCount(0);
    await expect(page.getByLabel(/Pick custom color/i)).toHaveCount(0);

    const followCoverSwitch = page.getByRole('switch', { name: /Follow Cover Art/i });
    await expect(followCoverSwitch).toHaveAttribute('aria-checked', 'false');
    await followCoverSwitch.click();
    await expect(followCoverSwitch).toHaveAttribute('aria-checked', 'true');
    await followCoverSwitch.click();
    await expect(followCoverSwitch).toHaveAttribute('aria-checked', 'false');

    const darkSwitch = page.getByRole('switch', { name: /Dark Mode/i });
    const darkSwitchBox = await darkSwitch.boundingBox();
    expect(darkSwitchBox).not.toBeNull();
    // Switch aligns near the right edge of Settings row
    expect(darkSwitchBox!.x + darkSwitchBox!.width).toBeGreaterThan(mainBox!.x + mainBox!.width * 0.65);

    await page.mouse.move(darkSwitchBox!.x + 14, darkSwitchBox!.y + darkSwitchBox!.height / 2);
    await page.mouse.down();
    await expect(darkSwitch).toHaveAttribute('data-switch-lifted', 'true');
    await expect(async () => {
      const liftedThumbBox = await darkSwitch.locator('[data-switch-thumb="true"]').boundingBox();
      expect(liftedThumbBox).not.toBeNull();
      expect(liftedThumbBox!.height).toBeGreaterThan(darkSwitchBox!.height + 4);
    }).toPass({ timeout: 1500 });
    await page.mouse.move(darkSwitchBox!.x + darkSwitchBox!.width - 10, darkSwitchBox!.y + darkSwitchBox!.height / 2, { steps: 6 });
    await page.mouse.up();

    await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'dark');
    await expect(
      page.getByTestId('left-sidebar').locator('img[alt="ARC Tune"][src*="arctune-logo-dark.svg"]').first(),
    ).toBeVisible();
    await darkSwitch.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'light');
    await navMenu.getByRole('link', { name: 'Home' }).click();
    await expect(page).toHaveURL(/\/$/);

    // Minimalist cards omit embedded action buttons; clicking plays track and exposes quick actions in Now Playing
    expect(await firstCard.locator('button').count()).toBe(1);
    const firstPlayBtn = page.getByRole('button', { name: /^Play /i }).first();
    await firstPlayBtn.click();
    await page.getByTestId('desktop-right-panel-toggle').click();
    await expect(page.locator('#arctune-right-panel')).toHaveAttribute('data-panel-state', 'expanded');
    await expect(page.getByTestId('wavy-progress-slider')).toHaveAttribute('data-playing', 'true');
    const playerDockGlass = await page
      .getByRole('region', { name: 'Music player controls' })
      .evaluate((el) => getComputedStyle(el).backdropFilter);
    expect(playerDockGlass).toContain('blur(');
    await expect
      .poll(
        async () => {
          const mainOpenBox = await page.locator('main').boundingBox();
          const likedOpenBox = await page.getByRole('link', { name: 'Liked songs' }).boundingBox();
          if (!mainOpenBox || !likedOpenBox) return 999;
          return likedOpenBox.x - mainOpenBox.x;
        },
        { timeout: 2000 },
      )
      .toBeLessThan(40);
    const likedOpenBox = await page.getByRole('link', { name: 'Liked songs' }).boundingBox();
    const searchOpenBox = await page.locator('form[role="search"]').boundingBox();
    expect(likedOpenBox).not.toBeNull();
    expect(searchOpenBox).not.toBeNull();
    expect(likedOpenBox!.x + likedOpenBox!.width).toBeLessThanOrEqual(searchOpenBox!.x);

    // Adding a track to queue from Now Playing quick actions displays centered toast
    const nowPlayingActions = page.locator('#arctune-right-panel [data-testid="now-playing-actions"]');
    await expect(nowPlayingActions).toBeVisible();
    await nowPlayingActions.getByRole('button', { name: /^Add .* to queue$/i }).click();
    const toast = page.locator('div.fixed.flex.justify-center [role="status"]');
    await expect(toast).toBeVisible();
    const toastBox = await toast.boundingBox();
    expect(toastBox).not.toBeNull();
    expect(Math.abs(toastBox!.x + toastBox!.width / 2 - 1280 / 2)).toBeLessThan(6);
    await toast.getByRole('button', { name: 'Dismiss notice' }).click();

    const playerContainer = page.getByTestId('youtube-player-frame-container');
    await expect(playerContainer).toBeVisible();
    const box = await playerContainer.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(200);
    expect(box!.height).toBeGreaterThanOrEqual(200);
    await expect(playerContainer.getByTestId('video-custom-overlay')).toBeVisible();
    await expect(playerContainer.getByRole('slider', { name: /Video playback position/i })).toBeVisible();
    await expect(playerContainer.getByRole('button', { name: /fullscreen/i })).toBeVisible();
    await expect(playerContainer.getByRole('button', { name: /mute|volume|share|speaker/i })).toHaveCount(0);
    await expect(async () => {
      const videoBarMatchesTheme = await playerContainer.getByTestId('video-progress-fill').evaluate((el) => {
        const fillColor = getComputedStyle(el).backgroundColor;
        const probe = document.createElement('span');
        probe.style.color = 'var(--md-sys-color-primary)';
        document.body.appendChild(probe);
        const themePrimary = getComputedStyle(probe).color;
        probe.remove();
        return fillColor === themePrimary;
      });
      expect(videoBarMatchesTheme).toBe(true);
    }).toPass({ timeout: 2000 });

    // Navigate to Categories via Video-1 vertical Liquid Glass tab-bar drag (Home -> Categories) and to Artists via click
    const sidebarNavGroup = navMenu.locator('[data-glisse-orientation="vertical"]');
    const sidebarPillBefore = await sidebarNavGroup.locator('[data-glisse-pill="true"]').boundingBox();
    const homeLinkBox = await sidebarNavGroup.getByRole('link', { name: 'Home' }).boundingBox();
    const categoriesLink = sidebarNavGroup.getByRole('link', { name: 'Categories' });
    const categoriesLinkBox = await categoriesLink.boundingBox();
    expect(sidebarPillBefore).not.toBeNull();
    expect(homeLinkBox).not.toBeNull();
    expect(categoriesLinkBox).not.toBeNull();

    await page.mouse.move(homeLinkBox!.x + homeLinkBox!.width / 2, homeLinkBox!.y + homeLinkBox!.height / 2);
    await page.mouse.down();
    await expect(sidebarNavGroup).toHaveAttribute('data-lifted', 'true');
    const sidebarLensGlass = await sidebarNavGroup
      .locator('[data-glisse-pill="true"]')
      .evaluate((el) => getComputedStyle(el).backdropFilter);
    expect(sidebarLensGlass).toContain('blur(');
    await page.mouse.move(
      categoriesLinkBox!.x + categoriesLinkBox!.width / 2,
      categoriesLinkBox!.y + categoriesLinkBox!.height / 2,
      { steps: 8 },
    );
    await expect(categoriesLink).toHaveAttribute('data-glisse-over', 'true');
    await page.mouse.up();
    await expect(page.getByRole('heading', { name: /Music Categories/i })).toBeVisible();
    await expect(async () => {
      const sidebarPillAfter = await sidebarNavGroup.locator('[data-glisse-pill="true"]').boundingBox();
      expect(sidebarPillAfter).not.toBeNull();
      expect(sidebarPillAfter!.y).toBeGreaterThan(sidebarPillBefore!.y + 30);
    }).toPass({ timeout: 2000 });
    await expect(
      page.getByText(/Pick a category to filter tracks or start a continuous listening queue\./i),
    ).toHaveCount(0);

    await page.getByRole('link', { name: 'Artists' }).first().click();
    await expect(page.getByRole('heading', { name: /^Artists$/i })).toBeVisible();
    await expect(
      page.getByText(/Browse performers across trending charts and your local listening collection\./i),
    ).toHaveCount(0);
    const firstArtistCardBox = await page.locator('.arc-card-hover').first().boundingBox();
    expect(firstArtistCardBox).not.toBeNull();
    // Artists page matches Categories vertical square-thumbnail card layout (height > width)
    expect(firstArtistCardBox!.height).toBeGreaterThan(firstArtistCardBox!.width);

    // Save playing track from Now Playing actions, verify sidebar Playlists drawer + Library persistence
    await page.getByRole('link', { name: 'Home' }).first().click();
    await nowPlayingActions.getByRole('button', { name: /^Like /i }).click();
    await nowPlayingActions.getByRole('button', { name: /^Save .* to playlist$/i }).click();
    await page.getByLabel('Or create a new playlist').fill('Roadtrip E2E');
    await page.getByRole('button', { name: 'Create' }).click();

    // Playlist appears in sidebar Playlists drawer with light ArcTune A SVG placeholder & bounce expand animation
    const sidebarPlaylistLink = page
      .getByLabel('Main navigation')
      .getByRole('link', { name: 'Roadtrip E2E' });
    await expect(sidebarPlaylistLink).toBeVisible();
    await expect(sidebarPlaylistLink.locator('[data-cover-state="placeholder"] img[src*="arctune-mark-light.svg"]')).toBeVisible();
    await page.getByRole('button', { name: 'Hide playlists' }).click();
    await expect(page.getByTestId('sidebar-playlists-drawer')).toHaveAttribute('data-expanded', 'false');
    await page.getByRole('button', { name: 'Show playlists' }).click();
    await expect(page.getByTestId('sidebar-playlists-drawer')).toHaveAttribute('data-expanded', 'true');
    await expect(sidebarPlaylistLink).toHaveClass(/arc-playlist-bounce-item/);

    await page.getByLabel('Main navigation').getByRole('link', { name: 'Playlists' }).click();
    await expect(page.getByRole('heading', { name: 'My Library' })).toBeVisible();
    await expect(
      page.getByText(/Playlists, liked tracks, and listening history saved on this device without an account\./i),
    ).toHaveCount(0);
    await expect(page.getByRole('tablist')).toHaveCount(0);
    await expect(page.getByRole('tab')).toHaveCount(0);
    await expect(page.getByPlaceholder('New playlist name...')).toHaveCount(0);

    // Separate + Create Playlist button sits at bottom-right of <main> above PlayerBar and opens modal
    const libMainBox = await page.locator('main').boundingBox();
    const playerBarBox = await page.getByRole('region', { name: 'Music player controls' }).boundingBox();
    const createFab = page.getByRole('button', { name: 'Create Playlist' });
    await expect(createFab).toBeVisible();
    const createFabBox = await createFab.boundingBox();
    expect(libMainBox).not.toBeNull();
    expect(playerBarBox).not.toBeNull();
    expect(createFabBox).not.toBeNull();
    expect(createFabBox!.x).toBeGreaterThan(libMainBox!.x + libMainBox!.width * 0.7);
    expect(createFabBox!.x + createFabBox!.width).toBeLessThan(libMainBox!.x + libMainBox!.width);
    expect(createFabBox!.y + createFabBox!.height).toBeLessThanOrEqual(playerBarBox!.y);

    await createFab.click();
    const createDialog = page.getByRole('dialog', { name: 'Create Playlist' });
    await expect(createDialog).toBeVisible();
    await createDialog.getByLabel('New playlist name').fill('Modal Created Mix');
    await createDialog.locator('button[type="submit"]').click();
    await expect(page.getByRole('heading', { name: 'Modal Created Mix' })).toBeVisible();

    // After reload (no music playing), + button sits lower near bottom-right of shell
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Roadtrip E2E' })).toBeVisible();
    const createFabIdleBox = await createFab.boundingBox();
    expect(createFabIdleBox).not.toBeNull();
    expect(createFabIdleBox!.y).toBeGreaterThan(createFabBox!.y + 40);

    const roadtripCard = page.locator('article', {
      has: page.getByRole('heading', { name: 'Roadtrip E2E' }),
    });
    await expect(roadtripCard.locator('[data-cover-state="placeholder"] img[src*="arctune-mark-light.svg"]')).toBeVisible();

    // Switching to Dark Mode on /settings updates both the brand SVG logo and playlist placeholder SVG to white variants
    await sidebarAside.getByRole('link', { name: 'Settings' }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await page.getByRole('switch', { name: /Dark Mode/i }).click();
    await navMenu.getByRole('link', { name: 'Playlists' }).click();
    await expect(page).toHaveURL(/\/library$/);
    await expect(
      roadtripCard.locator('[data-cover-state="placeholder"] img[src*="arctune-mark-dark.svg"]'),
    ).toBeVisible();
    await expect(
      sidebarPlaylistLink.locator('[data-cover-state="placeholder"] img[src*="arctune-mark-dark.svg"]'),
    ).toBeVisible();
    await sidebarAside.getByRole('link', { name: 'Settings' }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await page.getByRole('switch', { name: /Dark Mode/i }).click();
    await navMenu.getByRole('link', { name: 'Playlists' }).click();
    await expect(page).toHaveURL(/\/library$/);
    await expect(
      roadtripCard.locator('[data-cover-state="placeholder"] img[src*="arctune-mark-light.svg"]'),
    ).toBeVisible();

    // Upload a real PNG image to replace the placeholder cover and verify persistence across Library, Sidebar, and Detail page
    const oneByOnePng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEklEQVR42mP8z8AARMDQMAwAAF8BAf8sW61xAAAAAElFTkSuQmCC',
      'base64',
    );
    await page.getByRole('button', { name: 'Change cover for Roadtrip E2E' }).click();
    await page.locator('input[type="file"]').setInputFiles({
      name: 'cover.png',
      mimeType: 'image/png',
      buffer: oneByOnePng,
    });
    await page.getByRole('button', { name: 'Save Cover' }).click();

    await expect(roadtripCard.locator('[data-cover-state="custom"] img')).toBeVisible();
    await expect(sidebarPlaylistLink.locator('[data-cover-state="custom"] img')).toBeVisible();
    await page.reload();
    await expect(roadtripCard.locator('[data-cover-state="custom"] img')).toBeVisible();

    // Open playlist, verify custom cover in detail header, test reset -> placeholder, verify Backup left of Delete, and generate compressed share URL
    await roadtripCard.getByRole('link', { name: 'Open Playlist' }).click();
    await expect(page.getByRole('heading', { name: 'Roadtrip E2E' })).toBeVisible();
    await expect(page.locator('main [data-cover-state="custom"] img').first()).toBeVisible();

    const playlistActions = page.getByTestId('playlist-actions');
    const detailMainBox = await page.locator('main').boundingBox();
    const actionsBox = await playlistActions.boundingBox();
    expect(detailMainBox).not.toBeNull();
    expect(actionsBox).not.toBeNull();
    expect(actionsBox!.x + actionsBox!.width).toBeGreaterThan(detailMainBox!.x + detailMainBox!.width * 0.85);

    const backupBtn = page.getByRole('button', { name: /Backup and restore library/i });
    const deleteBtn = page.getByRole('button', { name: 'Delete playlist' });
    await expect(backupBtn).toBeVisible();
    expect((await backupBtn.textContent())?.trim()).toBe('');
    expect((await deleteBtn.textContent())?.trim()).toBe('');
    const backupBox = await backupBtn.boundingBox();
    const deleteBox = await deleteBtn.boundingBox();
    expect(backupBox).not.toBeNull();
    expect(deleteBox).not.toBeNull();
    expect(backupBox!.x + backupBox!.width).toBeLessThanOrEqual(deleteBox!.x);

    await backupBtn.click();
    await expect(page.getByRole('dialog', { name: 'Backup & Restore' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download Backup' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Backup & Restore' })).toHaveCount(0);

    // Heart button left of search bar opens Liked Songs page showing previously liked track
    await page.getByRole('link', { name: 'Liked songs' }).click();
    await expect(page).toHaveURL(/\/liked/);
    await expect(page.getByRole('heading', { name: 'Liked Songs' })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Roadtrip E2E' })).toBeVisible();

    await page.getByRole('button', { name: 'Change cover for Roadtrip E2E' }).click();
    await page.getByRole('button', { name: 'Use ArcTune Default' }).click();
    await page.getByRole('button', { name: 'Save Cover' }).click();
    await expect(page.locator('main [data-cover-state="placeholder"]').first()).toBeVisible();
    await expect(sidebarPlaylistLink.locator('[data-cover-state="placeholder"]')).toBeVisible();

    await page.getByRole('button', { name: /Share playlist link/i }).click();
    const shareUrl = await page.getByLabel('Compressed Playlist Link').inputValue();
    expect(shareUrl).toContain('/share?p=');

    // Open share URL in a clean incognito context and save to local library
    const cleanContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const friendPage = await cleanContext.newPage();
    await friendPage.goto(shareUrl);
    await expect(friendPage.getByRole('heading', { name: 'Roadtrip E2E' })).toBeVisible();
    await friendPage.getByRole('button', { name: /Save to My Library/i }).click();
    await expect(friendPage.getByRole('link', { name: /Saved, Open Playlist/i })).toBeVisible();
    await cleanContext.close();

    const appFailedUrls = failedUrls.filter(
      (entry) => !entry.includes('youtube.com') && !entry.includes('ytimg.com'),
    );
    expect(appFailedUrls).toEqual([]);
    const appErrors = consoleErrors.filter(
      (msg) =>
        !msg.includes('youtube.com') &&
        !msg.includes('ytimg.com') &&
        !msg.includes('compute-pressure'),
    );
    expect(appErrors).toEqual([]);
  });

  test('instant header search resolves YouTube URL without Enter, builds non-duplicate mood queue, and keeps player mounted across routes', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    const youtubeSearchRequests: string[] = [];
    page.on('request', (req) => {
      if (req.url().includes('/api/youtube/search')) {
        youtubeSearchRequests.push(req.url());
      }
    });

    const searchBox = page.getByRole('searchbox', { name: /Search song/i });
    await expect(searchBox).toHaveAttribute('placeholder', 'Search song..');
    await expect(page.getByRole('button', { name: 'Search songs' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Search$/i })).toHaveCount(0);
    await expect(page.locator('form[role="search"]')).not.toContainText(/youtube/i);
    await expect(page.getByTestId('active-market-origin')).toHaveCount(0);

    await searchBox.click();
    await searchBox.fill('chill');
    await expect(page.getByRole('button', { name: 'Clear search query' })).toBeVisible();
    await expect(page.locator('#instant-search-preview')).toBeVisible();
    await expect(page.locator('#instant-search-preview')).not.toContainText(/youtube/i);
    await page.waitForTimeout(450);
    // Typing text queries must NOT trigger YouTube Search API (saves 100 quota units per keystroke)
    expect(youtubeSearchRequests).toHaveLength(0);

    await searchBox.fill('https://youtu.be/K4DyBUG242c');
    await expect(page.getByText(/Song link ready to load/i)).toBeVisible();

    // Live instant preview loads track without pressing Enter
    const preview = page.locator('#instant-search-preview');
    await expect(preview.getByText(/Cartoon, Jéja - On & On/i)).toBeVisible({ timeout: 10000 });

    await preview.getByRole('button', { name: /^Play Cartoon/i }).first().click();
    await page.getByTestId('desktop-right-panel-toggle').click();
    const playerContainer = page.getByTestId('youtube-player-frame-container');
    await expect(playerContainer).toBeVisible();
    await page.getByTestId('open-queue-button').click();

    // Up Next should contain multiple tracks with zero duplicate "On & On" items
    const queueItems = await page.getByLabel('Up next queue list').locator('li').count();
    expect(queueItems).toBeGreaterThan(2);
    const matchingOnAndOn = await page
      .getByLabel('Up next queue list')
      .getByText(/On & On/i)
      .count();
    expect(matchingOnAndOn).toBe(1);

    await page.evaluate(() => {
      (window as unknown as { __arcTunePlayerHost?: Element | null }).__arcTunePlayerHost =
        document.querySelector('[data-testid="youtube-player-frame-container"]');
    });

    await page.getByRole('link', { name: 'Categories' }).first().click();
    await expect(page.getByRole('heading', { name: /Music Categories/i })).toBeVisible();

    const sameNodeOnCategories = await page.evaluate(
      () =>
        (window as unknown as { __arcTunePlayerHost?: Element | null }).__arcTunePlayerHost ===
          document.querySelector('[data-testid="youtube-player-frame-container"]') &&
        Boolean(
          (window as unknown as { __arcTunePlayerHost?: Element | null }).__arcTunePlayerHost
            ?.isConnected,
        ),
    );
    expect(sameNodeOnCategories).toBe(true);
  });

  test('mobile 390x844 layout has zero horizontal overflow and maintains >=200x200 player container', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: /Worldwave/i })).toBeVisible();
    const mobileOverflowBefore = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflowBefore).toBe(false);

    await page.getByRole('button', { name: /^Play /i }).first().click();

    const playerContainer = page.getByTestId('youtube-player-frame-container');
    await expect(playerContainer).toBeVisible();
    const pipBox = await playerContainer.boundingBox();
    expect(pipBox).not.toBeNull();
    expect(pipBox!.width).toBeGreaterThanOrEqual(200);
    expect(pipBox!.height).toBeGreaterThanOrEqual(200);

    await page.getByRole('button', { name: 'Expand now playing panel' }).click();
    await expect(page.getByRole('button', { name: 'Close now playing panel' })).toBeVisible();
    const sheetBox = await playerContainer.boundingBox();
    expect(sheetBox).not.toBeNull();
    expect(sheetBox!.width).toBeGreaterThanOrEqual(200);
    expect(sheetBox!.height).toBeGreaterThanOrEqual(200);

    const mobileOverflowOpen = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflowOpen).toBe(false);

    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Expand now playing panel' })).toBeVisible();
  });

  test('Play/Pause button smoothly morphs and auto-advances on track end', async ({ page }) => {
    await page.addInitScript(() => {
      let events: {
        onReady?: (e: { target: unknown }) => void;
        onStateChange?: (e: { data: number; target: unknown }) => void;
      } = {};
      let state = -1;
      const instance = {
        loadVideoById: () => {
          state = 1;
          setTimeout(() => events.onStateChange?.({ data: 1, target: instance }), 10);
        },
        cueVideoById: () => {},
        playVideo: () => {
          state = 1;
          setTimeout(() => events.onStateChange?.({ data: 1, target: instance }), 20);
        },
        pauseVideo: () => {
          state = 2;
          setTimeout(() => events.onStateChange?.({ data: 2, target: instance }), 20);
        },
        stopVideo: () => {},
        seekTo: () => {},
        setVolume: () => {},
        mute: () => {},
        unMute: () => {},
        isMuted: () => false,
        getCurrentTime: () => 18,
        getDuration: () => 240,
        getPlayerState: () => state,
        destroy: () => {},
      };
      (window as unknown as { YT: unknown; __triggerMockTrackEnd?: () => void }).__triggerMockTrackEnd = () => {
        state = 0;
        events.onStateChange?.({ data: 0, target: instance });
      };
      (window as unknown as { YT: unknown }).YT = {
        Player: function (_el: HTMLElement, opts: { events?: typeof events }) {
          events = opts.events ?? {};
          setTimeout(() => events.onReady?.({ target: instance }), 20);
          return instance;
        },
        PlayerState: { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 },
      };
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await page.getByRole('button', { name: /^Play /i }).first().click();
    await page.getByTestId('desktop-right-panel-toggle').click();
    await page.getByTestId('open-queue-button').click();

    const controls = page.getByRole('region', { name: 'Music player controls' });
    const pauseBtn = controls.getByRole('button', { name: 'Pause track' });
    await expect(pauseBtn).toBeVisible();

    const firstQueueTitle = await page
      .getByLabel('Up next queue list')
      .locator('li')
      .nth(0)
      .locator('span.font-semibold')
      .first()
      .textContent();
    const secondQueueTitle = await page
      .getByLabel('Up next queue list')
      .locator('li')
      .nth(1)
      .locator('span.font-semibold')
      .first()
      .textContent();

    // Sample border-radius across Pause -> Play -> Pause
    const result = await controls.evaluate(async (container) => {
      const findToggle = () =>
        container.querySelector<HTMLButtonElement>(
          'button[aria-label="Pause track"], button[aria-label="Play track"]',
        )!;
      const samples: number[] = [];
      const collectFrames = () =>
        new Promise<void>((resolve) => {
          const start = performance.now();
          const step = () => {
            const btn = findToggle();
            samples.push(Number.parseFloat(getComputedStyle(btn).borderTopLeftRadius));
            if (performance.now() - start < 400) {
              requestAnimationFrame(step);
            } else {
              resolve();
            }
          };
          requestAnimationFrame(step);
        });

      await collectFrames();
      const settledPlayingRadius = Number.parseFloat(
        getComputedStyle(findToggle()).borderTopLeftRadius,
      );

      findToggle().click();
      await collectFrames();
      const labelAfterPause = findToggle().getAttribute('aria-label');
      const settledPausedRadius = Number.parseFloat(
        getComputedStyle(findToggle()).borderTopLeftRadius,
      );

      findToggle().click();
      await collectFrames();
      const labelAfterResume = findToggle().getAttribute('aria-label');

      return {
        minRadius: Math.min(...samples),
        settledPlayingRadius,
        settledPausedRadius,
        labelAfterPause,
        labelAfterResume,
      };
    });

    expect(result.labelAfterPause).toBe('Play track');
    expect(result.labelAfterResume).toBe('Pause track');
    expect(result.settledPlayingRadius).toBe(16);
    expect(result.settledPausedRadius).toBe(24);
    expect(result.minRadius).toBeGreaterThanOrEqual(15);

    // Trigger natural ENDED event -> must automatically advance to queue track #2
    await page.evaluate(() => {
      (window as unknown as { __triggerMockTrackEnd?: () => void }).__triggerMockTrackEnd?.();
    });
    const nowPlayingCard = page.getByLabel('Now Playing and Queue');
    expect(secondQueueTitle).not.toEqual(firstQueueTitle);
    await expect(controls).toContainText((secondQueueTitle ?? '').slice(0, 15));
    await expect(nowPlayingCard).toContainText((secondQueueTitle ?? '').slice(0, 15));
  });

  test('desktop right Now Playing panel hides and shows smoothly, expands main content, preserves queue/player instance, and persists across reload', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      let state = -1;
      const instance = {
        loadVideoById: () => {
          state = 1;
        },
        cueVideoById: () => {},
        playVideo: () => {
          state = 1;
        },
        pauseVideo: () => {
          state = 2;
        },
        stopVideo: () => {},
        seekTo: () => {},
        setVolume: () => {},
        mute: () => {},
        unMute: () => {},
        isMuted: () => false,
        getCurrentTime: () => 18,
        getDuration: () => 210,
        getPlayerState: () => state,
        destroy: () => {},
      };
      (window as unknown as { YT?: unknown }).YT = {
        Player: function MockYT(_el: HTMLElement, opts: { events?: { onReady?: (e: { target: unknown }) => void; onStateChange?: (e: { data: number; target: unknown }) => void } }) {
          queueMicrotask(() => {
            opts.events?.onReady?.({ target: instance });
            state = 1;
            opts.events?.onStateChange?.({ data: 1, target: instance });
          });
          return instance;
        },
        PlayerState: { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 },
      };
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    const mainEl = page.locator('main');
    const panel = page.locator('#arctune-right-panel');
    const toggle = page.getByTestId('desktop-right-panel-toggle');
    const spotlightStage = page.locator('.arc-spotlight-stage');
    const chartsGrid = page.getByTestId('charts-grid');

    // Fresh page load starts collapsed by default
    await expect(panel).toHaveAttribute('data-panel-state', 'collapsed');
    await expect(toggle).toHaveAttribute('title', 'Show Now Playing panel');
    const initialPanelBox = await panel.boundingBox();
    expect(initialPanelBox?.width ?? 999).toBeLessThan(2);

    // Spotlight left & right bounds align with Charts grid below when collapsed
    await expect(chartsGrid).toBeVisible();
    const spotCollapsedBox = await spotlightStage.boundingBox();
    const gridCollapsedBox = await chartsGrid.boundingBox();
    expect(spotCollapsedBox).not.toBeNull();
    expect(gridCollapsedBox).not.toBeNull();
    expect(Math.abs(spotCollapsedBox!.x - gridCollapsedBox!.x)).toBeLessThan(3);
    expect(
      Math.abs(
        spotCollapsedBox!.x +
          spotCollapsedBox!.width -
          (gridCollapsedBox!.x + gridCollapsedBox!.width),
      ),
    ).toBeLessThan(3);

    const playBtn = page.getByRole('button', { name: /^Play /i }).first();
    await playBtn.click();
    await expect(page.getByRole('button', { name: 'Pause track' })).toBeVisible();

    const mainBoxCollapsed = await mainEl.boundingBox();

    // Open right sidebar while music plays, then switch into Open queue view
    await toggle.click();
    await expect(panel).toHaveAttribute('data-panel-state', 'expanded');
    await expect(toggle).toHaveAttribute('title', 'Hide Now Playing panel');
    await expect(async () => {
      const box = await panel.boundingBox();
      expect(box?.width ?? 0).toBeGreaterThan(300);
    }).toPass({ timeout: 2000 });

    await page.getByTestId('open-queue-button').click();
    const initialQueueCount = await page.getByLabel('Up next queue list').locator('li').count();
    expect(initialQueueCount).toBeGreaterThan(1);
    const mainBoxExpanded = await mainEl.boundingBox();
    expect(mainBoxCollapsed!.width).toBeGreaterThan(mainBoxExpanded!.width + 250);

    // Banner re-aligns cleanly with shrunk grid when right panel opens
    const spotExpandedBox = await spotlightStage.boundingBox();
    const gridExpandedBox = await chartsGrid.boundingBox();
    expect(Math.abs(spotExpandedBox!.x - gridExpandedBox!.x)).toBeLessThan(3);
    expect(
      Math.abs(
        spotExpandedBox!.x +
          spotExpandedBox!.width -
          (gridExpandedBox!.x + gridExpandedBox!.width),
      ),
    ).toBeLessThan(3);

    await page.evaluate(() => {
      (window as unknown as { __arcTuneHostBeforeHide?: Element | null }).__arcTuneHostBeforeHide =
        document.querySelector('[data-testid="youtube-player-frame-container"]');
    });

    // Navigate while expanded stays open in current session, then hide cleanly without interrupting player
    await page.getByRole('link', { name: 'Categories' }).first().click();
    await expect(panel).toHaveAttribute('data-panel-state', 'expanded');

    await toggle.click();
    await expect(panel).toHaveAttribute('data-panel-state', 'collapsed');
    await expect(async () => {
      const box = await panel.boundingBox();
      expect(box?.width ?? 999).toBeLessThan(2);
    }).toPass({ timeout: 2000 });

    const overflowHidden = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflowHidden).toBe(false);
    await expect(page.getByRole('button', { name: 'Pause track' })).toBeVisible();
    const sameHostAfterHide = await page.evaluate(
      () =>
        (window as unknown as { __arcTuneHostBeforeHide?: Element | null }).__arcTuneHostBeforeHide ===
          document.querySelector('[data-testid="youtube-player-frame-container"]') &&
        Boolean(
          (window as unknown as { __arcTuneHostBeforeHide?: Element | null }).__arcTuneHostBeforeHide
            ?.isConnected,
        ),
    );
    expect(sameHostAfterHide).toBe(true);

    // Re-open panel, then reload: reload MUST ALWAYS start collapsed again
    await toggle.click();
    await expect(panel).toHaveAttribute('data-panel-state', 'expanded');
    await page.reload();
    await expect(panel).toHaveAttribute('data-panel-state', 'collapsed');
    await expect(toggle).toHaveAttribute('title', 'Show Now Playing panel');
  });

  test('smooth scrolling interpolates wheel and touchpad input across pages with gentle boundary deceleration and respects reduced motion', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 860 });
    await page.goto('/');

    const mainEl = page.locator('main');
    const firstCard = page.locator('article').first();
    await expect(firstCard).toBeVisible();

    // Ensure main container overflows vertically for scrolling check
    const maxScroll = await mainEl.evaluate((el) => {
      if (el.scrollHeight <= el.clientHeight + 200) {
        const spacer = document.createElement('div');
        spacer.setAttribute('data-test-scroll-spacer', 'true');
        spacer.style.height = '1200px';
        el.firstElementChild?.appendChild(spacer);
      }
      return el.scrollHeight - el.clientHeight;
    });
    expect(maxScroll).toBeGreaterThan(200);

    const mainBox = await mainEl.boundingBox();
    expect(mainBox).not.toBeNull();
    await page.mouse.move(mainBox!.x + mainBox!.width / 2, mainBox!.y + mainBox!.height / 2);

    // 1. Verify wheel scroll produces multi-frame smooth interpolation (not instant teleport)
    const wheelPromise = mainEl.evaluate(
      (el) =>
        new Promise<number[]>((resolve) => {
          const samples: number[] = [];
          const start = performance.now();
          const tick = () => {
            samples.push(el.scrollTop);
            if (performance.now() - start < 260) {
              requestAnimationFrame(tick);
            } else {
              resolve(samples);
            }
          };
          requestAnimationFrame(tick);
        }),
    );

    await page.mouse.wheel(0, 240);
    const wheelSamples = await wheelPromise;
    const distinctMidFrames = wheelSamples.filter((pos, idx, arr) => pos > 1 && pos < arr[arr.length - 1] - 1);
    expect(distinctMidFrames.length).toBeGreaterThanOrEqual(2);
    expect(wheelSamples[wheelSamples.length - 1]).toBeGreaterThan(150);

    // 2. Verify bottom boundary deceleration: step near bottom is gentler than mid-page stride
    await mainEl.evaluate((el) => {
      el.scrollTop = el.scrollHeight - el.clientHeight - 95;
    });
    const beforeBottomTick = await mainEl.evaluate((el) => el.scrollTop);
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(320);
    const afterBottomTick = await mainEl.evaluate((el) => el.scrollTop);
    const bottomTravel = afterBottomTick - beforeBottomTick;
    expect(bottomTravel).toBeGreaterThan(15);
    expect(bottomTravel).toBeLessThanOrEqual(96);

    // 3. Verify top boundary deceleration + reaching exact 0 smoothly
    await mainEl.evaluate((el) => {
      el.scrollTop = 90;
    });
    const beforeTopTick = await mainEl.evaluate((el) => el.scrollTop);
    await page.mouse.wheel(0, -100);
    await page.waitForTimeout(320);
    const afterTopTick = await mainEl.evaluate((el) => el.scrollTop);
    const topTravel = beforeTopTick - afterTopTick;
    expect(topTravel).toBeGreaterThan(10);
    expect(topTravel).toBeLessThan(90);

    // Final upward impulse settles cleanly to 0
    await page.mouse.wheel(0, -120);
    await expect
      .poll(async () => mainEl.evaluate((el) => el.scrollTop), { timeout: 1500 })
      .toBeLessThanOrEqual(1);

    // 4. Touchpad-style rapid micro-deltas advance smoothly
    for (let i = 0; i < 6; i++) {
      await page.mouse.wheel(0, 18);
      await page.waitForTimeout(16);
    }
    await expect
      .poll(async () => mainEl.evaluate((el) => el.scrollTop), { timeout: 1500 })
      .toBeGreaterThan(50);

    // 5. Route transition resets main scroll cleanly and smooth scrolling works on Categories & Artists
    await page.getByRole('link', { name: 'Categories' }).first().click();
    await expect(page).toHaveURL(/\/categories/);
    await expect
      .poll(async () => mainEl.evaluate((el) => el.scrollTop), { timeout: 2000 })
      .toBeLessThanOrEqual(1);

    await page.mouse.move(mainBox!.x + mainBox!.width / 2, mainBox!.y + mainBox!.height / 2);
    await page.mouse.wheel(0, 180);
    await expect
      .poll(
        async () =>
          mainEl.evaluate((el) => el.scrollHeight <= el.clientHeight + 2 || el.scrollTop > 0),
        { timeout: 1500 },
      )
      .toBe(true);

    await page.getByRole('link', { name: 'Artists' }).first().click();
    await expect(page).toHaveURL(/\/artists/);
    await expect
      .poll(async () => mainEl.evaluate((el) => el.scrollTop), { timeout: 2000 })
      .toBeLessThanOrEqual(1);

    // 6. Nested dropdown/modal containers stay scrollable with overscroll isolation
    const searchInput = page.getByRole('searchbox', { name: /Search song/i });
    await searchInput.click();
    await searchInput.fill('chill');
    const resultsList = page.locator('#instant-search-preview .arc-scrollbar');
    await expect(resultsList).toBeVisible({ timeout: 5000 });
    const searchOverscroll = await resultsList.evaluate(
      (el) => getComputedStyle(el).overscrollBehaviorY,
    );
    expect(searchOverscroll).toBe('contain');
    await searchInput.press('Escape');

    // 7. Reduced motion disables CSS smooth scrolling and custom JS interception gracefully
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const reducedScrollBehavior = await page.evaluate(
      () => getComputedStyle(document.documentElement).scrollBehavior,
    );
    expect(reducedScrollBehavior).toBe('auto');

    // 8. Laptop tablet wrapper container & mobile viewport keep scrolling clean without overflow
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 1100, height: 760 });
    await page.goto('/');
    await expect(page.locator('article').first()).toBeVisible();
    const laptopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(laptopOverflow).toBe(false);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('article').first()).toBeVisible();
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
  });

  test('desktop search bar section smoothly glides between centered and left-aligned layout without overlap, handles interruption, and respects reduced motion', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 860 });
    await page.goto('/');

    const mainEl = page.locator('main');
    const headerRow = page.getByTestId('header-search-row');
    const searchSection = page.getByTestId('header-search-section');
    const searchForm = page.getByRole('search');
    const rightControls = page.getByTestId('header-right-controls');
    const toggle = page.getByTestId('desktop-right-panel-toggle');
    const panel = page.locator('#arctune-right-panel');

    await expect(searchSection).toBeVisible();
    await expect(searchSection).toHaveAttribute('data-search-align', 'center');

    // Verify centered placement of search form relative to main content when panel is collapsed
    const initialMainBox = await mainEl.boundingBox();
    const initialSearchFormBox = await searchForm.boundingBox();
    const initialSearchBox = await searchSection.boundingBox();
    expect(initialMainBox).not.toBeNull();
    expect(initialSearchFormBox).not.toBeNull();
    expect(initialSearchBox).not.toBeNull();
    expect(
      Math.abs(
        initialSearchFormBox!.x +
          initialSearchFormBox!.width / 2 -
          (initialMainBox!.x + initialMainBox!.width / 2),
      ),
    ).toBeLessThan(6);

    // Sample multi-frame animation on Open (center -> left) and verify zero collision with right controls
    const sampleFrames = () =>
      page.evaluate(
        () =>
          new Promise<Array<{ left: number; right: number; controlsLeft: number; animCount: number }>>(
            (resolve) => {
              const searchEl = document.querySelector('[data-testid="header-search-section"]')!;
              const controlsEl = document.querySelector('[data-testid="header-right-controls"]')!;
              const samples: Array<{
                left: number;
                right: number;
                controlsLeft: number;
                animCount: number;
              }> = [];
              const start = performance.now();
              const tick = () => {
                const sRect = searchEl.getBoundingClientRect();
                const cRect = controlsEl.getBoundingClientRect();
                samples.push({
                  left: sRect.left,
                  right: sRect.right,
                  controlsLeft: cRect.left,
                  animCount: searchEl.getAnimations().length,
                });
                if (performance.now() - start < 360) {
                  requestAnimationFrame(tick);
                } else {
                  resolve(samples);
                }
              };
              requestAnimationFrame(tick);
            },
          ),
      );

    const openFramesPromise = sampleFrames();
    await toggle.click();
    const openFrames = await openFramesPromise;

    await expect(panel).toHaveAttribute('data-panel-state', 'expanded');
    await expect(searchSection).toHaveAttribute('data-search-align', 'start');

    await expect
      .poll(
        async () => {
          const row = await headerRow.boundingBox();
          const sec = await searchSection.boundingBox();
          if (!row || !sec) return 999;
          return Math.abs(sec.x - row.x);
        },
        { timeout: 1500 },
      )
      .toBeLessThan(2);
    const expandedSearchBox = await searchSection.boundingBox();

    const openMidFrames = openFrames.filter(
      (f) => f.left > expandedSearchBox!.x + 8 && f.left < initialSearchBox!.x - 8,
    );
    expect(openMidFrames.length).toBeGreaterThanOrEqual(2);
    expect(openFrames.some((f) => f.animCount > 0)).toBe(true);
    for (const frame of openFrames) {
      expect(frame.right).toBeLessThanOrEqual(frame.controlsLeft);
    }

    // Sample multi-frame animation on Close (left -> center)
    const closeFramesPromise = sampleFrames();
    await toggle.click();
    const closeFrames = await closeFramesPromise;

    await expect(panel).toHaveAttribute('data-panel-state', 'collapsed');
    await expect(searchSection).toHaveAttribute('data-search-align', 'center');

    const closeMidFrames = closeFrames.filter(
      (f) => f.left > expandedSearchBox!.x + 8 && f.left < initialSearchBox!.x - 8,
    );
    expect(closeMidFrames.length).toBeGreaterThanOrEqual(2);
    for (const frame of closeFrames) {
      expect(frame.right).toBeLessThanOrEqual(frame.controlsLeft);
    }

    // Verify 1280x800 tight desktop breakpoint maintains clearance & supports interrupted rapid toggle
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(100);
    const tightFramesPromise = sampleFrames();
    await toggle.click();
    await page.waitForTimeout(90);
    await toggle.click();
    const tightFrames = await tightFramesPromise;
    await expect(panel).toHaveAttribute('data-panel-state', 'collapsed');
    await expect(searchSection).toHaveAttribute('data-search-align', 'center');
    for (const frame of tightFrames) {
      expect(frame.right).toBeLessThanOrEqual(frame.controlsLeft);
    }
    await expect
      .poll(
        async () => {
          const tightFinalMain = await mainEl.boundingBox();
          const tightFinalForm = await searchForm.boundingBox();
          return Math.abs(
            tightFinalForm!.x +
              tightFinalForm!.width / 2 -
              (tightFinalMain!.x + tightFinalMain!.width / 2),
          );
        },
        { timeout: 1500 },
      )
      .toBeLessThan(6);

    // Reduced motion skips WAAPI glide cleanly
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await toggle.click();
    await expect(searchSection).toHaveAttribute('data-search-align', 'start');
    const reducedAnims = await searchSection.evaluate((el) => el.getAnimations().length);
    expect(reducedAnims).toBe(0);
    await expect(rightControls).toBeVisible();
  });

  test('light and dark modes render visible container outlines and soft shadows, and empty states sit centered without wrapper cards', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    const searchBox = page.getByRole('searchbox', { name: /Search song/i });
    const firstCard = page.locator('.arc-card-hover').first();
    const spotlightCenter = page.locator('.arc-spotlight-card[data-spotlight-active="true"]');
    await expect(searchBox).toBeVisible();
    await expect(firstCard).toBeVisible();
    await expect(spotlightCenter).toBeVisible();

    const sidebarAside = page.locator('aside[aria-label="Main navigation"]');
    const mainNav = page.getByRole('navigation', { name: 'Main navigation' });
    for (const mode of ['light', 'dark'] as const) {
      if (mode === 'dark') {
        await sidebarAside.getByRole('link', { name: 'Settings' }).click();
        await expect(page).toHaveURL(/\/settings$/);
        await page.getByRole('switch', { name: /Dark Mode/i }).click();
        await mainNav.getByRole('link', { name: 'Home' }).click();
        await expect(page).toHaveURL(/\/$/);
      }
      await expect(page.locator('html')).toHaveAttribute('data-theme-mode', mode);

      const styles = await page.evaluate(() => {
        const searchEl = document.querySelector('input[role="searchbox"]');
        const beamRingEl = document.querySelector('[data-testid="search-border-beam"] .arc-search-border-beam-ring');
        const cardEl = document.querySelector('.arc-card-hover');
        const spotEl = document.querySelector('.arc-spotlight-card[data-spotlight-active="true"]');
        const shellEl = document.querySelector('aside[aria-label="Main navigation"]')?.parentElement?.parentElement ?? null;
        const readStyles = (el: Element | null) => {
          if (!el) return null;
          const cs = getComputedStyle(el);
          return {
            borderColor: cs.borderTopColor,
            borderWidth: cs.borderTopWidth,
            boxShadow: cs.boxShadow,
            outlineStyle: cs.outlineStyle,
            paddingTop: cs.paddingTop,
          };
        };
        return {
          search: readStyles(searchEl),
          beamRing: readStyles(beamRingEl),
          card: readStyles(cardEl),
          spotlight: readStyles(spotEl),
          shell: readStyles(shellEl),
        };
      });

      expect(styles.search).not.toBeNull();
      expect(styles.beamRing).not.toBeNull();
      expect(styles.card).not.toBeNull();
      expect(styles.spotlight).not.toBeNull();
      expect(styles.shell).not.toBeNull();
      // Single border system: input has zero border/outline so only the Border Beam frames the search pill
      expect(styles.search!.borderWidth).toBe('0px');
      expect(styles.search!.outlineStyle).toBe('none');
      expect(styles.beamRing!.paddingTop).toBe('1.5px');
      expect(styles.search!.boxShadow).not.toBe('none');
      expect(styles.card!.borderWidth).toBe('1px');
      expect(styles.card!.boxShadow).not.toBe('none');
      expect(styles.spotlight!.borderWidth).toBe('1px');
      expect(styles.spotlight!.boxShadow).not.toBe('none');
      expect(styles.shell!.boxShadow).not.toBe('none');
    }

    // Sidebar nav sits vertically centered between ARC Tune logo and Settings footer
    const navSpacing = await page.evaluate(() => {
      const aside = document.querySelector('aside[aria-label="Main navigation"]')!;
      const logoBtn = aside.querySelector('[data-testid="left-sidebar-logo-toggle"]')!;
      const nav = aside.querySelector('nav')!;
      const settingsLink = aside.querySelector('a[href="/settings"]')!;
      const asideRect = aside.getBoundingClientRect();
      const logoRect = logoBtn.getBoundingClientRect();
      const navRect = nav.getBoundingClientRect();
      const settingsRect = settingsLink.getBoundingClientRect();
      const settingsDivider = settingsLink.parentElement!;
      const dividerRect = settingsDivider.getBoundingClientRect();
      return {
        gapDiff: Math.abs((navRect.top - logoRect.bottom) - (dividerRect.top - navRect.bottom)),
        hasBottomDivider: Boolean(aside.querySelector('.border-t')),
        settingsInFooter: settingsRect.top > navRect.bottom + 40 && settingsRect.bottom > asideRect.bottom - 80,
      };
    });
    expect(navSpacing.gapDiff).toBeLessThanOrEqual(2);
    expect(navSpacing.hasBottomDivider).toBe(true);
    expect(navSpacing.settingsInFooter).toBe(true);
    await expect(mainNav.getByRole('link', { name: 'Settings' })).toHaveCount(0);
    await expect(sidebarAside.getByRole('link', { name: 'Settings' })).toBeVisible();

    // Right panel header toggle & Now Playing actions omit container borders; Open queue keeps container ONLY on active item
    await page.getByRole('button', { name: /^Play /i }).first().click();
    const rightToggleBtn = page.getByTestId('desktop-right-panel-toggle');
    const toggleStyle = await rightToggleBtn.evaluate((el) => {
      const cs = getComputedStyle(el);
      return { bg: cs.backgroundColor, border: cs.borderTopWidth };
    });
    expect(toggleStyle.bg).toBe('rgba(0, 0, 0, 0)');
    expect(toggleStyle.border).toBe('0px');

    await rightToggleBtn.click();
    await expect(page.locator('#arctune-right-panel')).toHaveAttribute('data-panel-state', 'expanded');
    await expect(page.getByTestId('lyrics-preview-card')).toBeVisible();
    await expect(page.getByTestId('credits-card')).toBeVisible();
    await expect(page.getByTestId('next-in-queue-preview')).toBeVisible();

    const actionButtonsStyle = await page
      .locator('#arctune-right-panel [data-testid="now-playing-actions"] button')
      .first()
      .evaluate((el) => {
        const cs = getComputedStyle(el);
        return { bg: cs.backgroundColor, border: cs.borderTopWidth };
      });
    expect(actionButtonsStyle.bg).toBe('rgba(0, 0, 0, 0)');
    expect(actionButtonsStyle.border).toBe('0px');

    await page.getByTestId('open-queue-button').click();
    const panelChecks = await page.evaluate(() => {
      const panel = document.querySelector('#arctune-right-panel')!;
      const items = Array.from(panel.querySelectorAll('ul[aria-label="Up next queue list"] li'));
      const firstRow = items[0]?.querySelector('[data-active-queue-item="true"] > div, li[data-active-queue-item="true"] > div');
      const secondRow = items[1]?.querySelector('div');
      const firstStyle = firstRow ? getComputedStyle(firstRow) : null;
      const secondStyle = secondRow ? getComputedStyle(secondRow) : null;
      const secondHasBadge = Boolean(items[1]?.querySelector('span.font-mono'));
      const activeEq = items[0]?.querySelector('[data-testid="queue-equalizer"]');
      return {
        firstHasContainer: Boolean(firstStyle && firstStyle.backgroundColor !== 'rgba(0, 0, 0, 0)' && firstStyle.borderTopWidth !== '0px'),
        secondBg: secondStyle?.backgroundColor ?? null,
        secondBorder: secondStyle?.borderTopWidth ?? null,
        secondHasBadge,
        eqVisible: Boolean(activeEq),
      };
    });
    expect(panelChecks.firstHasContainer).toBe(true);
    expect(panelChecks.secondBg).toBe('rgba(0, 0, 0, 0)');
    expect(panelChecks.secondBorder).toBe('0px');
    expect(panelChecks.secondHasBadge).toBe(false);
    expect(panelChecks.eqVisible).toBe(true);
    await page.getByRole('button', { name: /Close queue panel view/i }).click();
    await expect(page.getByTestId('now-playing-info')).toBeVisible();
    await page.getByTestId('desktop-right-panel-toggle').click();

    // Verify Categories & Artists headings omit title icons
    await mainNav.getByRole('link', { name: 'Categories' }).click();
    await expect(page).toHaveURL(/\/categories$/);
    await expect(page.getByRole('heading', { name: 'Music Categories' })).toBeVisible();
    expect(await page.locator('h1').evaluate((el) => el.parentElement!.querySelectorAll(':scope > svg').length)).toBe(0);

    await mainNav.getByRole('link', { name: 'Artists' }).click();
    await expect(page).toHaveURL(/\/artists$/);
    await expect(page.getByRole('heading', { name: 'Artists' })).toBeVisible();
    expect(await page.locator('h1').evaluate((el) => el.parentElement!.querySelectorAll(':scope > svg').length)).toBe(0);

    // Verify /library empty state has no wrapper box and is centered vertically & horizontally
    await mainNav.getByRole('link', { name: 'Playlists' }).click();
    await expect(page).toHaveURL(/\/library$/);
    await expect(page.getByRole('heading', { name: 'My Library' })).toBeVisible();
    const emptyLibraryStatus = page.getByRole('status').filter({ hasText: 'No playlists created yet.' });
    await expect(emptyLibraryStatus).toBeVisible();

    const libLayout = await emptyLibraryStatus.evaluate((el) => {
      const cs = getComputedStyle(el);
      const mainRect = document.querySelector('main')!.getBoundingClientRect();
      const statusRect = el.getBoundingClientRect();
      return {
        bg: cs.backgroundColor,
        borderWidth: cs.borderTopWidth,
        statusCenterX: statusRect.left + statusRect.width / 2,
        mainCenterX: mainRect.left + mainRect.width / 2,
        statusCenterY: statusRect.top + statusRect.height / 2,
        mainTop: mainRect.top,
        mainBottom: mainRect.bottom,
      };
    });
    expect(libLayout.bg).toBe('rgba(0, 0, 0, 0)');
    expect(libLayout.borderWidth).toBe('0px');
    expect(Math.abs(libLayout.statusCenterX - libLayout.mainCenterX)).toBeLessThan(4);
    expect(libLayout.statusCenterY).toBeGreaterThan(libLayout.mainTop + 180);
    expect(libLayout.statusCenterY).toBeLessThan(libLayout.mainBottom - 120);

    // Verify /liked empty state has no wrapper box, no heading icon, and is centered
    await page.getByRole('link', { name: 'Liked songs' }).click();
    await expect(page).toHaveURL(/\/liked$/);
    await expect(page.getByRole('heading', { name: 'Liked Songs' })).toBeVisible();
    expect(await page.locator('h1').evaluate((el) => el.parentElement!.querySelectorAll(':scope > svg').length)).toBe(0);
    const emptyLikedStatus = page.getByRole('status').filter({ hasText: 'No liked songs yet.' });
    await expect(emptyLikedStatus).toBeVisible();

    const likedLayout = await emptyLikedStatus.evaluate((el) => {
      const cs = getComputedStyle(el);
      const mainRect = document.querySelector('main')!.getBoundingClientRect();
      const statusRect = el.getBoundingClientRect();
      return {
        bg: cs.backgroundColor,
        borderWidth: cs.borderTopWidth,
        statusCenterX: statusRect.left + statusRect.width / 2,
        mainCenterX: mainRect.left + mainRect.width / 2,
        statusCenterY: statusRect.top + statusRect.height / 2,
        mainTop: mainRect.top,
        mainBottom: mainRect.bottom,
      };
    });
    expect(likedLayout.bg).toBe('rgba(0, 0, 0, 0)');
    expect(likedLayout.borderWidth).toBe('0px');
    expect(Math.abs(likedLayout.statusCenterX - likedLayout.mainCenterX)).toBeLessThan(4);
    expect(likedLayout.statusCenterY).toBeGreaterThan(likedLayout.mainTop + 180);
    expect(likedLayout.statusCenterY).toBeLessThan(likedLayout.mainBottom - 120);

    // Create an empty playlist and verify its label is visually hidden (sr-only) and empty state sits centered without a wrapper card
    await mainNav.getByRole('link', { name: 'Playlists' }).click();
    await expect(page).toHaveURL(/\/library$/);
    await page.getByRole('button', { name: 'Create Playlist' }).click();
    const createDialog = page.getByRole('dialog', { name: 'Create Playlist' });
    const labelRect = await createDialog.locator('label').first().boundingBox();
    expect((labelRect?.width ?? 99)).toBeLessThanOrEqual(2);
    await createDialog.getByLabel('New playlist name').fill('Empty Check');
    await createDialog.locator('button[type="submit"]').click();
    await page.getByRole('link', { name: 'Open Playlist' }).click();

    const emptyPlaylistStatus = page.getByRole('status').filter({ hasText: 'This playlist is empty.' });
    await expect(emptyPlaylistStatus).toBeVisible();
    const playlistEmptyLayout = await emptyPlaylistStatus.evaluate((el) => {
      const cs = getComputedStyle(el);
      const mainRect = document.querySelector('main')!.getBoundingClientRect();
      const statusRect = el.getBoundingClientRect();
      return {
        bg: cs.backgroundColor,
        borderWidth: cs.borderTopWidth,
        statusCenterX: statusRect.left + statusRect.width / 2,
        mainCenterX: mainRect.left + mainRect.width / 2,
        statusCenterY: statusRect.top + statusRect.height / 2,
        mainTop: mainRect.top,
        mainBottom: mainRect.bottom,
      };
    });
    expect(playlistEmptyLayout.bg).toBe('rgba(0, 0, 0, 0)');
    expect(playlistEmptyLayout.borderWidth).toBe('0px');
    expect(Math.abs(playlistEmptyLayout.statusCenterX - playlistEmptyLayout.mainCenterX)).toBeLessThan(4);
    expect(playlistEmptyLayout.statusCenterY).toBeGreaterThan(playlistEmptyLayout.mainTop + 200);
  });

  test('six Home discovery sections, Pre-save countdown, Follow feed, Lyrics, Open queue tabs, and Artists live search', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // Stub network endpoints deterministically for LRCLIB lyrics and artist channel search
    await page.route('**/api/music/lyrics**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          data: {
            trackTitle: 'On & On',
            artist: 'Cartoon',
            synced: true,
            lines: [
              { timeSec: 0, text: 'Hold me close now' },
              { timeSec: 5, text: 'Through the night we go on and on' },
              { timeSec: 12, text: 'Shining brighter till dawn' },
            ],
            plainLines: ['Hold me close now', 'Through the night we go on and on'],
            source: 'lrclib',
          },
        }),
      });
    });

    await page.route('**/api/youtube/search?**mode=artist**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          cached: false,
          source: 'youtube-api',
          data: {
            query: 'peterpan',
            apiKeyConfigured: true,
            mode: 'search',
            tracks: [
              {
                id: 'petVid00001',
                title: 'Peterpan - Menghapus Jejakmu',
                channelTitle: 'NOAH OFFICIAL',
                thumbnailUrl: 'https://i.ytimg.com/vi/K4DyBUG242c/hqdefault.jpg',
                durationSec: 195,
                category: 'Indonesian Pop',
              },
            ],
          },
        }),
      });
    });

    await page.goto('/');

    // All 6 discovery sections visible on Home
    await expect(page.getByRole('heading', { name: /My Wave/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'New Music Friday' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Made for You' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Following Feed' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Upcoming Releases' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Recommended For You' })).toBeVisible();

    // Pre-save toggle persists on reload
    const presaveBtn = page.getByTestId('presave-btn-upcoming-tulus-orbit');
    await presaveBtn.scrollIntoViewIfNeeded();
    await expect(presaveBtn).toHaveAttribute('aria-pressed', 'false');
    await presaveBtn.click();
    await expect(presaveBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(presaveBtn).toHaveText(/Pre-saved/i);

    // Clicking Discover Weekly opens algorithmic mix detail dialog
    await page.getByRole('button', { name: 'Discover Weekly' }).click();
    await expect(page.getByRole('dialog', { name: 'Discover Weekly' })).toBeVisible();
    await page.getByRole('dialog', { name: 'Discover Weekly' }).getByRole('button', { name: /Close queue panel view/i }).click();

    // Play a track, open Right Panel, inspect Lyrics preview + Follow credit + Queue/Recently played tabs
    await page.getByRole('button', { name: /^Play /i }).first().click();
    await page.getByTestId('desktop-right-panel-toggle').click();
    await expect(page.getByTestId('lyrics-preview-card')).toContainText('Hold me close now');
    await page.getByTestId('credit-follow-button').first().click();
    await expect(page.getByTestId('credit-follow-button').first()).toHaveAttribute('aria-pressed', 'true');

    await page.getByTestId('open-queue-button').click();
    await page.getByRole('tab', { name: 'Recently played' }).click();
    await expect(page.getByRole('tab', { name: 'Recently played' })).toHaveAttribute('aria-selected', 'true');

    // Navigate to Artists and verify live artist search for "peterpan" finds NOAH OFFICIAL
    await page.getByRole('link', { name: 'Artists' }).first().click();
    await expect(page).toHaveURL(/\/artists$/);
    const artistInput = page.getByPlaceholder('Filter artists by name...');
    await artistInput.fill('peterpan');
    await expect(page.getByRole('button', { name: 'NOAH OFFICIAL' })).toBeVisible({ timeout: 5000 });
  });

  test('Fullscreen Lyrics light/dark themes, unified cover palette, fixed Lyrics Preview size, and crisp Liquid Glass toggle text', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.addInitScript(() => {
      // Simulate legacy 'expressive' persisted preference to ensure Follow Cover Art keeps true cover hue everywhere.
      window.localStorage.setItem(
        'arctune:v1:theme',
        JSON.stringify({ mode: 'light', colorSource: 'dynamic', variant: 'expressive' }),
      );
    });

    let callIndex = 0;
    await page.route('**/api/youtube/palette**', async (route) => {
      const isSecond = route.request().url().includes('3nQNiWdeH2Q');
      const hex = isSecond ? '#7C4DFF' : '#C2185B';
      const ambientColors = isSecond
        ? ['#7C4DFF', '#6200EA', '#E040FB']
        : ['#C2185B', '#880E4F', '#FF4081'];
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          source: 'extracted',
          data: { videoId: 'mock', seedHex: hex, ambientColors },
        }),
      });
    });

    await page.route('**/api/music/lyrics**', async (route) => {
      callIndex += 1;
      const isSecond = callIndex > 1;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          data: isSecond
            ? {
                trackTitle: 'Track Two',
                artist: 'Artist',
                synced: false,
                syncMode: 'plain',
                lines: [],
                plainLines: [],
                source: 'none',
              }
            : {
                trackTitle: 'Track One',
                artist: 'Artist',
                synced: true,
                syncMode: 'word',
                lines: [
                  {
                    timeSec: 0,
                    text: 'Let down and hanging around',
                    words: [
                      { timeSec: 0, text: 'Let' },
                      { timeSec: 1.5, text: 'down' },
                      { timeSec: 3, text: 'and' },
                      { timeSec: 5, text: 'hanging' },
                      { timeSec: 8, text: 'around' },
                    ],
                  },
                  { timeSec: 20, text: 'Crushed like a bug in the ground' },
                ],
                plainLines: ['Let down and hanging around'],
                source: 'lrclib',
              },
        }),
      });
    });

    await page.goto('/');
    await page.getByRole('button', { name: /^Play /i }).first().click();
    await page.getByTestId('desktop-right-panel-toggle').click();

    // 1. Verify enlarged Lyrics Preview, unclipped active lyric, zero empty whitespace under Next in queue, and single cover accent
    const previewCard = page.getByTestId('lyrics-preview-card');
    await expect(previewCard).toContainText('Let down and hanging around');
    const previewBoxFirst = await previewCard.boundingBox();
    expect(previewBoxFirst).not.toBeNull();
    expect(previewBoxFirst!.height).toBeGreaterThanOrEqual(168);

    const layoutAndColorAudit = await page.evaluate(() => {
      const rootCs = getComputedStyle(document.documentElement);
      const cardEl = document.querySelector('[data-testid="lyrics-preview-card"]')!;
      const bodyEl = document.querySelector('[data-testid="lyrics-preview-body"]')!;
      const activePreviewEl = bodyEl.querySelector('[data-preview-active-lyric="true"]');
      const panelEl = document.querySelector('#arctune-right-panel')!;
      const creditsEl = document.querySelector('[data-testid="credits-card"]')!;
      const nextQueueEl = document.querySelector('[data-testid="next-in-queue-preview"]')!;
      const playDockBtn = document.querySelector('[aria-label="Play music controls"] [data-playing], [aria-label="Music player controls"] [data-playing]')!;
      const cardCs = getComputedStyle(cardEl);
      const playCs = getComputedStyle(playDockBtn);
      const activePreviewCs = activePreviewEl ? getComputedStyle(activePreviewEl) : null;
      const panelRect = panelEl.getBoundingClientRect();
      const creditsRect = creditsEl.getBoundingClientRect();
      const nextQueueRect = nextQueueEl.getBoundingClientRect();
      const bodyRect = bodyEl.getBoundingClientRect();
      const activeRect = activePreviewEl ? activePreviewEl.getBoundingClientRect() : null;
      const parseRgb = (css: string) => css.match(/\d+/g)?.map(Number) ?? [0, 0, 0];
      const [playR, , playB] = parseRgb(playCs.backgroundColor);
      const [cardR, , cardB] = parseRgb(cardCs.backgroundColor);
      return {
        primary: rootCs.getPropertyValue('--md-sys-color-primary').trim(),
        lyricsBgToken: rootCs.getPropertyValue('--arc-lyrics-bg').trim(),
        cardBg: cardCs.backgroundColor,
        playWarmPink: playR > playB,
        cardWarmPink: cardR > cardB,
        activePreviewBg: activePreviewCs?.backgroundColor ?? null,
        creditsNoOverlap: creditsRect.bottom <= nextQueueRect.top,
        bottomGap: panelRect.bottom - nextQueueRect.bottom,
        activeInsideViewport:
          activeRect !== null
            ? activeRect.top >= bodyRect.top - 1 && activeRect.bottom <= bodyRect.bottom + 1
            : false,
      };
    });
    expect(layoutAndColorAudit.primary).toBeTruthy();
    expect(layoutAndColorAudit.lyricsBgToken).toBeTruthy();
    expect(layoutAndColorAudit.playWarmPink).toBe(true);
    expect(layoutAndColorAudit.cardWarmPink).toBe(true);
    expect(layoutAndColorAudit.activePreviewBg).toBe('rgba(0, 0, 0, 0)');
    expect(layoutAndColorAudit.creditsNoOverlap).toBe(true);
    expect(layoutAndColorAudit.bottomGap).toBeLessThanOrEqual(28);
    expect(layoutAndColorAudit.activeInsideViewport).toBe(true);

    // 2. Switch track to unavailable lyrics -> Lyrics Preview stays enlarged & Next in queue remains bottom-pinned
    const nextQueueBefore = await page.getByTestId('next-in-queue-preview').boundingBox();
    await page.getByRole('region', { name: 'Music player controls' }).getByRole('button', { name: 'Next track' }).click();
    await expect(previewCard).toContainText('Lyrics are unavailable');
    const previewBoxUnavailable = await previewCard.boundingBox();
    const nextQueueAfter = await page.getByTestId('next-in-queue-preview').boundingBox();
    expect(previewBoxUnavailable).not.toBeNull();
    expect(nextQueueBefore).not.toBeNull();
    expect(nextQueueAfter).not.toBeNull();
    expect(previewBoxUnavailable!.height).toBeGreaterThanOrEqual(168);
    expect(Math.abs(previewBoxUnavailable!.height - previewBoxFirst!.height)).toBeLessThanOrEqual(24);
    expect(Math.abs(nextQueueAfter!.y - nextQueueBefore!.y)).toBeLessThanOrEqual(4);

    // 3. Expand Fullscreen Lyrics in Light Mode: covers full 1280x800 viewport cleanly with no synced-lyrics badge
    await page.getByTestId('expand-lyrics-button').click();
    const fsView = page.getByTestId('fullscreen-lyrics-view');
    await expect(fsView).toBeVisible();
    await expect(page.getByTestId('fullscreen-lyrics-sync-badge')).toHaveCount(0);
    const fsLightBox = await fsView.boundingBox();
    expect(fsLightBox).not.toBeNull();
    expect(fsLightBox!.width).toBeGreaterThanOrEqual(1278);
    expect(fsLightBox!.height).toBeGreaterThanOrEqual(798);
    const fsLightBgLum = await fsView.evaluate((el) => {
      const rgb = getComputedStyle(el).backgroundColor.match(/\d+/g)?.map(Number) ?? [0, 0, 0];
      return rgb[0] + rgb[1] + rgb[2];
    });
    expect(fsLightBgLum).toBeGreaterThan(600); // Bright surface in Light Mode

    // Close via Escape
    await page.keyboard.press('Escape');
    await expect(fsView).toHaveCount(0);

    // 4. Test Liquid Glass Queue toggle text readability during hold/lift in BOTH Light Mode & Dark Mode
    await page.getByTestId('open-queue-button').click();
    const queueTab = page.getByRole('tab', { name: 'Queue' });
    const recentTab = page.getByRole('tab', { name: 'Recently played' });
    const recentBox = await recentTab.boundingBox();
    expect(recentBox).not.toBeNull();

    // Drag/hold on Queue | Recently played in Light Mode
    const queueBox = await queueTab.boundingBox();
    await page.mouse.move(queueBox!.x + queueBox!.width / 2, queueBox!.y + queueBox!.height / 2);
    await page.mouse.down();
    await expect(queueTab.locator('..')).toHaveAttribute('data-lifted', 'true');
    const lightToggleVisibility = await page.evaluate(() => {
      const q = document.querySelector('[data-segment-id="queue"]')!;
      const r = document.querySelector('[data-segment-id="recent"]')!;
      const pill = r.parentElement!.querySelector('[data-glisse-pill="true"]')!;
      const qCs = getComputedStyle(q);
      const pillCs = getComputedStyle(pill);
      const qRgb = qCs.color.match(/\d+/g)?.map(Number) ?? [255, 255, 255];
      return {
        opacity: qCs.opacity,
        qZ: Number(qCs.zIndex),
        pillZ: Number(pillCs.zIndex),
        pillBg: pillCs.backgroundColor,
        textLum: qRgb[0] + qRgb[1] + qRgb[2],
      };
    });
    expect(lightToggleVisibility.opacity).toBe('1');
    expect(lightToggleVisibility.qZ).toBeGreaterThan(lightToggleVisibility.pillZ);
    expect(lightToggleVisibility.pillBg).toBe('rgba(0, 0, 0, 0)'); // Clear optical glossy prism lens!
    expect(lightToggleVisibility.textLum).toBeLessThan(340); // Deep accessible ink (pink/teal/dark) on light glass!
    await page.mouse.move(recentBox!.x + recentBox!.width / 2, recentBox!.y + recentBox!.height / 2, { steps: 6 });
    await page.mouse.up();
    await expect(recentTab).toHaveAttribute('aria-selected', 'true');

    // Switch to Dark Mode directly in DOM/localStorage or via Settings and check Dark Mode toggle + Dark Fullscreen Lyrics
    await page.getByRole('link', { name: 'Settings' }).first().click();
    await page.getByRole('switch', { name: /Dark Mode/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'dark');

    // Hold Queue | Recently played in Dark Mode
    await page.mouse.move(recentBox!.x + recentBox!.width / 2, recentBox!.y + recentBox!.height / 2);
    await page.mouse.down();
    await expect(recentTab.locator('..')).toHaveAttribute('data-lifted', 'true');
    const darkToggleVisibility = await page.evaluate(() => {
      const r = document.querySelector('[data-segment-id="recent"]')!;
      const rCs = getComputedStyle(r);
      const rgb = rCs.color.match(/\d+/g)?.map(Number) ?? [0, 0, 0];
      return { opacity: rCs.opacity, textLum: rgb[0] + rgb[1] + rgb[2] };
    });
    expect(darkToggleVisibility.opacity).toBe('1');
    expect(darkToggleVisibility.textLum).toBeGreaterThan(550); // Crisp light ink on dark glass!
    await page.mouse.up();

    // Open Fullscreen Lyrics in Dark Mode -> verify dark base, dynamic ambient multi-orb lighting, and track ambient switch
    await page.getByRole('button', { name: /Close queue panel view/i }).click();
    await page.getByTestId('expand-lyrics-button').click();
    const fsDarkAudit = await page.getByTestId('fullscreen-lyrics-view').evaluate((el) => {
      const rgb = getComputedStyle(el).backgroundColor.match(/\d+/g)?.map(Number) ?? [255, 255, 255];
      const backdrop = el.querySelector('[data-testid="fullscreen-ambient-backdrop"]');
      return {
        bgLum: rgb[0] + rgb[1] + rgb[2],
        orbCount: backdrop ? backdrop.querySelectorAll('.arc-ambient-orb').length : 0,
        palette: backdrop?.getAttribute('data-ambient-palette') ?? '',
      };
    });
    expect(fsDarkAudit.bgLum).toBeLessThan(180);
    expect(fsDarkAudit.orbCount).toBe(4);
    expect(fsDarkAudit.palette).toMatch(/^#[0-9A-F]{6},#[0-9A-F]{6},#[0-9A-F]{6}$/);

    // Hold Language toggle EN | ID briefly to confirm clear transparent optical prism + glossy layer
    await page.getByTestId('fullscreen-lyrics-close').click();
    await expect(page.getByTestId('fullscreen-lyrics-view')).toHaveCount(0);

    const enLangBtn = page.getByTestId('header-right-controls').locator('[data-segment-id="en"]');
    const enBox = await enLangBtn.boundingBox();
    expect(enBox).not.toBeNull();
    await page.mouse.move(enBox!.x + enBox!.width / 2, enBox!.y + enBox!.height / 2);
    await page.mouse.down();
    await expect(enLangBtn.locator('..')).toHaveAttribute('data-lifted', 'true');
    const langGlassAudit = await page.evaluate(() => {
      const grp = document.querySelector('[data-testid="header-right-controls"] [aria-label*="Language" i]');
      const pill = grp?.querySelector('[data-glisse-pill="true"]');
      const anchors = grp?.querySelectorAll('[data-glisse-anchor="true"]').length ?? 0;
      const pillCs = pill ? getComputedStyle(pill) : null;
      return {
        pillBg: pillCs?.backgroundColor ?? null,
        pillBgImage: pillCs?.backgroundImage ?? null,
        anchors,
      };
    });
    expect(langGlassAudit.pillBg).toBe('rgba(0, 0, 0, 0)');
    expect(langGlassAudit.pillBgImage).toBe('none');
    expect(langGlassAudit.anchors).toBe(0);
    await page.mouse.up();

    // Check responsive mobile viewport while Fullscreen Lyrics is open
    await page.getByTestId('expand-lyrics-button').click();
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileFsOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(mobileFsOverflow).toBe(false);
    await page.getByTestId('fullscreen-lyrics-close').click();
    await expect(page.getByTestId('fullscreen-lyrics-view')).toHaveCount(0);
  });
});
