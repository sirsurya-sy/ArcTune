import { describe, expect, it } from 'vitest';
import {
  LENIS_MIN_EDGE_LERP,
  LENIS_TOUCHPAD_BASE_LERP,
  LENIS_WHEEL_BASE_LERP,
  applyBoundaryDeceleration,
  classifyWheelInput,
  computeBoundaryCushionPx,
  computeLenisEdgeLerp,
  normalizeWheelDelta,
  stepSmoothScrollFrame,
} from '@/lib/scroll/smoothScrollEngine';

describe('smoothScrollEngine', () => {
  it('normalizes pixel, line, and page wheel deltas safely', () => {
    expect(normalizeWheelDelta({ deltaY: 120, deltaMode: 0, viewportHeight: 800 })).toBe(120);
    expect(normalizeWheelDelta({ deltaY: 3, deltaMode: 1, viewportHeight: 800 })).toBe(108);
    expect(normalizeWheelDelta({ deltaY: 1, deltaMode: 2, viewportHeight: 800 })).toBe(480);
    expect(normalizeWheelDelta({ deltaY: -0.5, deltaMode: 2, viewportHeight: 600 })).toBe(-255);
    expect(normalizeWheelDelta({ deltaY: Number.NaN, deltaMode: 0, viewportHeight: 800 })).toBe(0);
  });

  it('distinguishes touchpad micro-deltas from discrete mouse wheel notches', () => {
    expect(classifyWheelInput({ deltaMode: 0, deltaY: 14, intervalMs: 14 })).toBe('touchpad');
    expect(classifyWheelInput({ deltaMode: 0, deltaY: -22.5, intervalMs: 12 })).toBe('touchpad');
    expect(classifyWheelInput({ deltaMode: 0, deltaY: 100, intervalMs: 80 })).toBe('wheel');
    expect(classifyWheelInput({ deltaMode: 0, deltaY: 120, intervalMs: 16 })).toBe('wheel');
    expect(classifyWheelInput({ deltaMode: 1, deltaY: 3, intervalMs: 12 })).toBe('wheel');
  });

  it('attenuates travel progressively near top and bottom boundaries while keeping full speed away from bounds', () => {
    const maxScroll = 2400;
    const viewportHeight = 800;

    // Middle of page: exact unattenuated delta
    const midNext = applyBoundaryDeceleration({
      target: 1000,
      deltaPx: 100,
      maxScroll,
      viewportHeight,
    });
    expect(midNext).toBe(1100);

    // Approaching bottom boundary: step shrinks progressively as remaining distance decreases
    const outerStep =
      applyBoundaryDeceleration({ target: 2290, deltaPx: 60, maxScroll, viewportHeight }) - 2290;
    const innerStep =
      applyBoundaryDeceleration({ target: 2350, deltaPx: 60, maxScroll, viewportHeight }) - 2350;
    expect(outerStep).toBeLessThan(60);
    expect(innerStep).toBeLessThan(outerStep);

    // Approaching top boundary: step shrinks progressively toward 0
    const topOuter =
      110 - applyBoundaryDeceleration({ target: 110, deltaPx: -60, maxScroll, viewportHeight });
    const topInner =
      50 - applyBoundaryDeceleration({ target: 50, deltaPx: -60, maxScroll, viewportHeight });
    expect(topOuter).toBeLessThan(60);
    expect(topInner).toBeLessThan(topOuter);

    // Scrolling away from boundary gets 100% immediate responsiveness
    expect(
      applyBoundaryDeceleration({ target: 2400, deltaPx: -100, maxScroll, viewportHeight }),
    ).toBe(2300);
    expect(
      applyBoundaryDeceleration({ target: 0, deltaPx: 100, maxScroll, viewportHeight }),
    ).toBe(100);
  });

  it('reaches exact 0 and maxScroll cleanly without getting trapped shy of bounds', () => {
    const maxScroll = 1800;
    let target = 1792;
    target = applyBoundaryDeceleration({
      target,
      deltaPx: 100,
      maxScroll,
      viewportHeight: 800,
    });
    expect(target).toBe(maxScroll);

    let topTarget = 8;
    topTarget = applyBoundaryDeceleration({
      target: topTarget,
      deltaPx: -100,
      maxScroll,
      viewportHeight: 800,
    });
    expect(topTarget).toBe(0);
  });

  it('interpolates smoothly and decelerates per frame without overshooting or infinite loops', () => {
    const maxScroll = 2400;
    const viewportHeight = 800;
    let current = 2200;
    const target = 2400;
    const stepSizes: number[] = [];

    for (let frame = 0; frame < 120; frame++) {
      const result = stepSmoothScrollFrame({
        current,
        target,
        maxScroll,
        viewportHeight,
        dtMs: 16.67,
        inputKind: 'wheel',
      });
      stepSizes.push(result.next - current);
      current = result.next;
      if (result.settled) break;
    }

    expect(current).toBe(target);
    expect(stepSizes.length).toBeGreaterThan(8);
    expect(stepSizes[0]).toBeGreaterThan(stepSizes[stepSizes.length - 1]);
  });

  it('caps boundary cushion on short containers so middle scroll never stagnates', () => {
    const cushion = computeBoundaryCushionPx(900, 120);
    expect(cushion).toBeCloseTo(36, 1);
  });

  it('lowers Lenis lerp smoothly inside boundary cushion and keeps base lerp in middle or away from edge', () => {
    const maxScroll = 2400;
    const viewportHeight = 800;

    expect(
      computeLenisEdgeLerp({
        target: 1100,
        deltaPx: 120,
        maxScroll,
        viewportHeight,
      }),
    ).toBe(LENIS_WHEEL_BASE_LERP);

    const outerEdgeLerp = computeLenisEdgeLerp({
      target: 2260,
      deltaPx: 120,
      maxScroll,
      viewportHeight,
    });
    const innerEdgeLerp = computeLenisEdgeLerp({
      target: 2350,
      deltaPx: 120,
      maxScroll,
      viewportHeight,
    });
    expect(outerEdgeLerp).toBeLessThan(LENIS_WHEEL_BASE_LERP);
    expect(innerEdgeLerp).toBeLessThan(outerEdgeLerp);
    expect(innerEdgeLerp).toBeGreaterThanOrEqual(LENIS_MIN_EDGE_LERP);

    expect(
      computeLenisEdgeLerp({
        baseLerp: LENIS_TOUCHPAD_BASE_LERP,
        target: 2400,
        deltaPx: -40,
        maxScroll,
        viewportHeight,
      }),
    ).toBe(LENIS_TOUCHPAD_BASE_LERP);

    const topEdgeLerp = computeLenisEdgeLerp({
      target: 45,
      deltaPx: -80,
      maxScroll,
      viewportHeight,
    });
    expect(topEdgeLerp).toBeLessThan(LENIS_WHEEL_BASE_LERP);
  });
});
