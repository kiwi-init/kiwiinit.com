// The one thing on the page: software, seen as what it is made of. Three layers
// float one over the other: the screens people use, the work that runs by
// itself, and the systems underneath. Scrolling turns one layer at a time to
// face you, then stacks them back together.
// Plain WebGL2, no libraries. Each cell is one instanced quad and the GPU moves
// it from one pose to the next, so the CPU does almost nothing per frame.
(() => {
  const canvas = document.getElementById("scene");
  const still = () => document.body.classList.add("still");
  if (!canvas) return;
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return still();

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2;

  // A fixed seed, so the picture is the same on every visit.
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

  // Ink is what the software is made of. Blue is what it does by itself.
  const G = 0.0165;
  const INK = hex("#e9ebf2");
  const DIM = hex("#565b69");
  const BLUE = hex("#5b86ff");
  const DEEP = hex("#2b428f");
  const PALE = hex("#c2d2ff");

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
    p.fill(-1.13, 0.36, -0.87, 0.43, BLUE, 1, 0.03);
    for (let i = 0; i < 5; i++) p.fill(-1.13, 0.22 - i * 0.14, -0.9 - (i % 3) * 0.04, 0.27 - i * 0.14, DIM, 0.9);
    // A chart that rises, and a table under it.
    p.fill(-0.66, 0.37, -0.18, 0.44, INK, 1, 0.025);
    const bars = [0.14, 0.22, 0.19, 0.31, 0.27, 0.4, 0.47];
    bars.forEach((h, i) => p.fill(-0.66 + i * 0.15, -0.22, -0.56 + i * 0.15, -0.22 + h, i === 6 ? BLUE : DEEP, 1, 0.02));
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
    p.fill(0.58, -0.76, 1.04, -0.64, BLUE, 1, 0.06);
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
    // The engine: a loop that keeps running.
    p.frame(-0.27, -0.27, 0.27, 0.27, INK, 0.11);
    for (const from of [0.35, Math.PI + 0.35]) {
      const to = from + 2.3;
      p.arc(0, 0, 0.13, from, to, BLUE);
      const tip = [Math.cos(to) * 0.13, Math.sin(to) * 0.13];
      p.line(tip[0], tip[1], tip[0] + Math.cos(to - 0.35) * 0.065, tip[1] + Math.sin(to - 0.35) * 0.065, BLUE);
      p.line(tip[0], tip[1], tip[0] + Math.cos(to - 2.35) * 0.065, tip[1] + Math.sin(to - 2.35) * 0.065, BLUE);
    }
    p.travel([0, 0.13], [0.26, 0], [0, -0.13], 3, 0.5, PALE, 0.03);
    p.travel([0, -0.13], [-0.26, 0], [0, 0.13], 3, 0.5, PALE, 0.03);
    // Finished, in order, each one ticked.
    for (let i = 0; i < 5; i++) {
      const y = 0.5 - i * 0.25;
      p.frame(0.66, y - 0.085, 1.28, y + 0.085, DIM, 0.05);
      p.line(0.74, y, 0.775, y - 0.035, BLUE);
      p.line(0.775, y - 0.035, 0.84, y + 0.035, BLUE);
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
      p.travel(a, c, b, 4, 0.24, BLUE, 0.03, i * 0.05);
    }
    return p;
  }

  // Five tools around one shared record, data going both ways.
  function systems() {
    const p = pen();
    p.arc(0, 0, 0.25, 0, TAU, BLUE);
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
        for (let i = -1; i <= 1; i++) p.fill(x + i * 0.05 - 0.013, y + 0.005, x + i * 0.05 + 0.013, y + 0.031, BLUE, 1, 0.013, 0.009);
      } else if (kind === "calendar") {
        p.frame(x - 0.11, y - 0.1, x + 0.11, y + 0.08, INK, 0.025);
        p.line(x - 0.11, y + 0.035, x + 0.11, y + 0.035, INK);
        for (let i = 0; i < 3; i++)
          for (let k = 0; k < 2; k++)
            p.fill(x - 0.07 + i * 0.055, y - 0.07 + k * 0.045, x - 0.042 + i * 0.055, y - 0.042 + k * 0.045, i === 2 && k === 1 ? BLUE : DIM, 1, 0.004, 0.009);
      } else if (kind === "card") {
        p.frame(x - 0.13, y - 0.085, x + 0.13, y + 0.085, INK, 0.028);
        p.fill(x - 0.13, y + 0.015, x + 0.13, y + 0.05, INK, 0.7, 0.002, 0.012);
        p.fill(x - 0.085, y - 0.048, x - 0.015, y - 0.022, BLUE, 1, 0.008, 0.009);
      } else {
        for (let i = 0; i <= 80; i++) {
          const a = (i / 80) * TAU;
          p.dot(x + Math.cos(a) ** 3 * 0.11, y + Math.sin(a) ** 3 * 0.11, BLUE);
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
      p.travel(a, mid, b, 5, 0.16, BLUE, 0.028);
      p.travel(b, mid, a, 3, 0.12, PALE, 0.024, 0.13);
    }
    return p;
  }

  // -------------------------------------------------------------------- cells
  // One list of cells, built once and never changed. The shader poses them:
  // stacked as three layers, or one layer turned flat to face you.
  // x y w h | angle square phase speed | r g b a | flow p0 p1 p2 (6)
  const STRIDE = 18;
  const PLATE = 2; // "square" value that marks a layer's pane of glass
  const STACK = 9; // "face" value that means all three layers, stacked

  const drawings = [screens(), automation(), systems()];

  // A pane under each layer, so the stack reads as three solid things.
  const pane = { x: 0, y: -0.07, w: 2.86, h: 1.98, angle: 0, square: PLATE, color: hex("#0b0d14"), alpha: 0.7 };

  // Back to front: bottom layer, middle, top, then the posts that join them.
  const cells = [];
  for (const d of [2, 1, 0]) {
    const layer = 1 - d;
    cells.push({ layer, mark: pane });
    for (const mark of [...drawings[d].dots, ...drawings[d].accents]) cells.push({ layer, mark });
  }
  for (const [x, y] of [[-1.34, -0.97], [1.34, -0.97], [1.34, 0.83]]) {
    for (let i = 1; i < 30; i++) {
      const layer = -1 + (i / 30) * 2;
      cells.push({ layer, post: true, mark: { x, y, w: 0.014, h: 0.014, angle: 0, square: 0.4, color: BLUE, alpha: 0.8 } });
    }
  }
  const N = cells.length;

  // What each section faces: the stack, the screens, the work, the systems.
  const faces = [STACK, 1, 0, -1, STACK];

  // ----------------------------------------------------------------------- GL
  const VERT = `#version 300 es
  precision highp float;
  layout(location=0) in vec2 corner;
  layout(location=1) in vec4 aPos;  layout(location=2) in vec4 aKind;
  layout(location=3) in vec4 aCol;  layout(location=4) in vec4 aFlow; layout(location=5) in vec2 aEnd;
  layout(location=6) in vec4 who;   // delay, random, layer, post
  uniform vec2 uRes;
  uniform vec3 uViewA, uViewB;      // centre x, centre y, pixels per unit
  uniform vec2 uFace;               // what we are turning from and to
  uniform vec2 uCam;                // turn and tilt of the stack
  uniform float uGap, uT, uTime, uIntro, uTouch;
  uniform vec2 uPointer;            // screen pixels
  out vec2 vUv; out vec4 vColor; out float vSquare; out vec2 vHalf;

  struct Pose { vec2 p; vec2 size; vec4 color; mat2 lie; };

  Pose pose(vec2 at, vec3 view, float face) {
    bool stack = face > 5.0;
    bool front = !stack && who.z == face && who.w < 0.5;
    vec2 p = at;
    float fade = 1.0;
    mat2 lie = mat2(1.0);
    if (!front) {
      // Lay the drawing on a level pane, seen from above and turned a little.
      // Layers that are not being looked at slide out of the way.
      float c = cos(uCam.x), s = sin(uCam.x), q = uCam.y;
      float lift = stack ? who.z * uGap : (who.z - face) * 1.9;
      p = vec2(p.x * c - p.y * s, (p.x * s + p.y * c) * q + lift);
      lie = mat2(c, -s * q, s, c * q);
      fade = stack ? 1.0 + who.z * 0.12 : 0.0;
    } else if (aKind.y > 1.5) {
      fade = 0.0;
    }
    vec2 screen = view.xy + vec2(p.x, -p.y) * view.z;
    return Pose(screen, aPos.zw * view.z, vec4(aCol.rgb, aCol.a * fade), lie);
  }

  void main() {
    vec2 at = aPos.xy;
    float fade = 1.0;
    if (aKind.w > 0.0) {
      float f = fract(aKind.z + uTime * aKind.w);
      at = mix(mix(aFlow.xy, aFlow.zw, f), mix(aFlow.zw, aEnd, f), f);
      fade = smoothstep(0.0, 0.12, f) * smoothstep(1.0, 0.86, f);
    }
    bool plate = aKind.y > 1.5;
    Pose a = pose(at, uViewA, uFace.x);
    Pose b = pose(at, uViewB, uFace.y);
    // A slight ripple from left to right, so a layer turns like one sheet.
    float t = clamp((uT - clamp((aPos.x + 1.4) / 2.8, 0.0, 1.0) * 0.1) / 0.9, 0.0, 1.0);
    t = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);

    vec2 p = mix(a.p, b.p, t);
    vec2 size = mix(a.size, b.size, t);
    vec4 color = mix(a.color, b.color, t);
    color.a *= fade;
    mat2 lie = mat2(mix(a.lie[0], b.lie[0], t), mix(a.lie[1], b.lie[1], t));
    float unit = mix(uViewA.z, uViewB.z, t);

    // Light climbing the posts: what one layer does reaches the next.
    if (who.w > 0.5) color.a *= 0.25 + 0.75 * pow(0.5 + 0.5 * cos((who.z - uTime * 0.55) * 6.2831853), 6.0);

    // It arrives layer by layer, each cell settling into place.
    float born = plate ? clamp(uIntro * 1.4 - (who.z + 1.0) * 0.12, 0.0, 1.0)
                       : clamp((uIntro - (who.z + 1.0) * 0.22 - who.x * 0.45 - who.y * 0.1) / 0.45, 0.0, 1.0);
    born = 1.0 - pow(1.0 - born, 3.0);
    if (!plate) p.y -= (1.0 - born) * unit * (0.12 + who.y * 0.28);
    color.a *= born;

    // Cells near the pointer lift and light up.
    if (uTouch > 0.5 && !plate) {
      vec2 d = p - uPointer;
      float near = exp(-dot(d, d) / (unit * unit * 0.045));
      p.y -= near * unit * 0.045;
      size *= 1.0 + near * 0.45;
      color.rgb += near * 0.25;
    }

    vec2 half_ = max(size * 0.5, vec2(0.0));
    vec2 pad = half_ + 1.0;
    vec2 local = corner * pad;
    float c = cos(-aKind.x), s = sin(-aKind.x);
    vec2 world = p + lie * vec2(c * local.x - s * local.y, s * local.x + c * local.y);
    vUv = local / max(half_, vec2(0.001));
    vHalf = half_;
    vColor = color;
    vSquare = aKind.y;
    gl_Position = color.a < 0.004 ? vec4(2.0, 2.0, 0.0, 1.0)
      : vec4(world.x / uRes.x * 2.0 - 1.0, 1.0 - world.y / uRes.y * 2.0, 0.0, 1.0);
  }`;

  const FRAG = `#version 300 es
  precision highp float;
  in vec2 vUv; in vec4 vColor; in float vSquare; in vec2 vHalf;
  out vec4 outColor;
  float box(float r) {
    vec2 q = abs(vUv) * vHalf - vHalf + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  void main() {
    if (vSquare > 1.5) {
      // A pane: dark glass, lit a little toward one side, with a fine edge.
      float d = box(min(vHalf.x, vHalf.y) * 0.1);
      float inside = clamp(0.5 - d, 0.0, 1.0);
      float edge = inside * clamp(d + 2.6, 0.0, 1.0);
      float lit = clamp(0.5 - 0.5 * (vUv.x + vUv.y) * 0.7, 0.0, 1.0);
      vec3 glass = vColor.rgb + vec3(0.035, 0.05, 0.1) * lit * lit;
      vec3 col = mix(glass, mix(vec3(0.22, 0.26, 0.38), vec3(0.55, 0.64, 0.95), lit), edge);
      float alpha = mix(vColor.a, 0.95, edge) * inside * min(vColor.a * 1.25, 1.0);
      outColor = vec4(col * alpha, alpha);
      return;
    }
    float thin = min(vHalf.x, vHalf.y);
    float round_ = (length(vUv) - 1.0) * thin;
    float d = mix(round_, box(thin * 0.35), vSquare);
    float soft = mix(1.4, 0.7, vSquare);
    float alpha = vColor.a * clamp(0.5 - d / soft, 0.0, 1.0);
    outColor = vec4(vColor.rgb * alpha, alpha);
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

  let cellsProg, uni, vao;

  function build() {
    cellsProg = program(VERT, FRAG);
    if (!cellsProg) return false;
    uni = Object.fromEntries(
      ["uRes", "uViewA", "uViewB", "uFace", "uCam", "uGap", "uT", "uTime", "uIntro", "uTouch", "uPointer"].map((n) => [n, gl.getUniformLocation(cellsProg, n)]),
    );
    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const data = new Float32Array(N * STRIDE);
    const who = new Float32Array(N * 4);
    cells.forEach(({ mark: c, layer, post }, i) => {
      data.set([c.x, c.y, c.w, c.h, c.angle, c.square, c.phase || 0, c.speed || 0, ...c.color, c.alpha], i * STRIDE);
      if (c.flow) data.set(c.flow, i * STRIDE + 12);
      who.set([clamp(((c.x + 1.4) / 2.8) * 0.75 + rnd() * 0.25), rnd(), layer, post ? 1 : 0], i * 4);
    });

    const attribute = (at, size, stride, offset) => {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, offset * 4);
      gl.vertexAttribDivisor(at, 1);
    };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    [[4, 0], [4, 4], [4, 8], [4, 12], [2, 16]].forEach(([size, offset], k) => attribute(1 + k, size, STRIDE, offset));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, who, gl.STATIC_DRAW);
    attribute(6, 4, 4, 0);
    return true;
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
    views = faces.map((face) => {
      if (phone) {
        const unit = face === STACK ? Math.min(width / 3.7, seen * 0.15) : Math.min(width / 2.75, seen * 0.24);
        return [width / 2, seen * 0.33, unit];
      }
      if (face === STACK) return [width * 0.72, seen * 0.53, Math.min(width * 0.131, seen * 0.23)];
      return [width * 0.665, seen * 0.51, Math.min(width * 0.215, seen * 0.4)];
    });
    wake();
  }

  // Which two poses we are between, and how far.
  function progress() {
    const y = scrollY;
    let i = 0;
    while (i < tops.length - 2 && y >= tops[i + 1]) i++;
    const span = tops[i + 1] - tops[i] || 1;
    return i + smooth(0.2, 0.86, (y - tops[i]) / span);
  }

  let at = null, start = null, last = 0, frame = 0;
  let pointer = [0, 0], goal = [0, 0], lean = [0, 0], touching = false;

  function draw(now) {
    frame = 0;
    if (start === null) start = now;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    const want = progress();
    if (at === null || reduced) at = reduced ? Math.round(want) : want;
    else at += (want - at) * (1 - Math.exp(-dt * 9));
    pointer = pointer.map((v, k) => v + (goal[k] - v) * (1 - Math.exp(-dt * 11)));
    // The stack turns a little toward wherever the pointer is.
    const toward = touching && !reduced ? [goal[0] / width - 0.5, goal[1] / height - 0.5] : [0, 0];
    lean = lean.map((v, k) => v + (toward[k] - v) * (1 - Math.exp(-dt * 3)));

    const i = Math.min(faces.length - 2, Math.floor(at));
    const t = at - i;
    const intro = reduced ? 3 : (now - start) / 1500;
    const time = reduced ? 2 : now / 1000;
    // The layers start together and pull apart, then breathe.
    const open = 1 - Math.pow(1 - clamp((intro - 0.55) / 0.9), 3);
    const gap = mix(0.16, 0.82, open) + (reduced ? 0 : Math.sin(time * 0.7) * 0.025);
    const turn = 0.6 + lean[0] * 0.3 + (reduced ? 0 : Math.sin(time * 0.23) * 0.035);
    const tilt = 0.52 + lean[1] * 0.14;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(cellsProg);
    gl.bindVertexArray(vao);
    gl.uniform2f(uni.uRes, width, height);
    gl.uniform3fv(uni.uViewA, views[i]);
    gl.uniform3fv(uni.uViewB, views[i + 1]);
    gl.uniform2f(uni.uFace, faces[i], faces[i + 1]);
    gl.uniform2f(uni.uCam, turn, tilt);
    gl.uniform1f(uni.uGap, gap);
    gl.uniform1f(uni.uT, t);
    gl.uniform1f(uni.uTime, time);
    gl.uniform1f(uni.uIntro, intro);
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
