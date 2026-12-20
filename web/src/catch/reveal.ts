// All three effects share a landing, impact and afterglow clock in seconds.
export const revealVariants = ["Eclipse", "Storm", "Prism"] as const;
export type RevealVariant = typeof revealVariants[number];
export const randomReveal = () => revealVariants[Math.floor(Math.random() * revealVariants.length)];

const tau = Math.PI * 2;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const out = (x: number) => 1 - (1 - clamp(x)) ** 3;
const seed = (i: number) => {
  const n = Math.sin(i * 713.7 + 31) * 43758;
  return n - Math.floor(n);
};

export function celebrate(canvas: HTMLCanvasElement, variant: RevealVariant, shiny: boolean, done: () => void) {
  const context = canvas.getContext("2d");
  if (!context) { const timer = setTimeout(done, 0); return () => clearTimeout(timer); }
  const c = context;
  const colors = shiny
    ? ["#a2fff7", "#59ccff", "#c69aff", "#ff99de", "#fffbd0"]
    : ["#fff3a4", "#ffbd37", "#ff7131", "#ffe49d", "#fff"];
  const main = colors[1],
    hot = colors[0];
  const start = performance.now();
  let frame: number;
  function glow(x: number, y: number, r: number, color: string, opacity: number) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color + "00");
    c.globalAlpha = opacity;
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function line(points: number[][], color: string, width: number, alpha: number, fill = false) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.globalAlpha = alpha;
    c.lineWidth = width;
    if (fill) {
      c.fillStyle = color;
      c.fill();
    } else {
      c.strokeStyle = color;
      c.stroke();
    }
  }
  function circle(r: number, width: number, color: string, alpha: number) {
    c.globalAlpha = alpha;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.stroke();
  }
  function star(x: number, y: number, r: number, color: string, a: number) {
    line(
      [
        [x, y - r],
        [x + r * 0.16, y - r * 0.16],
        [x + r * 0.72, y],
        [x + r * 0.16, y + r * 0.16],
        [x, y + r],
        [x - r * 0.16, y + r * 0.16],
        [x - r * 0.72, y],
        [x - r * 0.16, y - r * 0.16],
      ],
      color,
      1,
      a,
      true,
    );
  }
  function eclipse(t: number, p: number) {
    const r = 128 - 95 * out(t / 0.95) + 83 * out(p / 0.5);
    glow(0, 0, r * 1.65, main, 0.85);
    c.save();
    c.rotate(-0.32);
    for (let i = 0; i < 75; i++) {
      const a = i * 2.4 + t * (0.8 + seed(i) * 1.4),
        d = r * (1.1 + seed(i + 18) * 1.9);
      c.beginPath();
      c.ellipse(0, 0, d, d * 0.21, 0, a, a + 0.15 + seed(i) * 0.65);
      c.strokeStyle = colors[i % 5];
      c.lineWidth = seed(i) * 2 + 0.5;
      c.globalAlpha = 0.72;
      c.stroke();
    }
    c.restore();
    c.globalAlpha = 1;
    c.fillStyle = "#09071a";
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.fill();
    circle(r, 5, main, 0.55);
    circle(r, 1.8, "#ffffff", 1);
    const angle = -t * 4.5;
    glow(Math.cos(angle) * r, Math.sin(angle) * r, 42, hot, 1);
    for (let i = 0; i < 96; i++) {
      c.save();
      c.rotate((i * tau) / 96 + t * 0.17);
      const h = (i % 8 === 0 ? 42 : 8) + seed(i) * 10;
      line(
        [
          [0, r + 7],
          [0, r + 7 + h],
        ],
        hot,
        i % 8 === 0 ? 2 : 1,
        0.65,
      );
      c.restore();
    }
  }
  function storm(t: number, p: number) {
    const tick = Math.floor(t * 6);
    for (let i = 0; i < 6; i++) {
      c.save();
      c.rotate((i * tau) / 6 + t * 0.35);
      const length = p < 0 ? 350 : 160;
      const bolt = [[0, 0]];
      for (let k = 1; k < 18; k++) {
        const y = (k * length) / 17,
          x = (seed(tick * 100 + i * 22 + k) - 0.5) * Math.min(y, 66);
        bolt.push([x, y]);
        if (k % 5 === 0)
          line(
            [
              [x, y],
              [x + 20, y + 7],
              [x + 17, y + 20],
              [x + 60, y + 46],
            ],
            main,
            1,
            0.75,
          );
      }
      const alpha = p < 0 ? 0.45 + t * 0.45 : 0.3;
      line(bolt, main, 8, alpha * 0.35);
      line(bolt, hot, 2, alpha);
      c.restore();
    }
    if (p > -0.14 && p < 0.68) {
      const bolt = [
        [0, -650],
        [38, -274],
        [-23, -165],
        [18, -183],
        [0, 0],
      ];
      for (const [w, a, col] of [
        [105, 0.14, main],
        [43, 0.5, main],
        [15, 1, "#fff"],
      ])
        line(bolt, String(col), Number(w), Number(a) * clamp(1 - p * 1.55));
    }
    for (let i = 0; i < 3; i++) {
      c.save();
      c.translate(0, 110);
      c.scale(1, 0.17);
      circle(80 + ((t * 150 + i * 70) % 210), 6, main, 0.76);
      c.restore();
    }
  }
  function prism(t: number, p: number) {
    for (let i = 0; i < 12; i++) {
      c.save();
      c.rotate((tau * i) / 12 + t * 0.24);
      const r = 35 + out(p / 0.7) * 104 + Math.cos(t * 5 + i) * 8;
      c.translate(0, -r);
      c.rotate(Math.sin(i + t * 2) * 0.18);
      const h = 80 + seed(i) * 70,
        w = 24 + seed(i) * 20;
      const a = [0, -h],
        b = [w, -h * 0.35],
        d = [-w, -h * 0.35],
        e = [0, 0],
        m = [-w * 0.25, -h * 0.48];
      const palette = shiny
        ? colors
        : ["#ff905b", "#ffe272", "#fff4ce", "#bd79ff", "#ff649a"];
      for (const [j, pts] of [[a, b, m], [m, b, e], [e, d, m], [m, d, a]].entries()) {
        line(
          pts,
          palette[(i + j) % 5],
          1,
          0.38 + 0.24 * Math.sin(i + t * 3 + j),
          true,
        );
      }
      line([a, b, e, d, a], hot, 1, 0.7);
      star(0, -h, 7 + 5 * Math.sin(t * 6 + i), "#fff", 0.92);
      c.restore();
    }
  }
  function draw(now: number) {
    const t = (now - start) / 1000,
      p = t - 0.95;
    if (t >= 3.55) {
      done();
      return;
    }
    const w = innerWidth,
      h = innerHeight,
      dpr = Math.min(devicePixelRatio, 1.5);
    if (
      canvas.width !== Math.floor(w * dpr) ||
      canvas.height !== Math.floor(h * dpr)
    ) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const scale = Math.min(w / 440, h / 580, 1.48);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, w, h);
    c.globalAlpha = 0.94 * out(t / 0.5);
    c.fillStyle = "#08061b";
    c.fillRect(0, 0, w, h);
    c.translate(w / 2, h * 0.44);
    c.scale(scale, scale);
    glow(0, 0, 490, shiny ? "#422485" : "#642041", 0.65);
    ({ Eclipse: eclipse, Storm: storm, Prism: prism })[variant](t, p);
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 170; i++) {
      const angle = i * 2.39996,
        speed = seed(i + 40),
        depth = seed(i);
      const r =
        p < 0
          ? 30 + ((depth + -p * 0.9) % 1) * 620
          : 28 + (145 + speed * 720) * out(p / (0.6 + depth * 2));
      c.save();
      c.rotate(angle + (p < 0 ? p * 0.6 : p * 0.07));
      const len =
        p < 0 ? 4 + speed * 44 : 2 + speed * 160 * (1 - out(p / 0.95));
      line(
        [
          [0, r],
          [0, r + len],
        ],
        colors[i % 5],
        1 + speed * 2,
        0.25 + depth * 0.53,
      );
      if (i % 4 === 0)
        star(
          0,
          r,
          (5 + speed * 12) * (0.65 + 0.35 * Math.cos(t * 6 + i)),
          hot,
          0.95,
        );
      c.restore();
    }
    if (p >= 0) {
      glow(0, 0, 510, hot, 0.95 * (1 - out(p / 0.72)));
      glow(0, 0, 168, main, 0.48);
      for (let i = 0; i < 2; i++) {
        const v = clamp((p - i * 0.11) / 0.9);
        circle(50 + 420 * out(v), 9 * (1 - v) + 0.2, hot, 1 - v);
      }
      for (let i = 0; i < 46; i++) {
        const a = i * 2.4,
          velocity = 150 + seed(i) * 310;
        const x = Math.cos(a) * velocity * p,
          y = Math.sin(a) * velocity * p - 180 * p + 140 * p * p;
        c.save();
        c.translate(x, y);
        c.rotate(p * 6 + i);
        if (shiny) star(0, 0, 12, colors[i % 5], 0.9);
        else
          line(
            [
              [-4, -8],
              [5, 0],
              [-2, 14],
            ],
            colors[i % 5],
            1,
            0.83,
            true,
          );
        c.restore();
      }
    }
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}

// Short pitched rise, low impact and a staggered chord. No recorded samples.
export function playCue(audio: AudioContext, volume: number, variant: RevealVariant | null, shiny: boolean) {
  const master = audio.createGain();
  master.gain.value = volume * 0.45;
  master.connect(audio.destination);
  function note(start: number, hz: number, end: number, duration: number, volume: number, type: OscillatorType = "sine") {
    const voice = audio.createOscillator(),
      gain = audio.createGain();
    const at = audio.currentTime + start;
    voice.type = type;
    voice.frequency.setValueAtTime(hz, at);
    voice.frequency.exponentialRampToValueAtTime(end, at + duration);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    voice.connect(gain);
    gain.connect(master);
    voice.start(at);
    voice.stop(at + duration);
  }
  if (variant) {
    const root = shiny ? 523.25 : 392;
    note(0, 130, 55, 0.86, 0.34);
    for (let i = 0; i < 6; i++)
      note(
        0.1 + i * 0.137,
        root * 0.5 * 2 ** (i / 5),
        root * 2,
        0.36,
        0.074,
        "triangle",
      );
    note(0.95, 196, 42, 0.85, 0.57);
    if (variant === "Storm") note(1, 110, 32, 0.55, 0.23, "triangle");
    const chord =
      variant === "Prism" ? [1, 1.25, 1.5, 2, 2.5, 3] : [0.5, 1, 1.5, 2, 2.5];
    chord.forEach((v, i) =>
      note(
        0.95 + i * 0.068,
        root * v,
        root * v,
        1.75,
        0.23 / (1 + i * 0.28),
        i < 2 ? "triangle" : "sine",
      ),
    );
    if (shiny)
      for (let i = 0; i < 5; i++)
        note(
          1.52 + i * 0.106,
          root * [3, 2, 2.5, 3, 4][i],
          root * 4,
          0.53,
          0.063,
        );
  } else note(0, 660, 660, 0.6, 0.18);
  return () => {
    master.gain.setTargetAtTime(0, audio.currentTime, 0.008);
    setTimeout(() => master.disconnect(), 45);
  };
}
