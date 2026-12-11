import { expect, test } from '@playwright/test';

test.describe('ArcTune V1 real-browser verification', () => {
  test('desktop flow: discover, Material You studio, >=200x200 player, library persistence, and share link', async ({
    page,
    browser,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('youtube.com') && !res.url().includes('ytimg.com')) {
        consoleErrors.push(`HTTP ${res.status()} on ${res.url()}`);
      }
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: /Temukan Musik Global/i })).toBeVisible();
    await expect(page.getByText('Cartoon, Jéja - On & On (feat. Daniel Levi)').first()).toBeVisible();

    // Check zero horizontal overflow on desktop
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(desktopOverflow).toBe(false);

    // Open Material You Studio and switch color + Light M3 mode
    await page.getByRole('button', { name: /Material You/i }).click();
    const initialPrimary = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--md-sys-color-primary').trim(),
    );
    await page.getByRole('button', { name: /Coral Pulse/i }).click();
    await page.getByRole('button', { name: /Light M3/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'light');
    const updatedPrimary = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--md-sys-color-primary').trim(),
    );
    expect(updatedPrimary).not.toBe(initialPrimary);
    await page.getByRole('button', { name: /Dark M3/i }).click();
    await page.keyboard.press('Escape');

    // Play first track and verify YouTube container bounding box >= 200x200px
    const firstPlayBtn = page.getByRole('button', { name: /^Putar /i }).first();
    await firstPlayBtn.click();
    const playerContainer = page.getByTestId('youtube-player-frame-container');
    await expect(playerContainer).toBeVisible();
    const box = await playerContainer.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(200);
    expect(box!.height).toBeGreaterThanOrEqual(200);

    // Like and save first track to a new playlist
    await page.getByRole('button', { name: /^Sukai /i }).first().click();
    await page.getByRole('button', { name: /^Simpan .* ke playlist$/i }).first().click();
    await page.getByLabel('Atau buat playlist baru').fill('Roadtrip E2E');
    await page.getByRole('button', { name: 'Buat' }).click();

    // Navigate to Library, reload, and verify persistence
    await page.getByRole('link', { name: 'Library' }).first().click();
    await expect(page.getByRole('heading', { name: 'Library Lokal' })).toBeVisible();
    await page.reload();
    await expect(page.getByText('Roadtrip E2E')).toBeVisible();

    // Open playlist and generate compressed share URL
    await page.getByRole('link', { name: 'Buka Playlist' }).first().click();
    await expect(page.getByRole('heading', { name: 'Roadtrip E2E' })).toBeVisible();
    await page.getByRole('button', { name: /Bagikan tautan playlist/i }).click();
    const shareUrl = await page.getByLabel('Tautan Playlist Terkompresi').inputValue();
    expect(shareUrl).toContain('/share?p=');

    // Open share URL in a clean incognito context and save to local library
    const cleanContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const friendPage = await cleanContext.newPage();
    await friendPage.goto(shareUrl);
    await expect(friendPage.getByRole('heading', { name: 'Roadtrip E2E' })).toBeVisible();
    await friendPage.getByRole('button', { name: /Simpan ke Library Saya/i }).click();
    await expect(friendPage.getByRole('link', { name: /Tersimpan, Buka Playlist/i })).toBeVisible();
    await cleanContext.close();

    // Filter out third-party YouTube iframe/network warnings only if external offline; fail on app console errors
    const appErrors = consoleErrors.filter((msg) => !msg.includes('youtube.com') && !msg.includes('ytimg.com'));
    expect(appErrors).toEqual([]);
  });

  test('search page detects and resolves pasted YouTube URL via oEmbed and keeps player mounted across route navigation', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/search');

    const input = page.getByRole('searchbox', { name: /Cari lagu atau tempel URL YouTube/i });
    await input.fill('https://youtu.be/K4DyBUG242c');
    await expect(page.getByText(/Tautan video YouTube terdeteksi/i)).toBeVisible();
    await page.getByRole('button', { name: 'Muat Tautan' }).click();

    await expect(page.getByText(/Cartoon, Jéja - On & On/i)).toBeVisible({ timeout: 10000 });

    // Start playing from Search and capture the exact DOM player container reference
    await page.getByRole('button', { name: /^Putar Cartoon/i }).first().click();
    const playerContainer = page.getByTestId('youtube-player-frame-container');
    await expect(playerContainer).toBeVisible();

    await page.evaluate(() => {
      (window as unknown as { __arcTunePlayerHost?: Element | null }).__arcTunePlayerHost =
        document.querySelector('[data-testid="youtube-player-frame-container"]');
    });

    // Navigate from /search -> / -> /library and verify the exact same DOM player node stays mounted
    await page.getByRole('link', { name: 'Home' }).first().click();
    await expect(page.getByRole('heading', { name: /Temukan Musik Global/i })).toBeVisible();

    const sameNodeOnHome = await page.evaluate(
      () =>
        (window as unknown as { __arcTunePlayerHost?: Element | null }).__arcTunePlayerHost ===
          document.querySelector('[data-testid="youtube-player-frame-container"]') &&
        Boolean(
          (window as unknown as { __arcTunePlayerHost?: Element | null }).__arcTunePlayerHost
            ?.isConnected,
        ),
    );
    expect(sameNodeOnHome).toBe(true);

    await page.getByRole('link', { name: 'Library' }).first().click();
    await expect(page.getByRole('heading', { name: 'Library Lokal' })).toBeVisible();

    const sameNodeOnLibrary = await page.evaluate(
      () =>
        (window as unknown as { __arcTunePlayerHost?: Element | null }).__arcTunePlayerHost ===
          document.querySelector('[data-testid="youtube-player-frame-container"]') &&
        Boolean(
          (window as unknown as { __arcTunePlayerHost?: Element | null }).__arcTunePlayerHost
            ?.isConnected,
        ),
    );
    expect(sameNodeOnLibrary).toBe(true);
    await expect(page.getByRole('region', { name: 'Kontrol pemutar musik' })).toBeVisible();
  });

  test('mobile 390x844 layout has zero horizontal overflow and maintains >=200x200 player container', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: /Temukan Musik Global/i })).toBeVisible();
    const mobileOverflowBefore = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflowBefore).toBe(false);

    await page.getByRole('button', { name: /^Putar /i }).first().click();

    const playerContainer = page.getByTestId('youtube-player-frame-container');
    await expect(playerContainer).toBeVisible();
    const pipBox = await playerContainer.boundingBox();
    expect(pipBox).not.toBeNull();
    expect(pipBox!.width).toBeGreaterThanOrEqual(200);
    expect(pipBox!.height).toBeGreaterThanOrEqual(200);

    // Expand Now Playing sheet and verify size + Escape close
    await page.getByRole('button', { name: 'Perluas panel sedang diputar' }).click();
    await expect(page.getByRole('button', { name: 'Tutup panel sedang diputar' })).toBeVisible();
    const sheetBox = await playerContainer.boundingBox();
    expect(sheetBox).not.toBeNull();
    expect(sheetBox!.width).toBeGreaterThanOrEqual(200);
    expect(sheetBox!.height).toBeGreaterThanOrEqual(200);

    const mobileOverflowOpen = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflowOpen).toBe(false);

    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Perluas panel sedang diputar' })).toBeVisible();
  });
});
