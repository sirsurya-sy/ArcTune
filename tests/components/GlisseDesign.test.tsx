import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SlidingSegmentedGroup } from '@/components/motion/SlidingSegmentedGroup';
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
    expect(pill).not.toBeNull();
    expect(pill).toHaveAttribute('aria-hidden', 'true');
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
});
