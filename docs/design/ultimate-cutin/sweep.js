import { timing } from './cutin';

// Original mono SFX. The rising filtered noise cuts out into a short low hit.
// A WAV blob lets the study use the battle player's scheduling and mute path.
function sweep() {
  const rate = 44100;
  const length = Math.floor(rate * .59);
  const wav = new ArrayBuffer(44 + length * 2);
  const data = new DataView(wav);
  const label = (at, value) => [...value].forEach((ch, i) => data.setUint8(at + i, ch.charCodeAt(0)));
  label(0, 'RIFF');
  data.setUint32(4, 36 + length * 2, true);
  label(8, 'WAVEfmt ');
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, 1, true);
  data.setUint32(24, rate, true);
  data.setUint32(28, rate * 2, true);
  data.setUint16(32, 2, true);
  data.setUint16(34, 16, true);
  label(36, 'data');
  data.setUint32(40, length * 2, true);
  let seed = 146, low = 0, high = 0, sweepPhase = 0, hitPhase = 0;
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    seed = Math.imul(1664525, seed) + 1013904223 >>> 0;
    const noise = seed / 2147483648 - 1;
    const fraction = Math.min(1, t / (timing.cry / 1000));
    const filter = .025 + .49 * fraction ** 3;
    high += filter * (noise - high);
    low += filter * .23 * (high - low);
    sweepPhase += 2 * Math.PI * (100 + 560 * fraction ** 2) / rate;
    const rush = ((high - low) * 1.1 + .13 * Math.sin(sweepPhase)) * Math.sin(Math.PI * fraction ** 1.7);
    const hit = Math.max(0, t - timing.cry / 1000 + .02);
    hitPhase += 2 * Math.PI * (65 + 142 * Math.exp(-hit * 43)) / rate;
    const punch = (Math.sin(hitPhase) * .72 + noise * .35 * Math.exp(-hit * 75))
      * Math.min(1, hit * 360) * Math.exp(-hit * 15);
    data.setInt16(44 + i * 2, Math.tanh(rush + punch) * 30000, true);
  }
  return URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
}

export const reveal = { src: sweep(), gain: .64, offsetSeconds: 0, delayMs: 0 };
