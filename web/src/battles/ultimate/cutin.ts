import { lettering } from './lettering';
import { ultimateTiming as timing } from './timing';
import { vfxPalette } from '../vfx/types';
import type { VfxType } from '../vfx/types';

const colorsFor = (type: VfxType) => {
  if (type === 'fire') return ['#200f2b', '#6d1734', '#cb2632', '#ff631e', '#ffbf36', '#fff3ab'];
  if (type === 'water') return ['#0e1138', '#22226a', '#1554c8', '#129cf0', '#45f4ff', '#edffff'];
  if (type === 'ground') return ['#261322', '#603025', '#9b4a21', '#cf772f', '#ffc066', '#fff0c2'];
  const { dark, main, light } = vfxPalette[type];
  return ['#181126', dark, main, main, light, '#fff8de'];
};

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const out = (n: number) => 1 - (1 - clamp(n)) ** 3;
const phase = (time: number, start: number, duration: number) => clamp((time - start) / duration);
const noise = (index: number) => {
  const value = Math.sin(index * 34.593 + 19.32) * 43758.5453;
  return value - Math.floor(value);
};

function star(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.fillStyle = color;
  for (let n = -size; n <= size; n++) {
    const r = Math.round(size * .68 * (1 - Math.abs(n / size)) ** 4);
    ctx.fillRect(Math.round(x) - r, Math.round(y) + n, r * 2 + 1, 1);
  }
}

function silhouette(image: HTMLCanvasElement, color: string) {
  const layer = document.createElement('canvas');
  layer.width = image.width;
  layer.height = image.height;
  const ctx = layer.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, image.width, image.height);
  return layer;
}

// Work in source-side coordinates. Mirroring the world changes the wipe,
// light and portrait direction together. The lettering gets a second flip.
export function createCutin(canvas: HTMLCanvasElement, name: string, type: VfxType, ally: boolean, image?: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const colors = colorsFor(type);
  const ink = image && silhouette(image, colors[0]);
  const glint = image && silhouette(image, colors[5]);
  const title = document.createElement('canvas');
  let w: number, h: number, center: number, band: number, slope: number, compact: boolean, titleX: number;

  function resize() {
    const density = Math.max(1, Math.ceil(canvas.clientWidth / 880));
    w = canvas.width = Math.round(canvas.clientWidth / density);
    h = canvas.height = Math.round(canvas.clientHeight / density);
    compact = canvas.clientWidth < 610;
    band = Math.round(Math.min(h * .335, w * (compact ? .251 : .19)));
    center = Math.round(h * .52);
    slope = -Math.min(compact ? .093 : .065, h * .18 / w);
    titleX = w * (compact ? .716 : .693);
    title.width = Math.ceil(w * .62);
    title.height = Math.ceil(band * 1.3);
    const brush = title.getContext('2d')!;
    brush.imageSmoothingEnabled = false;
    brush.translate(Math.round(title.width / 2), Math.round(title.height / 2));
    lettering(name, colors, compact)(brush, w * (compact ? .465 : .516), band);
    ctx.imageSmoothingEnabled = false;
  }

  function panel(t: number) {
    const half = band / 2;
    const base = ctx.createLinearGradient(0, 0, w, 0);
    [0, .18, .32, .48, .72, 1].forEach((stop, i) =>
      base.addColorStop(stop, colors[[2, 4, 3, 2, 1, 0][i]]));
    ctx.fillStyle = base;
    ctx.fillRect(0, -half, w, band);
    // Coarse screen print at the two ends. The middle stays clear for type.
    ctx.fillStyle = colors[0] + '61';
    for (let y = -half; y <= half; y += 5) {
      for (let x = 0; x < w; x += 5) {
        const radius = Math.round(3.5 - Math.min(x, w - x) / w * 17);
        if (radius > 0) ctx.fillRect(x + (Math.round(y) % 2 ? 2 : 0), y, radius, radius);
      }
    }
    for (let i = 0; i < 106; i++) {
      const edge = i % 2 ? 1 : -1;
      const depth = noise(i + 500);
      const y = edge * half * (1 - depth ** 2);
      const x = ((noise(i + 103) + t * (.00015 + .00042 * noise(i))) % 1.36 - .28) * w;
      const length = w * (.024 + .31 * noise(i + 344));
      ctx.fillStyle = colors[[0, 1, 3, 4, 5][i % 5]];
      ctx.globalAlpha = (.08 + .58 * (1 - depth)) * (x < w * .35 ? 1 : .68);
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(length), 1 + (i % 4 === 0 ? 2 : 0));
    }
    ctx.globalAlpha = 1;
    // A radial burst is pinned to the portrait, behind its silhouette.
    for (let i = 0; i < 39; i++) {
      const angle = (i + noise(i)) / 39 * Math.PI * 2;
      const reach = band * (.56 + noise(i + 50) * 1.45);
      const x = w * .24, y = -band * .09;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
      ctx.lineTo(x + Math.cos(angle + .042) * reach * .52, y + Math.sin(angle + .042) * reach * .52);
      ctx.fillStyle = colors[i % 4 ? 5 : 1] + '72';
      ctx.fill();
    }
    ctx.fillStyle = colors[5];
    ctx.globalAlpha = .55 * (1 - phase(t, timing.pop, 172));
    ctx.fillRect(0, -half, w, band);
    ctx.globalAlpha = 1;
  }

  function frameEdge(t: number, side: number) {
    const y = side * band / 2;
    ctx.fillStyle = colors[0];
    ctx.fillRect(0, y - 3, w, 6);
    ctx.fillStyle = colors[4];
    ctx.fillRect(0, y - 1, w, 2);
    ctx.fillStyle = '#ffffef';
    ctx.fillRect(0, y - 1, w, 1);
    ctx.fillStyle = colors[3];
    for (let i = 0; i < 5; i++) {
      const x = w * ((t / 900 + noise(i + side * 18)) % 1.36 - .3);
      ctx.fillRect(x, y + side * (5 + (i % 3) * 2), w * (.056 + noise(i) * .23), i === 0 ? 2 : 1);
    }
  }

  function portrait(t: number) {
    if (!image || !ink || !glint || t <= timing.pop) return;
    const rise = out(phase(t, timing.pop, 160));
    const recoil = Math.sin(Math.PI * phase(t, timing.pop, 240));
    const push = phase(t, 380, 950);
    const scale = (.74 + rise * .26 + recoil * .1 + push * .038);
    // Frame the upper body of both wide and tall sprites. Keep the face clear of the title.
    const aspect = image.width / image.height;
    const width = Math.round(Math.min(w * (compact ? .44 : .415), band * 2.45 * aspect) * scale);
    const height = Math.round(width / aspect);
    const x = Math.round(w * .18 + (rise - 1) * w * .11 + push * 3);
    const visible = Math.min(band * 1.57, height * .9);
    const y = Math.round(band * .5 - rise * visible - recoil * 7 - push * 3);
    ctx.save();
    ctx.translate(x, y);
    ctx.transform(-1, slope, 0, 1, 0, 0);
    const stamp = (art: HTMLCanvasElement, dx: number, dy: number) => ctx.drawImage(art, -Math.round(width / 2) + dx, dy, width, height);
    stamp(ink, 6, 3);
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) stamp(glint, dx, dy);
    stamp(image, 0, 0);
    ctx.globalAlpha = 1 - phase(t, timing.cry, 90);
    stamp(glint, 0, 0);
    ctx.restore();
  }

  function sparks(t: number) {
    for (let i = 0; i < 33; i++) {
      const age = ((t - timing.pop - i * 16) % 760) / 760;
      if (age <= 0) continue;
      const x = w * (noise(i + 12) * .5 + .1 + age * .26);
      const y = (i % 3 ? -1 : 1) * band * (.4 + age * (.25 + noise(i) * .74));
      const size = Math.ceil((i % 7 ? 2 : 7) * Math.sin(age * Math.PI));
      if (size > 2) star(ctx, x, y, size, colors[5]);
      else {
        ctx.fillStyle = colors[i % 2 ? 4 : 5];
        ctx.fillRect(Math.round(x), Math.round(y), size * 2, size);
      }
    }
  }

  function draw(ms: number) {
    ctx.clearRect(0, 0, w, h);
    if (ms <= 0 || ms >= timing.end) return;
    const release = phase(ms, timing.hold, timing.end - timing.hold);
    const shake = Math.sin((ms - timing.cry) * .127) * (1 - phase(ms, timing.cry, 160));
    const kick = ms < timing.cry ? 0 : Math.round(shake * 3);
    ctx.save();
    ctx.globalAlpha = .69 * out(ms / 155) * (1 - release);
    ctx.fillStyle = '#0d071f';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    if (!ally) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    ctx.transform(1, slope, 0, 1, 0, center - slope * w / 2 + kick);
    const front = Math.round((1 - (1 - phase(ms, 0, timing.reveal)) ** 2) * (w + 60));
    const tail = Math.round(release ** 2 * (w + 60));
    // Individual horizontal strips carve a ragged advancing edge into a fixed scene.
    ctx.beginPath();
    for (let y = -h; y < h; y += 4) {
      const offset = Math.round(noise(y) * 35 + (y / band) * 12);
      ctx.rect(tail - offset - 9, y, front - tail, 4);
    }
    ctx.clip();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, -band / 2, w, band);
    ctx.clip();
    panel(ms);
    ctx.restore();
    frameEdge(ms, -1);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, -h, w, h + band / 2);
    ctx.clip();
    portrait(ms);
    ctx.restore();
    frameEdge(ms, 1);
    if (ms > timing.name) {
      const pop = phase(ms, timing.name, 160);
      const scale = 1 + .22 * (1 - out(pop));
      ctx.save();
      ctx.translate(titleX, 0);
      ctx.scale(ally ? scale : -scale, scale);
      ctx.globalAlpha = out(pop);
      ctx.drawImage(title, -Math.round(title.width / 2), -Math.round(title.height / 2));
      ctx.restore();
    }
    sparks(ms);
    ctx.fillStyle = colors[5];
    for (let y = -band / 2; y < band / 2; y += 4) {
      const cut = Math.round(noise(Math.floor(y / 4) * 4) * 35 + y / band * 12);
      if (ms < timing.reveal) ctx.fillRect(front - cut - 21, y, 16, 4);
      if (release > 0) ctx.fillRect(tail - cut - 10, y, 9, 4);
    }
    ctx.restore();
  }
  resize();
  return { resize, draw };
}
