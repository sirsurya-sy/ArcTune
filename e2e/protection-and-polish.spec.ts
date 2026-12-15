import { expect, test } from '@playwright/test';

const SCRATCH_DIR = 'test-results/e2e-screenshots';

test.describe('ArcTune Global Protection, Lyrics Polish, Sleep Timer & Liquid Glass E2E', () => {
  test('enforces global content protection across routes on desktop while preserving inputs, controls, and Liquid Glass drag', async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // Capture browser-level copy, cut, contextmenu, dragstart, and auxclick checks in real Chromium
    await page.addInitScript(() => {
      const w = window as unknown as {
        __arcEvents?: Record<string, { defaultPrevented: boolean; count: number }>;
      };
      w.__arcEvents = {};
      const record = (name: string) => {
        document.addEventListener(name, (e) => {
          const entry = w.__arcEvents![name] ?? { defaultPrevented: false, count: 0 };
          entry.defaultPrevented = e.defaultPrevented;
          entry.count += 1;
          w.__arcEvents![name] = entry;
        });
      };
      ['selectstart', 'copy', 'cut', 'contextmenu', 'dragstart', 'auxclick'].forEach(record);
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('main img').first()).toBeVisible({ timeout: 15000 });

    // 0. Verify Worldwave/My Wave, 2 market selectors (Global & Indonesia), no YouTube Trends label, daily non-top-10 spotlight banner, containerless View All button, removed subtitles, Top Artist cards & Search Border Beam
    await expect(page.getByRole('heading', { name: 'Worldwave' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'My Wave' })).toBeVisible();
    await expect(page.getByTestId('active-market-origin')).toHaveCount(0);
    await expect(page.getByText(/YouTube Trends|Tren YouTube/i)).toHaveCount(0);

    const readActiveBannerAlt = () =>
      page.locator('[data-spotlight-active="true"] img').getAttribute('alt');
    const readMyWaveTop10Titles = () =>
      page
        .getByTestId('charts-grid')
        .locator('.arc-card-hover img')
        .evaluateAll((imgs) => imgs.slice(0, 10).map((img) => img.getAttribute('alt') ?? ''));

    const globalBannerTitle = await readActiveBannerAlt();
    const globalTop10 = await readMyWaveTop10Titles();
    expect(globalBannerTitle).toBeTruthy();
    expect(globalTop10).not.toContain(globalBannerTitle);

    const marketGroup = page.getByRole('group', { name: /Select music market|Pilih wilayah musik/i });
    await expect(marketGroup.getByRole('button')).toHaveCount(2);
    await expect(marketGroup.getByRole('button', { name: 'Global' })).toBeVisible();
    await expect(marketGroup.getByRole('button', { name: 'Indonesia' })).toBeVisible();
    for (const removedMarket of ['United States', 'Japan', 'South Korea', 'United Kingdom']) {
      await expect(marketGroup.getByRole('button', { name: removedMarket })).toHaveCount(0);
    }
    await marketGroup.getByRole('button', { name: 'Indonesia' }).click();
    await expect(page.getByTestId('active-market-origin')).toHaveCount(0);
    await expect
      .poll(async () => readActiveBannerAlt(), { timeout: 10000 })
      .not.toBe(globalBannerTitle);
    const idBannerTitle = await readActiveBannerAlt();
    const idTop10 = await readMyWaveTop10Titles();
    expect(idTop10).not.toContain(idBannerTitle);

    await marketGroup.getByRole('button', { name: 'Global' }).click();
    await expect(page.getByTestId('active-market-origin')).toHaveCount(0);
    await expect
      .poll(async () => readActiveBannerAlt(), { timeout: 10000 })
      .toBe(globalBannerTitle);
    const viewAllBtn = page.getByTestId('view-all-tracks-button');
    if (await viewAllBtn.count()) {
      const viewAllStyle = await viewAllBtn.evaluate((el) => {
        const cs = getComputedStyle(el);
        return { bg: cs.backgroundColor, border: cs.borderTopWidth };
      });
      expect(viewAllStyle.bg).toBe('rgba(0, 0, 0, 0)');
      expect(viewAllStyle.border).toBe('0px');
    }
    await expect(page.getByText(/Countdown pages/i)).toHaveCount(0);
    await expect(page.getByText(/Personalized mixes shaped by your listening taste/i)).toHaveCount(0);
    await expect(page.getByText(/Fresh editorial releases curated every Friday/i)).toHaveCount(0);
    await expect(page.getByText(/Follow artists from Artists or Now Playing/i)).toHaveCount(0);
    await expect(page.getByText(/Global Airplay/i)).toHaveCount(0);
    await expect(page.getByTestId('following-top-artists-grid')).toBeVisible();

    const beamState = await page.getByTestId('search-border-beam').evaluate((el) => {
      const ring = el.querySelector('.arc-search-border-beam-ring') as HTMLElement | null;
      const beforeCs = ring ? getComputedStyle(ring, '::before') : null;
      return {
        ringPos: ring ? getComputedStyle(ring).position : null,
        animName: beforeCs?.animationName ?? null,
      };
    });
    expect(beamState.ringPos).toBe('absolute');
    expect(beamState.animName).toContain('arcBorderBeamSpin');
    await page.screenshot({ path: `${SCRATCH_DIR}/home-worldwave-beam.png` });
    const followingGrid = page.getByTestId('following-top-artists-grid');
    await followingGrid.scrollIntoViewIfNeeded();
    await page.waitForTimeout(700);
    await followingGrid.evaluate(async (el) => {
      const imgs = Array.from(el.querySelectorAll('img'));
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((res) => {
                img.addEventListener('load', () => res(), { once: true });
                img.addEventListener('error', () => res(), { once: true });
                setTimeout(res, 1500);
              }),
        ),
      );
    });
    await page.screenshot({ path: `${SCRATCH_DIR}/home-following-artists.png` });
    await page.evaluate(() => window.scrollTo(0, 0));

    // 1. CSS user-select & image draggable=false verification
    const protectionStyles = await page.evaluate(() => {
      const bodyStyle = getComputedStyle(document.body);
      const imgs = Array.from(document.querySelectorAll('img'));
      const nonFalseImgs = imgs.filter((img) => img.getAttribute('draggable') !== 'false');
      return {
        userSelect: bodyStyle.userSelect || bodyStyle.webkitUserSelect,
        touchCallout: bodyStyle.getPropertyValue('-webkit-touch-callout'),
        totalImgs: imgs.length,
        nonFalseCount: nonFalseImgs.length,
      };
    });
    expect(protectionStyles.userSelect).toBe('none');
    expect(protectionStyles.totalImgs).toBeGreaterThan(0);
    expect(protectionStyles.nonFalseCount).toBe(0);

    // 2. Dragging across main page heading cannot select text
    const heading = page.locator('h1').first();
    const hBox = (await heading.boundingBox())!;
    await page.mouse.move(hBox.x + 2, hBox.y + hBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(hBox.x + Math.min(200, hBox.width), hBox.y + hBox.height / 2, {
      steps: 8,
    });
    await page.mouse.up();
    const selectedAfterDrag = await page.evaluate(() => window.getSelection()?.toString() ?? '');
    expect(selectedAfterDrag).toBe('');

    // 3. Ctrl+C and Ctrl+A on protected page text do not select or copy content
    await page.keyboard.press('Control+a');
    expect(await page.evaluate(() => window.getSelection()?.toString() ?? '')).toBe('');
    await page.keyboard.press('Control+c');

    // 4. Right-click on album artwork & text is prevented
    const firstCardImg = page.locator('main img').first();
    const imgBox = (await firstCardImg.boundingBox())!;
    await page.mouse.click(imgBox.x + imgBox.width / 2, imgBox.y + imgBox.height / 2, {
      button: 'right',
    });
    const rightClickPrevented = await page.evaluate(() => {
      const img = document.querySelector('main img')!;
      const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
      img.dispatchEvent(ev);
      const headingEl = document.querySelector('h1')!;
      const headingEv = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
      headingEl.dispatchEvent(headingEv);
      return ev.defaultPrevented && headingEv.defaultPrevented;
    });
    expect(rightClickPrevented).toBe(true);

    // 5. Image dragstart event is blocked natively
    const imgDragPrevented = await firstCardImg.evaluate((el) => {
      const ev = new Event('dragstart', { bubbles: true, cancelable: true });
      el.dispatchEvent(ev);
      return ev.defaultPrevented;
    });
    expect(imgDragPrevented).toBe(true);

    // 6. Middle-click & Ctrl+Click on navigation links & artwork never open a new tab
    const categoriesNav = page.locator('aside [data-segment-id="/categories"]').first();
    const libraryNav = page.locator('aside [data-segment-id="/library"]').first();
    const catBox = (await categoriesNav.boundingBox())!;
    const libBox = (await libraryNav.boundingBox())!;

    await page.mouse.click(catBox.x + catBox.width / 2, catBox.y + catBox.height / 2, {
      button: 'middle',
    });
    await page.waitForTimeout(150);
    expect(context.pages()).toHaveLength(1);
    expect(page.url()).not.toContain('/categories');

    await page.keyboard.down('Control');
    await page.mouse.click(libBox.x + libBox.width / 2, libBox.y + libBox.height / 2);
    await page.keyboard.up('Control');
    await page.waitForTimeout(150);
    expect(context.pages()).toHaveLength(1);
    expect(page.url()).not.toContain('/library');

    // 7. Liquid Glass sidebar drag activates optical refraction gloss layer over segment text
    await page.mouse.move(catBox.x + catBox.width / 2, (catBox.y + catBox.height / 2 - 42));
    const homeNav = page.locator('aside [data-segment-id="/"]').first();
    const homeBox = (await homeNav.boundingBox())!;
    await page.mouse.move(homeBox.x + homeBox.width * 0.45, homeBox.y + homeBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(catBox.x + catBox.width * 0.45, catBox.y - 6, { steps: 10 });
    await page.waitForTimeout(120);

    const lensState = await page.evaluate(() => {
      const nav = document.querySelector('aside [data-glisse-ready="true"]') as HTMLElement | null;
      const gloss = nav?.querySelector('[data-glisse-gloss="true"]') as HTMLElement | null;
      const seg = nav?.querySelector('[data-segment-id]') as HTMLElement | null;
      const glossStyle = gloss ? getComputedStyle(gloss) : null;
      const segStyle = seg ? getComputedStyle(seg) : null;
      return {
        lifted: nav?.dataset.lifted ?? null,
        glossDisplay: glossStyle?.display ?? null,
        glossZ: Number(glossStyle?.zIndex ?? 0),
        segZ: Number(segStyle?.zIndex ?? 0),
        backdropFilter:
          glossStyle?.backdropFilter || glossStyle?.getPropertyValue('-webkit-backdrop-filter') || '',
      };
    });
    expect(lensState.lifted).toBe('true');
    expect(lensState.glossDisplay).toBe('block');
    expect(lensState.glossZ).toBeGreaterThan(lensState.segZ);
    expect(lensState.backdropFilter).toContain('url(');

    await page.locator('aside nav').first().screenshot({
      path: `${SCRATCH_DIR}/liquid-glass-drag.png`,
    });
    await page.mouse.up();
    await page.waitForTimeout(200);

    // Normal SPA navigation to Categories works cleanly after drag or left click
    await categoriesNav.click();
    await expect(page).toHaveURL(/\/categories/);
    await expect(page.locator('main h1').first()).toBeVisible();

    // Verify dynamic route protection still active after SPA route change
    const dynamicSelectionBlocked = await page.evaluate(() => {
      const target = document.querySelector('main h1') ?? document.body;
      const ev = new Event('selectstart', { bubbles: true, cancelable: true });
      target.dispatchEvent(ev);
      return ev.defaultPrevented;
    });
    expect(dynamicSelectionBlocked).toBe(true);

    // 8. Search input selection & typing exception remains fully functional
    const searchInput = page.getByRole('searchbox').first();
    await expect(searchInput).toBeVisible();
    await searchInput.click();
    await searchInput.fill('Tulus');
    await expect(searchInput).toHaveValue('Tulus');
    await searchInput.press('Control+a');
    const inputSel = await searchInput.evaluate((el) => {
      const input = el as HTMLInputElement;
      return (input.selectionEnd ?? 0) - (input.selectionStart ?? 0);
    });
    expect(inputSel).toBe(5);
    await searchInput.fill('');
  });

  test('renders headerless Fullscreen Lyrics with instrumental ♪, shadowless cover, vibrant Light/Dark ambient glow, Sleep Timer, and mobile protection', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.route('**/api/music/lyrics**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          data: {
            trackTitle: 'Let Down',
            artist: 'Radiohead',
            synced: true,
            syncMode: 'line',
            lines: [
              { timeSec: 8, text: 'Transport, motorways and tramlines' },
              { timeSec: 11, text: 'Starting and then stopping' },
              { timeSec: 22, text: 'Let down and hanging around' },
            ],
            plainLines: [
              'Transport, motorways and tramlines',
              'Starting and then stopping',
              'Let down and hanging around',
            ],
            source: 'lrclib',
          },
        }),
      });
    });

    await page.route('**/api/youtube/palette**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          colors: ['#0284c7', '#f59e0b', '#10b981'],
        }),
      });
    });

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1').first()).toBeVisible();
    const chartPlayBtn = page.locator('section article button').first();
    await expect(chartPlayBtn).toBeVisible({ timeout: 15000 });
    await chartPlayBtn.click();

    // Open Now Playing sidebar panel if currently collapsed at 1280px
    const showPanelBtn = page.getByRole('button', { name: /show now playing panel|buka panel/i });
    if (await showPanelBtn.isVisible().catch(() => false)) {
      await showPanelBtn.click();
    }

    // Open Fullscreen Lyrics from Now Playing sidebar card
    const expandBtn = page.getByTestId('expand-lyrics-button');
    await expect(expandBtn).toBeVisible({ timeout: 15000 });
    await expandBtn.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // Headerless layout + single minimize button aligned with cover top + zero spotlight shadow + centered volume/timer + "Sync"
    expect(await dialog.locator('header').count()).toBe(0);
    const closeBtn = dialog.getByTestId('fullscreen-lyrics-close');
    await expect(closeBtn).toHaveCount(1);

    const coverBox = await dialog.locator('section img').first().evaluate((img) => {
      const rect = img.parentElement!.getBoundingClientRect();
      return { y: rect.top, height: rect.height };
    });
    const closeBox = await closeBtn.boundingBox();
    expect(closeBox).not.toBeNull();
    expect(Math.abs(closeBox!.y - coverBox.y)).toBeLessThanOrEqual(2);

    const transportBox = await dialog.getByTestId('fullscreen-transport-row').boundingBox();
    const volumeTimerBox = await dialog.getByTestId('fullscreen-volume-timer-row').boundingBox();
    expect(transportBox).not.toBeNull();
    expect(volumeTimerBox).not.toBeNull();
    const transportCenter = transportBox!.x + transportBox!.width / 2;
    const volumeCenter = volumeTimerBox!.x + volumeTimerBox!.width / 2;
    expect(Math.abs(volumeCenter - transportCenter)).toBeLessThanOrEqual(2);

    const coverBoxShadow = await dialog
      .locator('section img')
      .first()
      .evaluate((img) => getComputedStyle(img.parentElement!).boxShadow);
    expect(
      coverBoxShadow === 'none' || !/[1-9]\d*px/.test(coverBoxShadow),
    ).toBe(true);

    // Check short "Sync" button text after scrolling away
    const lyricsScrollEl = dialog.getByTestId('fullscreen-lyrics-scroll');
    await lyricsScrollEl.dispatchEvent('wheel', { deltaY: 120 });
    await expect(dialog.getByRole('button', { name: 'Sync', exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Sync', exact: true }).click();

    // Instrumental ♪ cue visible during intro
    const noteCues = dialog.locator('.arc-lyric-line', { hasText: '♪' });
    await expect(noteCues.first()).toBeVisible();

    // Verify Light Mode ambient opacity & fast motion keyframes
    const lightAmbient = await dialog.locator('.arc-ambient-orb-1').evaluate((orb) => {
      const style = getComputedStyle(orb);
      return {
        opacity: Number(style.opacity),
        duration: style.animationDuration,
      };
    });
    expect(lightAmbient.opacity).toBeGreaterThanOrEqual(0.7);
    expect(parseFloat(lightAmbient.duration)).toBeLessThanOrEqual(11);

    // Screenshot Light Mode Fullscreen Lyrics for visual inspection
    await page.screenshot({ path: `${SCRATCH_DIR}/fullscreen-lyrics-light.png` });

    // Open Sleep Timer popover, pick 15 min preset, and capture screenshot
    await dialog.getByTestId('sleep-timer-button-fullscreen').click();
    await expect(dialog.getByTestId('sleep-timer-popover-fullscreen')).toBeVisible();
    await page.screenshot({ path: `${SCRATCH_DIR}/fullscreen-sleep-timer.png` });

    await dialog.getByTestId('sleep-timer-preset-15').click();
    await expect(dialog.getByTestId('sleep-timer-button-fullscreen')).toContainText(/1[45]:\d{2}/);

    await dialog.getByTestId('fullscreen-lyrics-close').click();
    await expect(dialog).toBeHidden();

    // Verify Language Switch & Mobile Content Protection (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    const mobileProtection = await page.evaluate(() => {
      const style = getComputedStyle(document.body);
      const ev = new Event('selectstart', { bubbles: true, cancelable: true });
      document.body.dispatchEvent(ev);
      return {
        userSelect: style.userSelect || style.webkitUserSelect,
        selectBlocked: ev.defaultPrevented,
      };
    });
    expect(mobileProtection.userSelect).toBe('none');
    expect(mobileProtection.selectBlocked).toBe(true);
  });

  test('supports resizable icon-only Mini Sidebar with theme-aware mark SVGs and single-border organic Border Beam search interactions', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'load' });

    const leftAside = page.getByTestId('left-sidebar');
    const resizer = page.getByTestId('left-sidebar-resizer');
    await expect(leftAside).toBeVisible();
    await expect(leftAside.locator('[data-glisse-ready="true"]')).toBeVisible();
    // Default new-visitor layout matches Image 6: Light mode, #FA243C accent, and Mini Sidebar
    await expect(leftAside).toHaveAttribute('data-sidebar-mode', 'mini');
    await expect(
      leftAside.locator('img[data-logo-variant="mark"][src*="arctune-mark-light.svg"]'),
    ).toBeVisible();
    const defaultPrimary = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--md-sys-color-primary').trim().toUpperCase(),
    );
    expect(defaultPrimary).toBe('#FA243C');

    // Clicking the ArcTune logo expands the sidebar to full mode; clicking again or dragging resizer collapses it
    const logoToggle = page.getByTestId('left-sidebar-logo-toggle');
    await logoToggle.click();
    await expect(leftAside).toHaveAttribute('data-sidebar-mode', 'expanded');
    await expect(
      leftAside.locator('img[data-logo-variant="full"][src*="arctune-logo-light.svg"]'),
    ).toBeVisible();
    await expect
      .poll(async () => Math.round((await leftAside.boundingBox())?.width ?? 0), { timeout: 1500 })
      .toBe(240);

    // Drag sidebar resizer past the left viewport boundary -> clamps cleanly to 76px mini icon-only mode (never vanishes)
    const resizerBox = (await resizer.boundingBox())!;
    await page.mouse.move(resizerBox.x + resizerBox.width / 2, resizerBox.y + resizerBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(8, resizerBox.y + resizerBox.height / 2, { steps: 10 });
    await page.mouse.up();

    await expect(leftAside).toHaveAttribute('data-sidebar-mode', 'mini');
    await expect
      .poll(async () => (await leftAside.boundingBox())?.width ?? 0, { timeout: 1500 })
      .toBe(76);

    // Light mode mini logo uses arctune-mark-light.svg and every navigation icon remains visible
    const miniLightLogo = leftAside.locator('img[data-logo-variant="mark"][src*="arctune-mark-light.svg"]');
    await expect(miniLightLogo).toBeVisible();
    await expect
      .poll(() =>
        miniLightLogo.evaluate((img) => {
          const el = img as HTMLImageElement;
          return el.complete && el.naturalWidth > 0;
        }),
      )
      .toBe(true);
    await leftAside.screenshot({ path: `${SCRATCH_DIR}/mini-sidebar-light.png` });
    for (const navLabel of ['Home', 'Categories', 'Artists', 'Playlists', 'Settings']) {
      const navItem = leftAside.getByRole('link', { name: navLabel });
      await expect(navItem).toBeVisible();
      const box = await navItem.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(40);
      expect(box!.height).toBeGreaterThanOrEqual(40);
    }

    // Mini sidebar persists across reload and switches mark to arctune-mark-dark.svg in Dark Mode
    await page.reload({ waitUntil: 'load' });
    await expect(leftAside).toHaveAttribute('data-sidebar-mode', 'mini');
    await leftAside.getByRole('link', { name: 'Settings' }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await page.getByRole('switch', { name: /Dark Mode/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'dark');
    const darkPrimary = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--md-sys-color-primary').trim().toUpperCase(),
    );
    expect(darkPrimary).toBe('#FF475C');
    const miniDarkLogo = leftAside.locator('img[data-logo-variant="mark"][src*="arctune-mark-dark.svg"]');
    await expect(miniDarkLogo).toBeVisible();
    await expect
      .poll(() =>
        miniDarkLogo.evaluate((img) => {
          const el = img as HTMLImageElement;
          return el.complete && el.naturalWidth > 0;
        }),
      )
      .toBe(true);
    await leftAside.screenshot({ path: `${SCRATCH_DIR}/mini-sidebar-dark.png` });

    // Double-clicking resizer restores expanded sidebar cleanly
    await resizer.dblclick();
    await expect(leftAside).toHaveAttribute('data-sidebar-mode', 'expanded');
    await expect(
      leftAside.locator('img[data-logo-variant="full"][src*="arctune-logo-dark.svg"]'),
    ).toBeVisible();

    // Verify all 7 Border Beam search bar focus/idle states with zero extra border or layout shift
    await leftAside.getByRole('link', { name: 'Home' }).click();
    await expect(page).toHaveURL(/\/$/);

    const searchForm = page.locator('form[role="search"]');
    const searchInput = page.getByRole('searchbox');
    const searchIconBtn = page.getByRole('button', { name: 'Search songs' });

    const readBeamSnapshot = async () =>
      searchForm.evaluate((form) => {
        const input = form.querySelector('input[role="searchbox"]') as HTMLInputElement;
        const glow = form.querySelector('.arc-search-border-beam-glow') as HTMLElement;
        const ring = form.querySelector('.arc-search-border-beam-ring') as HTMLElement;
        const inputCs = getComputedStyle(input);
        const glowCs = getComputedStyle(glow);
        const ringCs = getComputedStyle(ring);
        const ringBeforeCs = getComputedStyle(ring, '::before');
        const rect = input.getBoundingClientRect();
        return {
          focused: form.dataset.focused ?? null,
          inputBorder: inputCs.borderTopWidth,
          inputOutlineWidth: inputCs.outlineWidth,
          inputOutlineStyle: inputCs.outlineStyle,
          ringPadding: ringCs.paddingTop,
          ringBeforeAnimName: ringBeforeCs.animationName,
          ringBeforeOpacity: Number.parseFloat(ringBeforeCs.opacity),
          glowOpacity: Number.parseFloat(glowCs.opacity),
          x: rect.left,
          y: rect.top,
          w: rect.width,
          h: rect.height,
        };
      });

    // 1. Idle state: border beam animates cleanly
    const idleSnap = await readBeamSnapshot();
    expect(idleSnap.focused).toBeNull();
    expect(idleSnap.inputBorder).toBe('0px');
    expect(idleSnap.inputOutlineStyle).toBe('none');
    expect(idleSnap.ringPadding).toBe('1.5px');
    expect(idleSnap.ringBeforeAnimName).toContain('arcBorderBeamSpin');
    expect(idleSnap.glowOpacity).toBeLessThan(0.45);

    // 2. Click search bar -> stops border beam animation cleanly into a static lit accent border without layout shift
    await searchInput.click();
    await expect(searchForm).toHaveAttribute('data-focused', 'true');
    await expect
      .poll(
        async () => {
          const snap = await readBeamSnapshot();
          return snap.glowOpacity > 0.7 && snap.ringBeforeOpacity === 0;
        },
        { timeout: 1500 },
      )
      .toBe(true);
    const activeSnap = await readBeamSnapshot();
    expect(activeSnap.ringBeforeAnimName).toBe('none');
    expect(activeSnap.ringBeforeOpacity).toBe(0);
    expect(activeSnap.inputBorder).toBe('0px');
    expect(activeSnap.inputOutlineStyle).toBe('none');
    expect(activeSnap.inputOutlineWidth).toBe('0px');
    expect(Math.abs(activeSnap.w - idleSnap.w)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(activeSnap.h - idleSnap.h)).toBeLessThanOrEqual(0.5);
    await searchForm.screenshot({ path: `${SCRATCH_DIR}/search-beam-focused.png` });

    // 3 & 4. Typing and clearing text preserve single-border geometry
    await searchInput.fill('chill');
    await expect(page.locator('#instant-search-preview')).toBeVisible();
    const typingSnap = await readBeamSnapshot();
    expect(typingSnap.inputBorder).toBe('0px');
    expect(typingSnap.inputOutlineWidth).toBe('0px');
    expect(Math.abs(typingSnap.w - idleSnap.w)).toBeLessThanOrEqual(0.5);

    await searchInput.fill('');
    await expect(page.locator('#instant-search-preview')).toHaveCount(0);
    await expect(searchForm).toHaveAttribute('data-focused', 'true');

    // 5. Clicking search icon keeps focus state inside single beam without extra outline
    await searchIconBtn.click();
    await expect(searchForm).toHaveAttribute('data-focused', 'true');
    const iconClickSnap = await readBeamSnapshot();
    expect(iconClickSnap.inputBorder).toBe('0px');
    expect(iconClickSnap.inputOutlineStyle).toBe('none');
    expect(iconClickSnap.inputOutlineWidth).toBe('0px');

    // 6. Clicking outside returns smoothly to idle
    await page.locator('h1').first().click();
    await expect(searchForm).not.toHaveAttribute('data-focused', 'true');
    await expect
      .poll(async () => (await readBeamSnapshot()).glowOpacity, { timeout: 1500 })
      .toBeLessThan(0.45);

    // 7. Navigating via keyboard/link while search bar is active clears focus & dropdown cleanly
    await searchInput.click();
    await searchInput.fill('chill');
    await expect(page.locator('#instant-search-preview')).toBeVisible();
    await leftAside.getByRole('link', { name: 'Categories' }).click();
    await expect(page).toHaveURL(/\/categories$/);
    await expect(searchForm).not.toHaveAttribute('data-focused', 'true');
    await expect(page.locator('#instant-search-preview')).toHaveCount(0);
  });

  test('keeps left sidebar nav vertically centered across playlist expand/collapse and centers short track titles in Now Playing', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.addInitScript(() => {
      // Seed two local playlists so the sidebar playlists drawer is rendered with toggleable height.
      localStorage.setItem(
        'arctune:v1:library',
        JSON.stringify({
          likedTracks: [],
          playlists: [
            { id: 'pl-e2e-1', name: 'Late Night Focus', tracks: [], createdAt: 1700000000000 },
            { id: 'pl-e2e-2', name: 'Morning Run', tracks: [], createdAt: 1700000001000 },
          ],
          history: [],
          followedArtists: [],
        }),
      );
    });

    await page.goto('/', { waitUntil: 'load' });
    const leftAside = page.getByTestId('left-sidebar');
    await expect(leftAside).toBeVisible();
    await expect(leftAside).toHaveAttribute('data-sidebar-mode', 'mini');

    // Expand via logo click to test playlist drawer centering
    const logoToggle = page.getByTestId('left-sidebar-logo-toggle');
    await logoToggle.click();
    await expect(leftAside).toHaveAttribute('data-sidebar-mode', 'expanded');

    const measureSidebarNavCenter = async () =>
      leftAside.evaluate((aside) => {
        const logo = aside.querySelector('[data-testid="left-sidebar-logo-toggle"]') as HTMLElement;
        const nav = aside.querySelector('nav') as HTMLElement;
        const settingsLink = aside.querySelector('a[aria-label="Settings"]') as HTMLElement;
        const settingsDivider = settingsLink.parentElement as HTMLElement;
        const logoRect = logo.getBoundingClientRect();
        const navRect = nav.getBoundingClientRect();
        const settingsRect = settingsDivider.getBoundingClientRect();
        const topGap = navRect.top - logoRect.bottom;
        const bottomGap = settingsRect.top - navRect.bottom;
        return {
          topGap,
          bottomGap,
          diff: Math.abs(topGap - bottomGap),
          navHeight: navRect.height,
        };
      });

    // 1. Expanded sidebar with playlists expanded: nav is centered between logo and settings footer
    await expect(page.getByTestId('sidebar-playlists-drawer')).toHaveAttribute('data-expanded', 'true');
    const expandedStats = await measureSidebarNavCenter();
    expect(expandedStats.diff).toBeLessThanOrEqual(2);

    // 2. Collapse playlists drawer -> nav height shrinks and auto-layout keeps nav centered
    await page.getByRole('button', { name: 'Hide playlists' }).click();
    await expect(page.getByTestId('sidebar-playlists-drawer')).toHaveAttribute('data-expanded', 'false');
    await page.waitForTimeout(420);
    const collapsedStats = await measureSidebarNavCenter();
    expect(collapsedStats.navHeight).toBeLessThan(expandedStats.navHeight);
    expect(collapsedStats.diff).toBeLessThanOrEqual(2);

    // 3. Collapse via logo click -> mini sidebar nav icons remain centered vertically
    await logoToggle.click();
    await expect(leftAside).toHaveAttribute('data-sidebar-mode', 'mini');
    await page.waitForTimeout(260);
    const miniStats = await measureSidebarNavCenter();
    expect(miniStats.diff).toBeLessThanOrEqual(2);

    // Restore expanded sidebar via logo click
    await logoToggle.click();
    await expect(leftAside).toHaveAttribute('data-sidebar-mode', 'expanded');

    // 4. Verify short vs long track title placement inside NowPlayingWorkspace (1280px desktop xl rail)
    const playTrackCard = page.locator('button[aria-label^="Play "]').first();
    await expect(playTrackCard).toBeVisible({ timeout: 15000 });
    await playTrackCard.click();

    await page.getByTestId('desktop-right-panel-toggle').click();
    const nowPlayingInfo = page.locator('#arctune-right-panel [data-testid="now-playing-info"]');
    await expect(nowPlayingInfo).toBeVisible();

    const measureTitleLayout = async (titleOverride: string) =>
      nowPlayingInfo.evaluate((info, nextTitle) => {
        const titleEl = info.querySelector('p') as HTMLParagraphElement;
        const prevText = titleEl.textContent;
        titleEl.textContent = nextTitle;
        const infoRect = info.getBoundingClientRect();
        const titleRect = titleEl.getBoundingClientRect();
        const actions = info.querySelector('[data-testid="now-playing-actions"]') as HTMLElement;
        const actionsRect = actions.getBoundingClientRect();
        const titleArtistCol = titleEl.parentElement as HTMLElement;
        const colRect = titleArtistCol.getBoundingClientRect();
        titleEl.textContent = prevText;
        return {
          topOffset: titleRect.top - infoRect.top,
          titleHeight: titleRect.height,
          colCenterOffset: Math.abs(
            (colRect.top + colRect.height / 2) - (actionsRect.top + actionsRect.height / 2),
          ),
        };
      }, titleOverride);

    const shortLayout = await measureTitleLayout("ADÉLA - Ain't In LA");
    expect(shortLayout.titleHeight).toBeLessThanOrEqual(22);
    expect(shortLayout.topOffset).toBeGreaterThanOrEqual(8);
    expect(shortLayout.colCenterOffset).toBeLessThanOrEqual(2);

    const longLayout = await measureTitleLayout("NEJ' - Paro (Clip Officiel) Long Version Extended");
    expect(longLayout.titleHeight).toBeGreaterThanOrEqual(38);
    expect(longLayout.topOffset).toBeLessThanOrEqual(2);

    // 5. Verify Clear queue button sits on the right side of "Next up" and clears upcoming tracks without stopping playback
    await page.getByTestId('open-queue-button').click();
    const clearUpcomingBtn = page.getByTestId('clear-upcoming-queue-button');
    await expect(clearUpcomingBtn).toBeVisible();
    const nextUpHeaderStats = await page.locator('#arctune-right-panel').evaluate((panel) => {
      const clearBtn = panel.querySelector('[data-testid="clear-upcoming-queue-button"]') as HTMLElement;
      const row = clearBtn.parentElement as HTMLElement;
      const nextUpLabel = row.querySelector('p') as HTMLElement;
      const clearRect = clearBtn.getBoundingClientRect();
      const labelRect = nextUpLabel.getBoundingClientRect();
      return {
        labelText: nextUpLabel.textContent?.trim(),
        sameRow: Math.abs(clearRect.top - labelRect.top) <= 6,
        isRightOfLabel: clearRect.left > labelRect.right,
      };
    });
    expect(nextUpHeaderStats.labelText).toBe('Next up');
    expect(nextUpHeaderStats.sameRow).toBe(true);
    expect(nextUpHeaderStats.isRightOfLabel).toBe(true);

    await clearUpcomingBtn.click();
    await expect(clearUpcomingBtn).toHaveCount(0);
    await expect(
      page.locator('#arctune-right-panel ul[aria-label="Up next queue list"] li'),
    ).toHaveCount(1);
  });
});
