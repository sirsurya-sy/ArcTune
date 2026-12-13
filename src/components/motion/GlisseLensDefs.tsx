'use client';

import { useCallback, useId, useRef } from 'react';
import { getCapsuleDisplacementMap } from '@/lib/motion/glisseLensFilter';

interface GlisseLensDefsProps {
  displacementScale?: number;
}

/**
 * Shared SVG <filter> + hook implementing Glisse optical vacuum edge warping
 * and chromatic rim refraction for lifted liquid glass capsules.
 */
export function useGlisseLensFilter() {
  const reactId = useId();
  const filterId = `glisse-lens-${reactId.replace(/:/g, '-')}`;
  const feImageRef = useRef<SVGFEImageElement>(null);
  const lastMapKeyRef = useRef<string | null>(null);

  const syncLensFilter = useCallback((width: number, height: number, radiusPx?: number): boolean => {
    const feImage = feImageRef.current;
    if (!feImage || width <= 0 || height <= 0) return false;

    const map = getCapsuleDisplacementMap(width, height, radiusPx);
    if (!map) return false;

    if (lastMapKeyRef.current !== map.key) {
      lastMapKeyRef.current = map.key;
      feImage.setAttribute('width', String(map.width));
      feImage.setAttribute('height', String(map.height));
      feImage.setAttribute('href', map.dataUrl);
    }
    return true;
  }, []);

  return { filterId, feImageRef, syncLensFilter };
}

/** Renders the hidden SVG filter definition bound to useGlisseLensFilter(). */
export function GlisseLensDefs({
  filterId,
  feImageRef,
  displacementScale = 28,
}: GlisseLensDefsProps & {
  filterId: string;
  feImageRef: React.RefObject<SVGFEImageElement | null>;
}) {
  const blueScale = Math.round(displacementScale * 1.15);

  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      className="pointer-events-none absolute -z-10 overflow-hidden"
    >
      <defs>
        <filter
          id={filterId}
          x="0%"
          y="0%"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feImage ref={feImageRef} x="0" y="0" width="64" height="36" result="map" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="map"
            scale={displacementScale}
            xChannelSelector="R"
            yChannelSelector="G"
            result="disp"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="map"
            scale={blueScale}
            xChannelSelector="R"
            yChannelSelector="G"
            result="dispB"
          />
          <feColorMatrix
            in="disp"
            type="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
            result="rg"
          />
          <feColorMatrix
            in="dispB"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
            result="b"
          />
          <feComposite in="rg" in2="b" operator="arithmetic" k1={0} k2={1} k3={1} k4={0} />
        </filter>
      </defs>
    </svg>
  );
}
