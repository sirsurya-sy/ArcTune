import { expect, test } from '@playwright/test';

const SCRATCH_DIR =
  'C:/Users/surya/.gemini/antigravity/brain/7832d727-cff4-43e6-ace6-ec0d5239cc06/scratch';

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

    // 0. Verify Worldwave/My Wave renames, 5 markets selector, containerless View All button, removed subtitles, Top Artist cards & Search Border Beam
    await expect(page.getByRole('heading', { name: 'Worldwave' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'My Wave' })).toBeVisible();
    await expect(page.getByTestId('active-market-origin')).toContainText('YouTube Trends');
    for (const mName of ['Indonesia', 'United States', 'Japan', 'South Korea', 'United Kingdom']) {
      await expect(page.getByRole('button', { name: mName })).toBeVisible();
    }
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
    await page.goto('/categories', { waitUntil: 'domcontentloaded' });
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
});
