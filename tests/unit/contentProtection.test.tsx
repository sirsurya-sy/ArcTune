import { describe, expect, it, afterEach, vi } from 'vitest';
import Link from 'next/link';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { ContentProtectionController } from '@/components/security/ContentProtectionController';
import {
  isCopyCutSelectAllShortcut,
  isEditableProtectionTarget,
  isMediaAssetHref,
  installContentProtection,
} from '@/lib/security/contentProtection';

afterEach(() => {
  cleanup();
});

function ProtectionTestFixture({
  onPlayClick = vi.fn(),
  onRouteClick = vi.fn(),
}: {
  onPlayClick?: () => void;
  onRouteClick?: () => void;
}) {
  return (
    <div>
      <ContentProtectionController />
      <header>
        <input type="search" aria-label="Search songs" defaultValue="Tulus" />
        <input type="number" aria-label="Sleep minutes" defaultValue="15" />
        <textarea aria-label="Playlist description" defaultValue="Favorite tracks" />
        <div contentEditable suppressContentEditableWarning aria-label="Rich notes">
          Editable note
        </div>
        <input type="range" aria-label="Volume slider" defaultValue="70" />
      </header>

      <main>
        <h1 data-testid="song-title">Hati-Hati di Jalan</h1>
        <p data-testid="lyric-line">Perjalanan ini terasa sangat sunyi</p>

        <Link
          href="/playlist/123"
          data-testid="internal-route-link"
          onClick={(e) => {
            e.preventDefault();
            onRouteClick();
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="https://i.ytimg.com/vi/_N6vSc_mT6I/hqdefault.jpg"
            alt="Album artwork"
            draggable={false}
            data-testid="album-artwork"
          />
          <span>Open Playlist</span>
        </Link>

        <a href="https://i.ytimg.com/vi/_N6vSc_mT6I/maxresdefault.jpg" data-testid="direct-media-link">
          Download Cover
        </a>

        <a
          href="https://www.youtube.com/watch?v=_N6vSc_mT6I"
          target="_blank"
          rel="noreferrer"
          data-testid="disallowed-blank-link"
        >
          Stray External
        </a>

        <a
          href="https://www.youtube.com/watch?v=_N6vSc_mT6I"
          target="_blank"
          rel="noreferrer"
          data-protection-allow="new-tab"
          data-testid="allowed-fallback-link"
          onClick={(e) => e.preventDefault()}
        >
          Watch Fallback
        </a>

        <button type="button" data-testid="play-btn" onClick={onPlayClick}>
          Play
        </button>

        <svg data-testid="icon-svg" width="16" height="16">
          <circle cx="8" cy="8" r="6" />
        </svg>
      </main>
    </div>
  );
}

describe('Global Content Protection system', () => {
  it('recognizes editable text targets while rejecting non-text inputs', () => {
    render(<ProtectionTestFixture />);
    expect(isEditableProtectionTarget(document.querySelector('input[type="search"]'))).toBe(true);
    expect(isEditableProtectionTarget(document.querySelector('input[type="number"]'))).toBe(true);
    expect(isEditableProtectionTarget(document.querySelector('textarea'))).toBe(true);
    expect(isEditableProtectionTarget(document.querySelector('[contenteditable]'))).toBe(true);
    expect(isEditableProtectionTarget(document.querySelector('input[type="range"]'))).toBe(false);
    expect(isEditableProtectionTarget(document.querySelector('[data-testid="lyric-line"]'))).toBe(false);
  });

  it('detects direct media asset URLs accurately', () => {
    expect(isMediaAssetHref('https://i.ytimg.com/vi/abc/hqdefault.jpg')).toBe(true);
    expect(isMediaAssetHref('/brand/arctune-logo.svg')).toBe(true);
    expect(isMediaAssetHref('data:image/png;base64,AAA')).toBe(true);
    expect(isMediaAssetHref('/library')).toBe(false);
    expect(isMediaAssetHref('/playlist/liked')).toBe(false);
  });

  it('blocks text selection on content while preserving selection in search, inputs, and textarea', () => {
    const { getByTestId, getByLabelText } = render(<ProtectionTestFixture />);

    const lyricSelect = new Event('selectstart', { bubbles: true, cancelable: true });
    getByTestId('lyric-line').dispatchEvent(lyricSelect);
    expect(lyricSelect.defaultPrevented).toBe(true);

    const searchInput = getByLabelText('Search songs');
    const inputSelect = new Event('selectstart', { bubbles: true, cancelable: true });
    searchInput.dispatchEvent(inputSelect);
    expect(inputSelect.defaultPrevented).toBe(false);

    const rangeSlider = getByLabelText('Volume slider');
    const sliderSelect = new Event('selectstart', { bubbles: true, cancelable: true });
    rangeSlider.dispatchEvent(sliderSelect);
    expect(sliderSelect.defaultPrevented).toBe(true);
  });

  it('blocks copy, cut, and Ctrl/Cmd+C/X/A shortcuts outside inputs while keeping input copy intact', () => {
    const { getByTestId, getByLabelText } = render(<ProtectionTestFixture />);
    const title = getByTestId('song-title');
    const textarea = getByLabelText('Playlist description') as HTMLTextAreaElement;

    const copyEvent = new Event('copy', { bubbles: true, cancelable: true });
    title.dispatchEvent(copyEvent);
    expect(copyEvent.defaultPrevented).toBe(true);

    const cutEvent = new Event('cut', { bubbles: true, cancelable: true });
    title.dispatchEvent(cutEvent);
    expect(cutEvent.defaultPrevented).toBe(true);

    const ctrlC = new KeyboardEvent('keydown', { key: 'c', ctrlKey: true, bubbles: true, cancelable: true });
    title.dispatchEvent(ctrlC);
    expect(ctrlC.defaultPrevented).toBe(true);

    const cmdC = new KeyboardEvent('keydown', { key: 'C', metaKey: true, bubbles: true, cancelable: true });
    title.dispatchEvent(cmdC);
    expect(cmdC.defaultPrevented).toBe(true);

    const ctrlA = new KeyboardEvent('keydown', { key: 'a', ctrlKey: true, bubbles: true, cancelable: true });
    title.dispatchEvent(ctrlA);
    expect(ctrlA.defaultPrevented).toBe(true);

    // Allowed inside textarea/search input
    textarea.focus();
    const inputCopy = new Event('copy', { bubbles: true, cancelable: true });
    textarea.dispatchEvent(inputCopy);
    expect(inputCopy.defaultPrevented).toBe(false);

    const inputCtrlC = new KeyboardEvent('keydown', { key: 'c', ctrlKey: true, bubbles: true, cancelable: true });
    textarea.dispatchEvent(inputCtrlC);
    expect(inputCtrlC.defaultPrevented).toBe(false);

    expect(
      isCopyCutSelectAllShortcut(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true }))
    ).toBe(false);
  });

  it('disables context menu on images, icons, and text while preserving context menu inside inputs', () => {
    const { getByTestId, getByLabelText } = render(<ProtectionTestFixture />);

    const imgMenu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    getByTestId('album-artwork').dispatchEvent(imgMenu);
    expect(imgMenu.defaultPrevented).toBe(true);

    const svgMenu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    getByTestId('icon-svg').dispatchEvent(svgMenu);
    expect(svgMenu.defaultPrevented).toBe(true);

    const inputMenu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    getByLabelText('Search songs').dispatchEvent(inputMenu);
    expect(inputMenu.defaultPrevented).toBe(false);
  });

  it('blocks image, SVG, and link dragging while leaving player controls clickable', () => {
    const onPlayClick = vi.fn();
    const { getByTestId } = render(<ProtectionTestFixture onPlayClick={onPlayClick} />);

    const imgDrag = new Event('dragstart', { bubbles: true, cancelable: true });
    getByTestId('album-artwork').dispatchEvent(imgDrag);
    expect(imgDrag.defaultPrevented).toBe(true);

    const svgDrag = new Event('dragstart', { bubbles: true, cancelable: true });
    getByTestId('icon-svg').dispatchEvent(svgDrag);
    expect(svgDrag.defaultPrevented).toBe(true);

    fireEvent.click(getByTestId('play-btn'));
    expect(onPlayClick).toHaveBeenCalledTimes(1);
  });

  it('prevents middle-click, Ctrl+Click, Cmd+Click, media hrefs, and unapproved blank links while keeping normal navigation', () => {
    const onRouteClick = vi.fn();
    const { getByTestId } = render(<ProtectionTestFixture onRouteClick={onRouteClick} />);
    const artwork = getByTestId('album-artwork');
    const routeLink = getByTestId('internal-route-link');

    // Middle-click mousedown and auxclick blocked
    const midMouseDown = new MouseEvent('mousedown', { button: 1, bubbles: true, cancelable: true });
    artwork.dispatchEvent(midMouseDown);
    expect(midMouseDown.defaultPrevented).toBe(true);

    const midAuxClick = new MouseEvent('auxclick', { button: 1, bubbles: true, cancelable: true });
    routeLink.dispatchEvent(midAuxClick);
    expect(midAuxClick.defaultPrevented).toBe(true);

    // Ctrl+Click & Cmd+Click blocked
    const ctrlClick = new MouseEvent('click', { ctrlKey: true, bubbles: true, cancelable: true });
    artwork.dispatchEvent(ctrlClick);
    expect(ctrlClick.defaultPrevented).toBe(true);

    const metaClick = new MouseEvent('click', { metaKey: true, bubbles: true, cancelable: true });
    routeLink.dispatchEvent(metaClick);
    expect(metaClick.defaultPrevented).toBe(true);
    expect(onRouteClick).not.toHaveBeenCalled();

    // Direct media asset link and unapproved target="_blank" blocked
    const mediaClick = new MouseEvent('click', { bubbles: true, cancelable: true });
    getByTestId('direct-media-link').dispatchEvent(mediaClick);
    expect(mediaClick.defaultPrevented).toBe(true);

    const strayBlankClick = new MouseEvent('click', { bubbles: true, cancelable: true });
    getByTestId('disallowed-blank-link').dispatchEvent(strayBlankClick);
    expect(strayBlankClick.defaultPrevented).toBe(true);

    // Normal left click internal route navigation still works
    fireEvent.click(routeLink);
    expect(onRouteClick).toHaveBeenCalledTimes(1);

    // Explicitly opted-in recovery external link remains clickable cleanly
    const allowedLink = getByTestId('allowed-fallback-link');
    let allowedReachedTarget = false;
    allowedLink.addEventListener('click', () => {
      allowedReachedTarget = true;
    });
    allowedLink.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(allowedReachedTarget).toBe(true);
  });

  it('protects dynamically mounted elements via delegation and cleans up cleanly on unmount', () => {
    const teardown = installContentProtection(document);
    const dynamicImg = document.createElement('img');
    dynamicImg.src = 'https://i.ytimg.com/vi/xyz/hqdefault.jpg';
    document.body.appendChild(dynamicImg);

    const dragBlocked = new Event('dragstart', { bubbles: true, cancelable: true });
    dynamicImg.dispatchEvent(dragBlocked);
    expect(dragBlocked.defaultPrevented).toBe(true);

    teardown();
    const dragAfterTeardown = new Event('dragstart', { bubbles: true, cancelable: true });
    dynamicImg.dispatchEvent(dragAfterTeardown);
    expect(dragAfterTeardown.defaultPrevented).toBe(false);
    dynamicImg.remove();
  });
});
