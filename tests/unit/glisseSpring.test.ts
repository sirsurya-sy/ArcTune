import { describe, expect, it } from 'vitest';
import {
  computePressStretch,
  stepSpringState,
  type SpringState,
} from '@/lib/motion/glisseSpring';

describe('glisseSpring physics primitives', () => {
  it('converges accurately to target for critically damped, underdamped, and overdamped springs', () => {
    const configs: readonly [number, number][] = [
      [400, 40], // critically damped (half^2 == stiffness)
      [500, 22], // underdamped elastic rebound
      [180, 45], // overdamped
    ];

    for (const [stiffness, damping] of configs) {
      const state: SpringState = {
        value: 0,
        target: 100,
        velocity: 0,
        stiffness,
        damping,
      };
      let steps = 0;
      while (steps < 240 && stepSpringState(state, 1 / 60)) {
        steps += 1;
      }
      expect(state.value).toBe(100);
      expect(state.velocity).toBe(0);
    }
  });

  it('computes subtle directional press swell and bounded stretch without distortion', () => {
    const restPress = computePressStretch(0, 0, 120, 44, 3.5);
    expect(restPress.scaleX).toBeGreaterThan(1);
    expect(restPress.scaleX).toBeLessThanOrEqual(1.055);
    expect(restPress.scaleX).toBeCloseTo(restPress.scaleY, 4);

    const draggedRight = computePressStretch(40, 0, 120, 44, 3.5);
    expect(draggedRight.scaleX).toBeGreaterThan(draggedRight.scaleY);
    expect(draggedRight.translateX).toBeGreaterThan(0);
    expect(draggedRight.translateX).toBeLessThanOrEqual(4.5);
  });
});
