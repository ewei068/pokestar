import { useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { createPortal } from 'react-dom';
import { measureArena } from '../arena/geometry';
import type { PokemonView } from '../types';
import type { VfxType } from '../vfx/types';
import { createCutin } from './cutin';
import { ultimateTiming } from './timing';

// Freeze the arena's actual sprite (including shiny forms) and trim transparent margins.
function portrait(sprite: HTMLImageElement) {
  const snapshot = document.createElement('canvas');
  const scale = Math.min(1, 512 / Math.max(sprite.naturalWidth, sprite.naturalHeight));
  const width = snapshot.width = Math.max(1, Math.round(sprite.naturalWidth * scale));
  const height = snapshot.height = Math.max(1, Math.round(sprite.naturalHeight * scale));
  const ctx = snapshot.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, 0, 0, width, height);
  // Cross-origin art can still be drawn even when the browser disallows pixel reads.
  let pixels: Uint8ClampedArray;
  try {
    pixels = ctx.getImageData(0, 0, width, height).data;
  } catch {
    return snapshot;
  }
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!pixels[(y * width + x) * 4 + 3]) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left) return;
  const cropped = document.createElement('canvas');
  cropped.width = right - left + 1;
  cropped.height = bottom - top + 1;
  cropped.getContext('2d')!.drawImage(snapshot, -left, -top);
  return cropped;
}

export const UltimateCutin = ({ boardRef, actor, name, type, ally, reducedMotion }: {
  boardRef: RefObject<HTMLDivElement>;
  actor: PokemonView;
  name: string;
  type: VfxType;
  ally: boolean;
  reducedMotion: boolean;
}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current, board = boardRef.current;
    if (!canvas || !board || !canvas.getContext('2d')) return;
    const sprite = measureArena(board).at(actor)?.sprite?.querySelector('img');
    const start = performance.now();
    let frame = 0;
    let renderer = createCutin(canvas, name, type, ally, sprite?.naturalWidth ? portrait(sprite) : undefined);
    const render = () => renderer.draw(reducedMotion ? ultimateTiming.poster : performance.now() - start);
    const tick = () => {
      render();
      frame = requestAnimationFrame(tick);
    };
    const resize = () => { renderer.resize(); render(); };
    const loaded = () => {
      if (!sprite?.naturalWidth) return;
      renderer = createCutin(canvas, name, type, ally, portrait(sprite));
      render();
    };
    sprite?.addEventListener('load', loaded);
    window.addEventListener('resize', resize);
    if (reducedMotion) render();
    else frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      sprite?.removeEventListener('load', loaded);
    };
  }, [actor, ally, boardRef, name, reducedMotion, type]);

  // The arena and the site shell each have their own clipping and stacking contexts.
  return createPortal(<canvas className="arena-ultimate" aria-hidden="true" ref={ref} />, document.body);
};
