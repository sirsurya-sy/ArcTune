import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SlidingSegmentedGroup } from '@/components/motion/SlidingSegmentedGroup';
import { LiquidGlassSwitch } from '@/components/motion/LiquidGlassSwitch';
import { GlisseInteractionController } from '@/components/motion/GlisseInteractionController';

describe('Glisse-inspired SlidingSegmentedGroup and GlisseInteractionController', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders a hidden-to-AT spring indicator pill and keeps segment group roles intact', () => {
    const { container, rerender } = render(
      <SlidingSegmentedGroup activeKey="en" ariaLabel="Language switcher">
        <button type="button" data-segment-id="en" aria-pressed="true">
          EN
        </button>
        <button type="button" data-segment-id="id" aria-pressed="false">
          ID
        </button>
      </SlidingSegmentedGroup>,
    );

    const pill = container.querySelector('[data-glisse-pill="true"]');
    const gloss = container.querySelector('[data-glisse-gloss="true"]');
    const anchor = container.querySelector('[data-glisse-anchor="true"]');
    expect(pill).not.toBeNull();
    expect(pill).toHaveAttribute('aria-hidden', 'true');
    expect(gloss).toHaveAttribute('aria-hidden', 'true');
    expect(anchor).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelectorAll('feDisplacementMap')).toHaveLength(3);
    expect(screen.getByRole('group', { name: 'Language switcher' })).toBeInTheDocument();

    rerender(
      <SlidingSegmentedGroup activeKey="id" ariaLabel="Language switcher">
        <button type="button" data-segment-id="en" aria-pressed="false">
          EN
        </button>
        <button type="button" data-segment-id="id" aria-pressed="true">
          ID
        </button>
      </SlidingSegmentedGroup>,
    );

    expect(screen.getByRole('button', { name: 'ID' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('applies tactile press attribute on pointerdown and updates hover sheen coordinates', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('hover: hover'),
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    const { unmount } = render(
      <div>
        <GlisseInteractionController />
        <button type="button" className="glisse-press glisse-sheen">
          Play Mix
        </button>
      </div>,
    );

    const btn = screen.getByRole('button', { name: 'Play Mix' });
    vi.spyOn(btn, 'getBoundingClientRect').mockReturnValue({
      x: 10,
      y: 20,
      left: 10,
      top: 20,
      right: 130,
      bottom: 64,
      width: 120,
      height: 44,
      toJSON: () => ({}),
    });

    fireEvent.pointerDown(btn, { isPrimary: true, button: 0, pointerId: 1, clientX: 60, clientY: 40 });
    expect(btn).toHaveAttribute('data-glisse-pressed', 'true');

    act(() => {
      window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }));
    });
    expect(btn).not.toHaveAttribute('data-glisse-pressed');

    // Centered positioned buttons (non-pull) must never have their translate overwritten when pressed
    const centeredArrow = document.createElement('button');
    centeredArrow.style.translate = '0px -50%';
    document.body.appendChild(centeredArrow);
    vi.spyOn(centeredArrow, 'getBoundingClientRect').mockReturnValue({
      x: 100,
      y: 100,
      left: 100,
      top: 100,
      right: 144,
      bottom: 144,
      width: 44,
      height: 44,
      toJSON: () => ({}),
    });
    fireEvent.pointerDown(centeredArrow, { isPrimary: true, button: 0, pointerId: 2, clientX: 122, clientY: 122 });
    expect(centeredArrow.style.translate).toBe('0px -50%');
    act(() => {
      window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2 }));
    });
    centeredArrow.remove();

    unmount();
  });

  it('supports Video 1 vertical & Video 2 horizontal hold-to-lift and drag switching without losing click fallback', () => {
    const onSelect = vi.fn();
    const { container } = render(
      <SlidingSegmentedGroup activeKey="en" orientation="horizontal" ariaLabel="Lang drag">
        <button type="button" data-segment-id="en" aria-pressed="true" onClick={() => onSelect('en')}>
          EN
        </button>
        <button type="button" data-segment-id="id" aria-pressed="false" onClick={() => onSelect('id')}>
          ID
        </button>
      </SlidingSegmentedGroup>,
    );

    const group = container.firstElementChild as HTMLElement;
    const enBtn = screen.getByRole('button', { name: 'EN' });
    const idBtn = screen.getByRole('button', { name: 'ID' });

    vi.spyOn(group, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 120,
      bottom: 40,
      width: 120,
      height: 40,
      toJSON: () => ({}),
    });
    vi.spyOn(enBtn, 'getBoundingClientRect').mockReturnValue({
      x: 4,
      y: 4,
      left: 4,
      top: 4,
      right: 60,
      bottom: 36,
      width: 56,
      height: 32,
      toJSON: () => ({}),
    });
    vi.spyOn(idBtn, 'getBoundingClientRect').mockReturnValue({
      x: 60,
      y: 4,
      left: 60,
      top: 4,
      right: 116,
      bottom: 36,
      width: 56,
      height: 32,
      toJSON: () => ({}),
    });

    // Drag horizontally from EN -> ID
    fireEvent.pointerDown(enBtn, { isPrimary: true, button: 0, pointerId: 3, clientX: 25, clientY: 20 });
    expect(enBtn).toHaveAttribute('data-glisse-over', 'true');

    act(() => {
      window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 3, clientX: 85, clientY: 20 }));
    });
    expect(idBtn).toHaveAttribute('data-glisse-over', 'true');

    act(() => {
      window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 3, clientX: 85, clientY: 20 }));
    });
    expect(onSelect).toHaveBeenCalledWith('id');
  });

  it('supports binary LiquidGlassSwitch click and horizontal drag across threshold', () => {
    const onCheckedChange = vi.fn();
    render(
      <LiquidGlassSwitch
        checked={false}
        onCheckedChange={onCheckedChange}
        ariaLabel="Enable dark theme"
      />,
    );

    const sw = screen.getByRole('switch', { name: 'Enable dark theme' });
    expect(sw).toHaveAttribute('aria-checked', 'false');

    fireEvent.pointerDown(sw, { isPrimary: true, button: 0, pointerId: 5, clientX: 10, clientY: 16 });

    act(() => {
      window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 5, clientX: 44, clientY: 16 }));
      window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 5, clientX: 44, clientY: 16 }));
    });
    expect(onCheckedChange).toHaveBeenCalledWith(true);

    // Next fresh pointer interaction + click must toggle cleanly without being suppressed by prior drag
    fireEvent.pointerDown(sw, { isPrimary: true, button: 0, pointerId: 6, clientX: 44, clientY: 16 });
    fireEvent.pointerUp(sw, { pointerId: 6, clientX: 44, clientY: 16 });
    fireEvent.click(sw);
    expect(onCheckedChange).toHaveBeenCalledTimes(2);
  });
});
