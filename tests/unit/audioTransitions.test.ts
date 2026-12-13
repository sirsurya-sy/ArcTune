import { describe, expect, it } from 'vitest';
import {
  computeEffectiveDeckVolume,
  createIdleEnvelope,
  startEnvelope,
  stepEnvelope,
} from '@/lib/player/audioTransitions';

describe('audioTransitions envelope helpers', () => {
  it('computes equal-power fade-in and fade-out curves preserving perceived power at midpoint', () => {
    const fadeIn = startEnvelope(0, 1, 1000, 100, 'equal-power', 'none');
    const fadeOut = startEnvelope(1, 0, 1000, 100, 'equal-power', 'pause');

    const midIn = stepEnvelope(fadeIn, 600);
    const midOut = stepEnvelope(fadeOut, 600);

    expect(midIn.envelope.active).toBe(true);
    expect(midOut.envelope.active).toBe(true);
    expect(midIn.envelope.gain).toBeCloseTo(Math.SQRT1_2, 4);
    expect(midOut.envelope.gain).toBeCloseTo(Math.SQRT1_2, 4);
    expect(midIn.completedAction).toBe('none');
    expect(midOut.completedAction).toBe('none');

    const endIn = stepEnvelope(midIn.envelope, 1100);
    const endOut = stepEnvelope(midOut.envelope, 1100);
    expect(endIn.envelope.active).toBe(false);
    expect(endIn.envelope.gain).toBe(1);
    expect(endOut.envelope.active).toBe(false);
    expect(endOut.envelope.gain).toBe(0);
    expect(endOut.completedAction).toBe('pause');
  });

  it('settles zero-duration or tiny-delta envelopes immediately without stale active state', () => {
    const env = startEnvelope(0.5, 0.5002, 400, 50, 'smoothstep', 'stop');
    expect(env.active).toBe(false);
    expect(env.gain).toBe(0.5002);

    const idle = createIdleEnvelope(0.75);
    expect(stepEnvelope(idle, 1000).completedAction).toBe('none');
  });

  it('maps gain, master volume, and mute flag into [0, 100]', () => {
    expect(computeEffectiveDeckVolume(80, false, 0.5)).toBe(40);
    expect(computeEffectiveDeckVolume(80, true, 1)).toBe(0);
    expect(computeEffectiveDeckVolume(140, false, 1.5)).toBe(100);
    expect(computeEffectiveDeckVolume(80, false, -0.2)).toBe(0);
  });
});
