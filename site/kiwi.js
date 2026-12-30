// The one thing on the page: a kiwi slice, lit from behind, made of about
// thirty thousand cells. Scrolling moves the same cells into a screen, an
// automation and a set of connected systems, and back into the slice.
// Plain WebGL2, no libraries. Each cell is one instanced quad; the GPU moves it
// between two shapes, so the CPU does almost nothing per frame.
(() => {
  const canvas = document.getElementById("kiwi");
  const still = () => document.body.classList.add("still");
  if (!canvas) return;
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return still();

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2;

  // A fixed seed, so the slice is the same fruit on every visit.
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const jit = (a) => (rnd() - 0.5) * a;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const tone = (stops, v) => {
    let i = 0;
    while (i < stops.length - 2 && v > stops[i + 1][0]) i++;
    const [a, ca] = stops[i];
    const [b, cb] = stops[i + 1];
    const t = clamp((v - a) / (b - a));
    return ca.map((c, k) => mix(c, cb[k], t));
  };

  // ---------------------------------------------------------------- the slice
  // Units: the fruit's radius is 1. It is a little wider than tall.
  const SQUASH = 0.93;
  const FLESH = [
    [0.18, hex("#e9eeb0")],
    [0.3, hex("#b9d64a")],
    [0.45, hex("#8cbf1f")],
    [0.68, hex("#76ad14")],
    [0.84, hex("#4f8a0c")],
    [0.93, hex("#7ea51c")],
  ];
  // Smooth noise around the circle, for the pale streaks that run outward.
  const wheel = (n) => {
    const v = Array.from({ length: n }, rnd);
    return (a) => {
      const x = ((((a / TAU) % 1) + 1) % 1) * n;
      const i = Math.floor(x);
      return mix(v[i % n], v[(i + 1) % n], smooth(0, 1, x - i));
    };
  };

  function slice() {
    const cells = [];
    const seeds = [];
    const streak = wheel(120);
    const fine = wheel(340);
    const lobe = wheel(11);
    const bulge = wheel(7);
    const put = (list, r, a, w, h, color, alpha, extra = {}) => {
      const grown = r * (1 + (bulge(a) - 0.5) * 0.045 * smooth(0.4, 0.95, r));
      list.push({
        x: Math.cos(a) * grown,
        y: Math.sin(a) * grown * SQUASH,
        w,
        h,
        angle: Math.atan2(Math.sin(a) * SQUASH, Math.cos(a)),
        square: 0,
        color,
        alpha,
        r,
        ...extra,
      });
    };

    // Flesh: long cells that point away from the core.
    for (let r = 0.19; r < 0.935; r += 0.0112) {
      const n = Math.floor((TAU * r) / 0.0135);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + jit(0.03);
        const rr = r + jit(0.014);
        let c = tone(FLESH, rr + (lobe(a) - 0.5) * 0.07);
        const pale = Math.max(0, streak(a + rr * 0.11) - 0.56) * 2.4 * (1 - smooth(0.55, 0.92, rr));
        const dark = Math.max(0, 0.42 - fine(a)) * 1.1 * smooth(0.45, 0.8, rr);
        c = c.map((v, k) => clamp(mix(v, [0.93, 0.95, 0.66][k], pale) * (1 - dark * 0.45) * (0.86 + rnd() * 0.3)));
        put(cells, rr, a, 0.024 + rnd() * 0.022, 0.0085 + rnd() * 0.006, c, 0.8);
      }
    }
    // Core: small round ivory cells.
    for (let i = 0; i < 2600; i++) {
      const r = Math.sqrt(rnd()) * 0.2;
      const a = rnd() * TAU;
      const k = r / 0.2;
      const c = tone([[0, hex("#cfcea2")], [0.55, hex("#ebe8c8")], [1, hex("#d6dd95")]], k);
      const d = 0.008 + rnd() * 0.008;
      const list = cells;
      put(list, r * (1.1 - 0.08 * Math.abs(Math.sin(a))), a, d * 1.25, d, c.map((v) => v * (0.88 + rnd() * 0.16)), 0.85);
    }
    // Rays: pale fibres from the core into the flesh, between the seeds.
    const RAYS = 34;
    for (let j = 0; j < RAYS; j++) {
      const a0 = (j / RAYS) * TAU + jit(0.08);
      const end = 0.46 + rnd() * 0.2;
      const bend = jit(0.12);
      for (let r = 0.17; r < end; r += 0.008) {
        const k = (r - 0.17) / (end - 0.17);
        for (let m = 0; m < 2; m++) {
          const a = a0 + bend * k * k + jit(0.018 * (1 - k) + 0.008);
          put(cells, r + jit(0.008), a, 0.032, 0.009 * (1 - k * 0.6), hex("#eef2bd"), 0.7 * (1 - k * 0.7));
        }
      }
    }
    // Seeds, two to a gap between rays, each in a pale pocket.
    for (let j = 0; j < RAYS; j++) {
      const gap = ((j + 0.5) / RAYS) * TAU + jit(0.05);
      const count = rnd() < 0.55 ? 2 : 3;
      const lift = jit(0.05);
      for (let k = 0; k < count; k++) {
        const r = 0.34 + lift + k * 0.054 + jit(0.034);
        const a = gap + (k % 2 ? 0.032 : -0.032) + jit(0.05);
        const size = 0.78 + rnd() * 0.42;
        put(cells, r, a, 0.064 * size, 0.04 * size, hex("#cfe270"), 0.42);
        put(seeds, r, a, 0.044 * size, 0.0238 * size, hex("#100c04"), 1, { seed: 1 });
        put(seeds, r + 0.008, a - 0.012, 0.012, 0.0042, hex("#8a7448"), 0.9, { seed: 1 });
      }
    }
    // The pale edge under the skin, the skin, and its hairs.
    for (let i = 0; i < 1500; i++) {
      const a = (i / 1500) * TAU;
      put(cells, 0.942 + jit(0.012), a, 0.02, 0.012, hex("#c3d665"), 0.75);
    }
    for (let i = 0; i < 2400; i++) {
      const a = (i / 2400) * TAU + jit(0.004);
      const c = tone([[0, hex("#5b4514")], [0.5, hex("#8a6a2a")], [1, hex("#a8863f")]], rnd());
      put(cells, 0.974 + jit(0.026), a, 0.018, 0.014, c, 0.95);
    }
    for (let i = 0; i < 1100; i++) {
      const a = rnd() * TAU;
      const len = 0.02 + rnd() * 0.038;
      put(cells, 0.99 + len * 0.5, a + jit(0.01), len, 0.0016, hex("#c9a86a"), 0.28 + rnd() * 0.3);
    }
    // Draw order: flesh first, then seeds on top. Seeds are the last N cells.
    return { cells: cells.concat(seeds), seeds: seeds.length };
  }

  // ----------------------------------------------------------------- drawings
  // The other shapes are drawn from the same cells, snapped to a fine grid:
  // round and irregular as fruit, square and exact as software.
  const G = 0.0165;
  const INK = hex("#e6e8dc");
  const DIM = hex("#5d6152");
  const LIME = hex("#a9d52f");
  const DEEP = hex("#4c7d10");
  const PALE = hex("#e8f0a8");

  function pen() {
    const dots = [];
    const accents = [];
    const dot = (x, y, color, alpha = 1, size = G * 0.8, extra = {}) =>
      dots.push({ x, y, w: size, h: size, angle: 0, square: 1, color, alpha, ...extra });
    const inside = (x, y, x0, y0, x1, y1, r) => {
      const dx = Math.max(x0 + r - x, 0, x - (x1 - r));
      const dy = Math.max(y0 + r - y, 0, y - (y1 - r));
      return x >= x0 && x <= x1 && y >= y0 && y <= y1 && dx * dx + dy * dy <= r * r;
    };
    // A filled rounded rectangle.
    const fill = (x0, y0, x1, y1, color, alpha = 1, r = 0.02, g = G) => {
      for (let x = x0 + g / 2; x < x1; x += g)
        for (let y = y0 + g / 2; y < y1; y += g)
          if (inside(x, y, x0, y0, x1, y1, r)) dot(x, y, color, alpha, g * 0.82);
    };
    const line = (ax, ay, bx, by, color, alpha = 1, step = G, size = G * 0.8) => {
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
      for (let i = 0; i <= n; i++) dot(mix(ax, bx, i / n), mix(ay, by, i / n), color, alpha, size);
    };
    const arc = (cx, cy, r, a0, a1, color, alpha = 1, size = G * 0.8) => {
      const n = Math.max(2, Math.round((Math.abs(a1 - a0) * r) / G));
      for (let i = 0; i <= n; i++) {
        const a = mix(a0, a1, i / n);
        dot(cx + Math.cos(a) * r, cy + Math.sin(a) * r, color, alpha, size);
      }
    };
    // A rounded rectangle's outline, optionally turned about its centre.
    const frame = (x0, y0, x1, y1, color, r = 0.06, alpha = 1, turn = 0) => {
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      const from = dots.length;
      line(x0 + r, y0, x1 - r, y0, color, alpha);
      line(x0 + r, y1, x1 - r, y1, color, alpha);
      line(x0, y0 + r, x0, y1 - r, color, alpha);
      line(x1, y0 + r, x1, y1 - r, color, alpha);
      arc(x1 - r, y1 - r, r, 0, TAU / 4, color, alpha);
      arc(x0 + r, y1 - r, r, TAU / 4, TAU / 2, color, alpha);
      arc(x0 + r, y0 + r, r, TAU / 2, (TAU * 3) / 4, color, alpha);
      arc(x1 - r, y0 + r, r, (TAU * 3) / 4, TAU, color, alpha);
      if (turn)
        for (const d of dots.slice(from)) {
          const dx = d.x - cx;
          const dy = d.y - cy;
          d.x = cx + dx * Math.cos(turn) - dy * Math.sin(turn);
          d.y = cy + dx * Math.sin(turn) + dy * Math.cos(turn);
        }
    };
    // Something that travels a curve for as long as the shape is on screen.
    const travel = (p0, p1, p2, count, speed, color, size, offset = 0) => {
      for (let i = 0; i < count; i++)
        accents.push({
          x: 0,
          y: 0,
          w: size,
          h: size,
          angle: 0,
          square: 0.35,
          color,
          alpha: 1,
          speed,
          phase: (i / count + offset) % 1,
          flow: [...p0, ...p1, ...p2],
        });
    };
    return { dots, accents, dot, fill, line, arc, frame, travel };
  }

  // A browser window with a phone in front of it.
  function screens() {
    const p = pen();
    const phone = { x0: 0.5, y0: -0.86, x1: 1.12, y1: 0.36 };
    p.frame(-1.22, -0.68, 0.82, 0.74, INK, 0.08);
    p.line(-1.22, 0.55, 0.82, 0.55, DIM);
    for (let i = 0; i < 3; i++) p.fill(-1.13 + i * 0.085, 0.62, -1.08 + i * 0.085, 0.67, DIM, 1, 0.024);
    p.fill(-0.55, 0.615, 0.12, 0.675, DIM, 0.55, 0.03);
    // Sidebar.
    p.line(-0.78, -0.68, -0.78, 0.55, DIM, 0.8);
    p.fill(-1.13, 0.36, -0.87, 0.43, LIME, 1, 0.03);
    for (let i = 0; i < 5; i++) p.fill(-1.13, 0.22 - i * 0.14, -0.9 - (i % 3) * 0.04, 0.27 - i * 0.14, DIM, 0.9);
    // A chart that rises, and a table under it.
    p.fill(-0.66, 0.37, -0.18, 0.44, INK, 1, 0.025);
    const bars = [0.14, 0.22, 0.19, 0.31, 0.27, 0.4, 0.47];
    bars.forEach((h, i) => p.fill(-0.66 + i * 0.15, -0.22, -0.56 + i * 0.15, -0.22 + h, i === 6 ? LIME : DEEP, 1, 0.02));
    for (let i = 0; i < 3; i++) {
      const y = -0.34 - i * 0.11;
      p.line(-0.66, y, 0.4, y, DIM, 0.55);
      p.fill(-0.66, y - 0.075, -0.4 + (i % 2) * 0.06, y - 0.035, DIM, 0.8);
    }
    // The window stops where the phone starts.
    for (let i = p.dots.length - 1; i >= 0; i--) {
      const d = p.dots[i];
      if (d.x > phone.x0 - 0.05 && d.y < phone.y1 + 0.05) p.dots.splice(i, 1);
    }
    p.frame(phone.x0, phone.y0, phone.x1, phone.y1, INK, 0.11);
    p.fill(0.71, 0.27, 0.91, 0.31, DIM, 1, 0.02);
    p.fill(0.58, 0.11, 0.9, 0.17, INK, 1, 0.02);
    for (let i = 0; i < 3; i++) {
      const y = -0.08 - i * 0.18;
      p.fill(0.58, y - 0.03, 0.67, y + 0.06, DEEP, 1, 0.045);
      p.fill(0.71, y + 0.025, 1.03, y + 0.055, INK, 0.75);
      p.fill(0.71, y - 0.025, 0.95, y + 0.005, DIM, 0.9);
    }
    p.fill(0.58, -0.76, 1.04, -0.64, LIME, 1, 0.06);
    // Work arriving on the chart, and the button being pressed.
    p.travel([-0.66, -0.22], [-0.16, 0.3], [0.33, 0.27], 9, 0.09, PALE, 0.026);
    return p;
  }

  // Loose papers go in, one small engine, finished rows come out.
  function automation() {
    const p = pen();
    const papers = [
      [-1.08, 0.5, 0.22],
      [-0.86, 0.02, -0.16],
      [-1.12, -0.48, 0.1],
    ];
    for (const [x, y, turn] of papers) {
      p.frame(x - 0.14, y - 0.18, x + 0.14, y + 0.18, INK, 0.03, 1, turn);
      for (let i = 0; i < 4; i++) {
        const yy = y + 0.085 - i * 0.055;
        const dx = -(yy - y) * Math.sin(turn);
        p.line(x - 0.085 + dx, yy - 0.085 * Math.sin(turn), x + (i === 3 ? 0.01 : 0.085) + dx, yy + 0.085 * Math.sin(turn), DIM);
      }
    }
    // The engine: a small slice of its own.
    p.arc(0, 0, 0.27, 0, TAU, LIME);
    p.arc(0, 0, 0.245, 0, TAU, DEEP);
    p.arc(0, 0, 0.07, 0, TAU, PALE);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      p.line(Math.cos(a) * 0.09, Math.sin(a) * 0.09, Math.cos(a) * 0.19, Math.sin(a) * 0.19, DEEP);
      p.fill(Math.cos(a) * 0.14 - 0.016, Math.sin(a) * 0.14 - 0.016, Math.cos(a) * 0.14 + 0.016, Math.sin(a) * 0.14 + 0.016, INK, 1, 0.016, 0.011);
    }
    // Finished, in order, each one ticked.
    for (let i = 0; i < 5; i++) {
      const y = 0.5 - i * 0.25;
      p.frame(0.66, y - 0.085, 1.28, y + 0.085, DIM, 0.05);
      p.line(0.74, y, 0.775, y - 0.035, LIME);
      p.line(0.775, y - 0.035, 0.84, y + 0.035, LIME);
      p.fill(0.91, y - 0.018, 1.18 - (i % 2) * 0.07, y + 0.018, INK, 0.85);
    }
    for (const [i, [x, y]] of papers.entries()) {
      const a = [x + 0.2, y];
      const c = [-0.45, y * 0.9];
      const b = [-0.29, y * 0.18];
      for (let k = 0; k <= 20; k++) {
        const t = k / 20;
        p.dot((1 - t) ** 2 * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1], DIM, 0.6, G * 0.5);
      }
      p.travel(a, c, b, 8, 0.2, PALE, 0.03, i * 0.04);
    }
    for (let i = 0; i < 5; i++) {
      const y = 0.5 - i * 0.25;
      const a = [0.29, y * 0.16];
      const c = [0.46, y];
      const b = [0.64, y];
      for (let k = 0; k <= 16; k++) {
        const t = k / 16;
        p.dot((1 - t) ** 2 * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1], DIM, 0.6, G * 0.5);
      }
      p.travel(a, c, b, 4, 0.24, LIME, 0.03, i * 0.05);
    }
    return p;
  }

  // Five tools around one shared record, data going both ways.
  function systems() {
    const p = pen();
    p.arc(0, 0, 0.25, 0, TAU, LIME);
    // The shared record: a database.
    for (const y of [0.09, 0, -0.09]) {
      for (let i = 0; i <= 40; i++) {
        const a = Math.PI + (i / 40) * Math.PI;
        p.dot(Math.cos(a) * 0.12, y + Math.sin(a) * 0.035, INK);
      }
    }
    for (let i = 0; i <= 40; i++) p.dot(Math.cos((i / 40) * TAU) * 0.12, 0.09 + Math.sin((i / 40) * TAU) * 0.035, INK);
    p.line(-0.12, 0.09, -0.12, -0.09, INK);
    p.line(0.12, 0.09, 0.12, -0.09, INK);

    const tools = [
      [-0.95, 0.56, "sheet"],
      [0.95, 0.56, "chat"],
      [-1.02, -0.38, "calendar"],
      [1.02, -0.38, "card"],
      [0, -0.82, "spark"],
    ];
    for (const [x, y, kind] of tools) {
      p.frame(x - 0.2, y - 0.17, x + 0.2, y + 0.17, DIM, 0.06);
      if (kind === "sheet") {
        for (let i = 0; i < 3; i++) p.line(x - 0.12, y + 0.07 - i * 0.07, x + 0.12, y + 0.07 - i * 0.07, INK);
        p.line(x - 0.04, y + 0.07, x - 0.04, y - 0.07, INK);
      } else if (kind === "chat") {
        p.frame(x - 0.12, y - 0.055, x + 0.12, y + 0.09, INK, 0.045);
        p.line(x - 0.06, y - 0.055, x - 0.09, y - 0.11, INK);
        for (let i = -1; i <= 1; i++) p.fill(x + i * 0.05 - 0.013, y + 0.005, x + i * 0.05 + 0.013, y + 0.031, LIME, 1, 0.013, 0.009);
      } else if (kind === "calendar") {
        p.frame(x - 0.11, y - 0.1, x + 0.11, y + 0.08, INK, 0.025);
        p.line(x - 0.11, y + 0.035, x + 0.11, y + 0.035, INK);
        for (let i = 0; i < 3; i++)
          for (let k = 0; k < 2; k++)
            p.fill(x - 0.07 + i * 0.055, y - 0.07 + k * 0.045, x - 0.042 + i * 0.055, y - 0.042 + k * 0.045, i === 2 && k === 1 ? LIME : DIM, 1, 0.004, 0.009);
      } else if (kind === "card") {
        p.frame(x - 0.13, y - 0.085, x + 0.13, y + 0.085, INK, 0.028);
        p.fill(x - 0.13, y + 0.015, x + 0.13, y + 0.05, INK, 0.7, 0.002, 0.012);
        p.fill(x - 0.085, y - 0.048, x - 0.015, y - 0.022, LIME, 1, 0.008, 0.009);
      } else {
        for (let i = 0; i <= 80; i++) {
          const a = (i / 80) * TAU;
          p.dot(x + Math.cos(a) ** 3 * 0.11, y + Math.sin(a) ** 3 * 0.11, LIME);
        }
      }
      const len = Math.hypot(x, y);
      const u = [x / len, y / len];
      const a = [u[0] * 0.28, u[1] * 0.28];
      const b = [x - u[0] * 0.25, y - u[1] * 0.23];
      const mid = [(a[0] + b[0]) / 2 - u[1] * 0.1, (a[1] + b[1]) / 2 + u[0] * 0.1];
      for (let k = 0; k <= 30; k++) {
        const t = k / 30;
        p.dot((1 - t) ** 2 * a[0] + 2 * t * (1 - t) * mid[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * mid[1] + t * t * b[1], DIM, 0.75, G * 0.55);
      }
      p.travel(a, mid, b, 5, 0.16, LIME, 0.028);
      p.travel(b, mid, a, 3, 0.12, PALE, 0.024, 0.13);
    }
    return p;
  }

  // ------------------------------------------------------------------- shapes
  // Every shape lists the same number of cells, 16 numbers each:
  // x y w h | angle square phase speed | r g b a | flow p0 p1 p2 (6) -> 4+4+4+6
  const STRIDE = 18;

  const fruit = slice();
  const N = fruit.cells.length;
  const FIRST_SEED = N - fruit.seeds;
  // Each cell's place in left-to-right order, so cells travel in a sweep.
  const order = [...Array(FIRST_SEED).keys()].sort((a, b) => fruit.cells[a].x - fruit.cells[b].x + (fruit.cells[a].y - fruit.cells[b].y) * 0.2);

  function pack(target, i, c) {
    const o = i * STRIDE;
    target.set([c.x, c.y, c.w, c.h, c.angle, c.square, c.phase || 0, c.speed || 0, ...c.color, c.alpha], o);
    if (c.flow) target.set(c.flow, o + 12);
  }

  function packSlice() {
    const data = new Float32Array(N * STRIDE);
    fruit.cells.forEach((c, i) => pack(data, i, c));
    return data;
  }

  function packDrawing({ dots, accents }) {
    const data = new Float32Array(N * STRIDE);
    dots.sort((a, b) => a.x - b.x + (a.y - b.y) * 0.2);
    const m = Math.min(dots.length, FIRST_SEED);
    // Spread the drawing's dots evenly over the cells; the rest fade into them.
    for (let k = 0; k < FIRST_SEED; k++) {
      const j = Math.floor((k * m) / FIRST_SEED);
      const first = k === 0 || Math.floor(((k - 1) * m) / FIRST_SEED) !== j;
      pack(data, order[k], first ? dots[j] : { ...dots[j], alpha: 0 });
    }
    // Seeds, which are drawn last, become the things that move.
    for (let k = 0; k < fruit.seeds; k++) {
      const a = accents[k];
      pack(data, FIRST_SEED + k, a || { ...dots[Math.floor(rnd() * m)], alpha: 0 });
    }
    // Any movers beyond the seeds borrow faded cells near the top of the stack.
    let spare = FIRST_SEED - 1;
    for (let k = fruit.seeds; k < accents.length; k++) {
      while (spare > 0 && data[spare * STRIDE + 11] > 0) spare--;
      pack(data, spare--, accents[k]);
    }
    return data;
  }

  const sliceData = packSlice();
  const shapes = [sliceData, packDrawing(screens()), packDrawing(automation()), packDrawing(systems()), sliceData];

  // ----------------------------------------------------------------------- GL
  const VERT = `#version 300 es
  precision highp float;
  layout(location=0) in vec2 corner;
  layout(location=1) in vec4 aPos;  layout(location=2) in vec4 aKind;
  layout(location=3) in vec4 aCol;  layout(location=4) in vec4 aFlow; layout(location=5) in vec2 aEnd;
  layout(location=6) in vec4 bPos;  layout(location=7) in vec4 bKind;
  layout(location=8) in vec4 bCol;  layout(location=9) in vec4 bFlow; layout(location=10) in vec2 bEnd;
  layout(location=11) in vec3 who;  // delay, random, radius in the slice
  uniform vec2 uRes;
  uniform vec3 uViewA, uViewB;      // centre x, centre y, pixels per unit
  uniform float uT, uTime, uIntro, uFruit, uTouch;
  uniform vec2 uPointer;            // screen pixels
  out vec2 vUv; out vec4 vColor; out float vSquare; out vec2 vHalf;

  struct Cell { vec2 p; vec2 size; float angle; float square; vec4 color; };

  Cell shape(vec4 pos, vec4 kind, vec4 col, vec4 flow, vec2 end, vec3 view) {
    vec2 p = pos.xy;
    float fade = 1.0;
    if (kind.w > 0.0) {
      float t = fract(kind.z + uTime * kind.w);
      p = mix(mix(flow.xy, flow.zw, t), mix(flow.zw, end, t), t);
      fade = smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.86, t);
    }
    vec2 screen = view.xy + vec2(p.x, -p.y) * view.z;
    return Cell(screen, pos.zw * view.z, -kind.x, kind.y, vec4(col.rgb, col.a * fade));
  }

  void main() {
    Cell a = shape(aPos, aKind, aCol, aFlow, aEnd, uViewA);
    Cell b = shape(bPos, bKind, bCol, bFlow, bEnd, uViewB);
    float t = clamp((uT - who.x * 0.4) / 0.6, 0.0, 1.0);
    t = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
    float arc = sin(t * 3.14159265);

    vec2 p = mix(a.p, b.p, t);
    vec2 way = b.p - a.p;
    p += vec2(-way.y, way.x) * arc * (0.16 + (who.y - 0.5) * 0.24);
    vec2 size = mix(a.size, b.size, t) * (1.0 - arc * 0.25);
    float angle = mix(a.angle, b.angle, t) + arc * (who.y - 0.5) * 4.0;
    float square = mix(a.square, b.square, t);
    vec4 color = mix(a.color, b.color, t);

    // How much of this frame is still fruit, for the light behind it.
    float fruit = uFruit;
    vec2 centre = mix(uViewA.xy, uViewB.xy, t);
    float unit = mix(uViewA.z, uViewB.z, t);
    vec2 rel = (p - centre) / unit;

    // The lamp behind the slice follows the pointer, or drifts on its own.
    vec2 lamp = uTouch > 0.5 ? (uPointer - centre) / unit : vec2(sin(uTime * 0.31) * 0.45, cos(uTime * 0.23) * 0.35);
    float light = 0.8 + 0.3 * exp(-dot(rel - lamp, rel - lamp) * 1.7);
    color.rgb *= mix(1.0, light, fruit);

    // Cells part under the pointer.
    if (uTouch > 0.5) {
      vec2 d = p - uPointer;
      float near = exp(-dot(d, d) / (unit * unit * 0.018));
      p += normalize(d + 0.001) * near * unit * 0.07 * (0.5 + who.y);
      color.rgb += near * 0.16 * color.a;
    }

    // It begins as one point and grows outward from the core.
    float born = clamp((uIntro - who.z * 0.85 - who.y * 0.12) / 0.55, 0.0, 1.0);
    born = 1.0 - pow(1.0 - born, 3.0);
    float spin = (1.0 - born) * 1.7;
    vec2 q = p - centre;
    q = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * q;
    p = centre + q * born;
    angle += spin;
    size *= 0.3 + 0.7 * born;
    color.a *= born;

    vec2 half_ = max(size * 0.5, vec2(0.0));
    vec2 pad = half_ + 1.0;
    vec2 local = corner * pad;
    float c = cos(angle), s = sin(angle);
    vec2 world = p + vec2(c * local.x - s * local.y, s * local.x + c * local.y);
    vUv = local / max(half_, vec2(0.001));
    vHalf = half_;
    vColor = color;
    vSquare = square;
    gl_Position = color.a < 0.004 ? vec4(2.0, 2.0, 0.0, 1.0)
      : vec4(world.x / uRes.x * 2.0 - 1.0, 1.0 - world.y / uRes.y * 2.0, 0.0, 1.0);
  }`;

  const FRAG = `#version 300 es
  precision highp float;
  in vec2 vUv; in vec4 vColor; in float vSquare; in vec2 vHalf;
  out vec4 outColor;
  void main() {
    float thin = min(vHalf.x, vHalf.y);
    float round_ = (length(vUv) - 1.0) * thin;
    vec2 q = abs(vUv) * vHalf - vHalf + thin * 0.35;
    float box = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - thin * 0.35;
    float d = mix(round_, box, vSquare);
    float soft = mix(1.4, 0.7, vSquare);
    float alpha = vColor.a * clamp(0.5 - d / soft, 0.0, 1.0);
    outColor = vec4(vColor.rgb * alpha, alpha);
  }`;

  // The glow behind the fruit: light coming through the flesh.
  const GLOW_VERT = `#version 300 es
  layout(location=0) in vec2 corner;
  void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;
  const GLOW_FRAG = `#version 300 es
  precision highp float;
  uniform vec3 uView; uniform float uRatio, uHeight, uAmount;
  out vec4 outColor;
  void main() {
    vec2 p = (vec2(gl_FragCoord.x / uRatio, uHeight - gl_FragCoord.y / uRatio) - uView.xy) / uView.z;
    p.y /= 0.93;
    float r = length(p);
    vec3 body = mix(vec3(0.55, 0.62, 0.30), vec3(0.20, 0.34, 0.02), smoothstep(0.1, 0.9, r));
    float disc = 1.0 - smoothstep(0.9, 0.985, r);
    float halo = exp(-max(r - 0.95, 0.0) * 5.5) * (1.0 - disc);
    vec3 col = body * disc * 0.8 + vec3(0.085, 0.13, 0.012) * halo;
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    outColor = vec4(col * uAmount + (grain - 0.5) / 255.0, 1.0);
  }`;

  function program(vert, frag) {
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
      gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    return gl.getProgramParameter(prog, gl.LINK_STATUS) ? prog : null;
  }

  let cellsProg, glowProg, uni, glowUni, vao, glowVao, buffers;

  function build() {
    cellsProg = program(VERT, FRAG);
    glowProg = program(GLOW_VERT, GLOW_FRAG);
    if (!cellsProg || !glowProg) return false;
    const names = (p, list) => Object.fromEntries(list.map((n) => [n, gl.getUniformLocation(p, n)]));
    uni = names(cellsProg, ["uRes", "uViewA", "uViewB", "uT", "uTime", "uIntro", "uFruit", "uTouch", "uPointer"]);
    glowUni = names(glowProg, ["uView", "uRatio", "uHeight", "uAmount"]);

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const attach = () => {
      const v = gl.createVertexArray();
      gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      return v;
    };
    glowVao = attach();
    vao = attach();

    const who = new Float32Array(N * 3);
    fruit.cells.forEach((c, i) => who.set([clamp((c.x + 1) * 0.35 + rnd() * 0.3), rnd(), clamp(c.r)], i * 3));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, who, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(11);
    gl.vertexAttribPointer(11, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(11, 1);

    const made = new Map();
    buffers = shapes.map((data) => {
      if (!made.has(data)) {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        made.set(data, b);
      }
      return made.get(data);
    });
    bound = -1;
    return true;
  }

  let bound = -1;
  function bind(i) {
    if (i === bound) return;
    bound = i;
    [buffers[i], buffers[Math.min(i + 1, buffers.length - 1)]].forEach((buffer, side) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      [[4, 0], [4, 4], [4, 8], [4, 12], [2, 16]].forEach(([size, offset], k) => {
        const at = 1 + side * 5 + k;
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, size, gl.FLOAT, false, STRIDE * 4, offset * 4);
        gl.vertexAttribDivisor(at, 1);
      });
    });
  }

  // ------------------------------------------------------------ page and loop
  const panels = [...document.querySelectorAll(".panel")];
  let width = 0, height = 0, ratio = 1, views = [], tops = [];

  function measure() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    tops = panels.map((p) => p.offsetTop);
    const phone = width <= 820;
    // innerHeight is the part you can see; the canvas may run under browser bars.
    const seen = Math.min(innerHeight, height);
    views = shapes.map((_, i) => {
      const fruitShape = i === 0 || i === shapes.length - 1;
      if (phone) {
        const unit = fruitShape ? Math.min(width * 0.43, seen * 0.235) : Math.min(width / 2.75, seen * 0.24);
        return [width / 2, seen * (fruitShape ? 0.34 : 0.33), unit];
      }
      if (i === 0) return [width * 0.73, seen * 0.52, Math.min(seen * 0.43, width * 0.285)];
      if (fruitShape) return [width * 0.73, seen * 0.5, Math.min(seen * 0.36, width * 0.23)];
      return [width * 0.665, seen * 0.51, Math.min(width * 0.215, seen * 0.4)];
    });
    wake();
  }

  // Which two shapes we are between, and how far.
  function progress() {
    const y = scrollY;
    let i = 0;
    while (i < tops.length - 2 && y >= tops[i + 1]) i++;
    const span = tops[i + 1] - tops[i] || 1;
    return i + smooth(0.2, 0.86, (y - tops[i]) / span);
  }

  let at = null, start = null, last = 0, frame = 0;
  let pointer = [0, 0], goal = [0, 0], touching = false;

  function draw(now) {
    frame = 0;
    if (start === null) start = now;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    const want = progress();
    if (at === null || reduced) at = reduced ? Math.round(want) : want;
    else at += (want - at) * (1 - Math.exp(-dt * 9));
    pointer = pointer.map((v, k) => v + (goal[k] - v) * (1 - Math.exp(-dt * 11)));

    const i = Math.min(shapes.length - 2, Math.floor(at));
    const t = at - i;
    const fruitness = (k) => (k === 0 || k === shapes.length - 1 ? 1 : 0);
    const fruitNow = mix(fruitness(i), fruitness(i + 1), smooth(0, 1, t));
    const intro = reduced ? 3 : (now - start) / 1500;
    const time = reduced ? 2 : now / 1000;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const glow = Math.pow(fruitNow, 2) * smooth(0.25, 1.3, intro);
    if (glow > 0.003) {
      const va = views[i], vb = views[i + 1];
      const view = fruitness(i) ? va : vb;
      gl.disable(gl.BLEND);
      gl.useProgram(glowProg);
      gl.bindVertexArray(glowVao);
      gl.uniform3fv(glowUni.uView, view);
      gl.uniform1f(glowUni.uRatio, ratio);
      gl.uniform1f(glowUni.uHeight, height);
      gl.uniform1f(glowUni.uAmount, glow);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(cellsProg);
    gl.bindVertexArray(vao);
    bind(i);
    gl.uniform2f(uni.uRes, width, height);
    gl.uniform3fv(uni.uViewA, views[i]);
    gl.uniform3fv(uni.uViewB, views[i + 1]);
    gl.uniform1f(uni.uT, t);
    gl.uniform1f(uni.uTime, time);
    gl.uniform1f(uni.uIntro, intro);
    gl.uniform1f(uni.uFruit, fruitNow);
    gl.uniform1f(uni.uTouch, touching && !reduced ? 1 : 0);
    gl.uniform2fv(uni.uPointer, pointer);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);

    if (!reduced) wake();
  }

  function wake() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
  }

  if (!build()) return still();
  measure();
  // The panels' heights settle once the font has loaded.
  document.fonts?.ready.then(measure);
  addEventListener("resize", measure);
  addEventListener("scroll", wake, { passive: true });
  document.addEventListener("visibilitychange", () => {
    last = 0;
    wake();
  });
  addEventListener("pointermove", (e) => {
    goal = [e.clientX, e.clientY];
    if (!touching) pointer = goal.slice();
    touching = e.pointerType === "mouse" || e.buttons > 0;
    wake();
  });
  const lift = (e) => {
    if (e.pointerType !== "mouse") touching = false;
  };
  addEventListener("pointerup", lift);
  addEventListener("pointercancel", lift);
  document.documentElement.addEventListener("pointerleave", () => (touching = false));
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => {
    build();
    wake();
  });

  // For screenshots and tests: how many cells there are.
  canvas.dataset.cells = N;
})();
