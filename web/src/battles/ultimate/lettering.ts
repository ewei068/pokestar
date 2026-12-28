// A nine-row arcade alphabet. Each hex pair is a row of pixels.
// The short diagonal corners and split terminals stay visible at phone scale.
const glyphs: Record<string, string> = {
  A: '1e 3f 33 33 3f 3f 33 33 33',
  B: '3e 3f 33 33 3e 33 33 3f 3e',
  C: '1f 3f 30 30 30 30 30 3f 1f',
  D: '3e 3f 33 33 33 33 33 3f 3e',
  E: '3f 3f 30 30 3e 30 30 3f 3f',
  F: '3f 3f 30 30 3e 30 30 30 30',
  G: '1f 3f 30 30 37 33 33 3f 1e',
  H: '33 33 33 33 3f 33 33 33 33',
  I: '3c 3c 18 18 18 18 18 3c 3c',
  J: '0f 0f 03 03 03 03 33 3f 1e',
  K: '33 33 36 3c 38 3c 36 33 33',
  L: '30 30 30 30 30 30 30 3f 3f',
  M: 'c3 e7 ff ff db db c3 c3 c3',
  N: '33 3b 3b 3f 3f 37 37 33 33',
  O: '1e 3f 33 33 33 33 33 3f 1e',
  P: '3e 3f 33 33 3f 3e 30 30 30',
  Q: '7c fe c6 c6 c6 d6 dc fe 77',
  R: '3e 3f 33 33 3e 3c 36 33 33',
  S: '1f 3f 30 38 1e 07 03 3f 3e',
  T: '3f 3f 0c 0c 0c 0c 0c 0c 0c',
  U: '33 33 33 33 33 33 33 3f 1e',
  V: '33 33 33 33 33 33 1e 1e 0c',
  W: 'c3 c3 c3 c3 db db ff e7 c3',
  X: '33 33 1e 1e 0c 1e 1e 33 33',
  Y: '33 33 33 1e 1e 0c 0c 0c 0c',
  Z: '3f 3f 03 06 0c 18 30 3f 3f',
  '0': '1e 3f 33 33 33 33 33 3f 1e',
  '1': '0c 1c 3c 0c 0c 0c 0c 3f 3f',
  '-': '00 00 00 00 3f 3f 00 00 00',
  ',': '00 00 00 00 00 00 03 03 06',
  '!': '03 03 03 03 03 03 00 03 03',
  '?': '1e 3f 33 03 06 0c 00 0c 0c',
};

const renderWord = (word: string, accent: string, small: boolean) => {
  const ink = document.createElement('canvas');
  const tracking = small ? 3 : 1;
  const widths: Record<string, number> = { ' ': 3, I: 4, M: 8, Q: 8, W: 8, ',': 2, '!': 2 };
  const advance = (letter: string) => (widths[letter] || 6) + tracking;
  ink.width = [...word].reduce((width, letter) => width + advance(letter), 0) - tracking;
  ink.height = 9;
  const ctx = ink.getContext('2d')!;
  let pen = 0;
  for (const letter of word) {
    if (letter !== ' ') {
      (glyphs[letter] || glyphs['?']).split(' ').forEach((row, y) => {
        ctx.fillStyle = small ? accent : y < 6 ? '#fffff6' : y < 8 ? '#ffefd3' : accent;
        const highBit = widths[letter] === 8 ? 128 : 32;
        for (let x = 0; x < (widths[letter] || 6); x++) {
          if (parseInt(row, 16) & (highBit >> x)) ctx.fillRect(pen + x, y, 1, 1);
        }
      });
    }
    pen += advance(letter);
  }
  return ink;
};

export function lettering(name: string, palette: string[], compact: boolean) {
  const parts = name.trim().split(/\s+/);
  const words = [name];
  if (compact || name.length > 19) {
    // Keep long names on two lines, balancing the words without breaking a number.
    for (let i = 1; i < parts.length; i++) {
      const left = parts.slice(0, i).join(' ');
      const right = parts.slice(i).join(' ');
      if (Math.max(left.length, right.length) < Math.max(...words.map(line => line.length))) {
        words.splice(0, words.length, left, right);
      }
    }
  }
  const title = words.map(word => renderWord(word.toUpperCase(), palette[5], false));
  const label = renderWord('ULTIMATE', palette[5], true);
  return (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    const fit = Math.min(width / Math.max(...title.map(line => line.width)),
      height * (words.length > 1 ? .265 : .405) / 9);
    const lineHeight = Math.round(9 * fit);
    const labelHeight = Math.max(7, Math.round(height * (compact ? .115 : .104)));
    const labelWidth = Math.round(label.width * labelHeight / 9);
    const leading = Math.round(lineHeight * 1.18);
    const titleTop = Math.round((labelHeight * 1.6 - lineHeight - (title.length - 1) * leading) / 2);
    const labelTop = titleTop - Math.round(labelHeight * 1.9);
    const labelLeft = Math.round(-labelWidth / 2);
    ctx.save();
    ctx.transform(1, 0, -.19, 1, 0, 0);
    const outline = (art: HTMLCanvasElement, x: number, y: number, w: number, h: number, edge: number, shadow: boolean) => {
      const layer = document.createElement('canvas');
      layer.width = w + edge * 4;
      layer.height = h + edge * 5;
      const brush = layer.getContext('2d')!;
      brush.imageSmoothingEnabled = false;
      for (const dx of [-edge, 0, edge]) {
        for (const dy of [-edge, 0, edge, edge * 2]) {
          brush.drawImage(art, 2 * edge + dx, 2 * edge + dy, w, h);
        }
      }
      brush.globalCompositeOperation = 'source-in';
      brush.fillStyle = palette[0];
      brush.fillRect(0, 0, layer.width, layer.height);
      brush.globalCompositeOperation = 'source-over';
      if (shadow) {
        brush.drawImage(art, 2 * edge, 3 * edge, w, h);
        brush.globalCompositeOperation = 'source-atop';
        brush.fillStyle = palette[2] + '99';
        brush.fillRect(0, 0, layer.width, layer.height);
        brush.globalCompositeOperation = 'source-over';
      }
      brush.drawImage(art, 2 * edge, 2 * edge, w, h);
      ctx.drawImage(layer, x - 2 * edge, y - 2 * edge);
    };
    const offset = Math.round(labelHeight * .7);
    ctx.fillStyle = palette[4];
    for (const side of [-1, 1]) {
      const x = side * (labelWidth / 2 + offset);
      ctx.fillRect(x, labelTop + labelHeight * .46, side * width * .106, 1);
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(x + side * (i * 3 + width * .11), labelTop + 1, side * 2, labelHeight - 2);
      }
    }
    outline(label, labelLeft, labelTop, labelWidth, labelHeight, 1, false);
    title.forEach((art, index) => {
      const w = Math.round(art.width * fit);
      outline(art, -Math.round(w / 2), titleTop + index * leading, w, lineHeight,
        Math.max(1, Math.round(lineHeight * .085)), true);
    });
    ctx.restore();
  };
}
