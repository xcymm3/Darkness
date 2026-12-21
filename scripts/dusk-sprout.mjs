// Standalone preview rig for Dusk Sprout. No game imports or engine assets.
// node scripts/dusk-sprout.mjs <scratch-dir> [ffmpeg] [output-dir]
import { createCanvas, Path2D } from "@napi-rs/canvas";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const [, , temp, ffmpeg, output = "design/ux/dusk-sprout"] = process.argv;
const tau = Math.PI * 2;
const { sin, cos, min, max } = Math;
const sat = (a) => min(1, max(0, a));
const mix = (a, b, t) => a + (b - a) * t;
const ink = "#09090b",
  cream = "#ffebc9",
  rim = "#dbcbab",
  red = "#ff1e27",
  leaf = "#124043";
let g;
function shape(d, fill, stroke, weight = 4) {
  const path = new Path2D(d);
  if (stroke) {
    g.lineJoin = "round";
    g.lineCap = "round";
    g.lineWidth = weight;
    g.strokeStyle = stroke;
    g.stroke(path);
  }
  if (fill) {
    g.fillStyle = fill;
    g.fill(path);
  }
}
function oval(x, y, a, b, c) {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, a, b, 0, 0, tau);
  g.fill();
}
function pivot(x, y, r, fn) {
  g.save();
  g.translate(x, y);
  g.rotate(r);
  fn();
  g.restore();
}
// Cubic in-betweens through contact, recoil, extension and suspension poses.
function spline(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] <= t) i++;
  const a = keys[max(0, i - 1)],
    b = keys[i],
    c = keys[i + 1],
    d = keys[min(keys.length - 1, i + 2)];
  const u = sat((t - b[0]) / (c[0] - b[0]));
  return b
    .map(
      (v, j) =>
        mix(v, c[j], u * u * (3 - 2 * u)) +
        0.5 * u * (1 - u) * ((c[j] - a[j]) * (1 - u) - (d[j] - b[j]) * u),
    )
    .slice(1);
}
function stride(list, t) {
  const keys = list.map((v, i) => [i, ...v]);
  return spline(
    [
      [-1, ...list.at(-1)],
      ...keys,
      [keys.length, ...list[0]],
      [keys.length + 1, ...list[1]],
    ],
    ((t + 1) % 1) * keys.length,
  );
}
// Each planted paw travels 40 units per eighth-cycle. The far pair leads the near pair.
const fore = [
  [175, -25],
  [148, -14],
  [108, 0],
  [68, 0],
  [28, -10],
  [-13, -28],
  [17, -47],
  [111, -40],
];
const rear = [
  [-146, -39],
  [-112, -56],
  [-54, -48],
  [3, -40],
  [27, -28],
  [-13, 0],
  [-53, 0],
  [-93, -7],
];
const attack = [
  // frame, travel, lift, hip, shoulder, head nod, jaw opening, spine sweep, tail lift
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [4, -18, 0, 9, 17, 0.12, 0, -0.05, 0.18],
  [8, -26, 0, 18, 28, 0.04, 0.12, -0.16, 0.55],
  [10, -17, 0, 14, 11, -0.18, 0.32, -0.06, 0.36],
  [13, 37, -42, 2, -9, -0.24, 0.86, -0.2, -0.15],
  [15, 80, -59, 0, -7, -0.18, 1, -0.24, -0.05],
  [17, 103, -45, -3, 0, 0.06, 0.93, -0.27, 0.02],
  [18, 112, -31, -4, 2, 0.14, 0.06, -0.24, 0.11],
  [19, 112, -24, -3, 3, 0.16, 0, -0.16, 0.18],
  [22, 98, 0, -7, 20, 0.18, 0, -0.07, 0.43],
  [25, 83, 0, 12, 18, 0.04, 0, 0.07, 0.24],
  [28, 58, -12, 6, -6, -0.05, 0, 0.01, -0.18],
  [32, 10, -6, 1, -1, 0.02, 0, -0.05, 0.08],
  [34, 0, 0, 4, 4, 0.03, 0, 0.03, 0.05],
  [36, 0, 0, 0, 0, 0, 0, 0, 0],
];
const fall = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [2, -20, -12, 1, -5, -0.38, 0.48, 0.2, -0.24],
  [5, -45, -20, 3, -9, -0.42, 0.69, 0.32, -0.38],
  [8, -55, -4, 7, 9, 0.08, 0.2, 0.18, 0.2],
  [11, -63, 0, 42, 41, 0.28, 0, -0.21, 0.62],
  [14, -67, 0, 33, 35, 0.18, 0, -0.17, 0.3],
  [18, -69, 0, 45, 39, 0.24, 0, -0.28, 0],
  [28, -69, 0, 45, 40, 0.24, 0, -0.38, -0.15],
];
function pose(action, t) {
  let x = 0,
    lift = 0,
    hip = 0,
    chest = 0,
    nod = 0,
    jaw = 0,
    sweep = 0,
    tail = 0,
    stretch = 0;
  const phase = t * tau;
  const run = action === "run",
    bite = action === "bite",
    dead = action === "death";
  if (run) {
    [lift, hip, chest, nod, sweep, stretch, tail] = stride(
      [
        [-20, 0, 1, 0.02, -0.09, 20, -0.06],
        [-8, -2, 7, 0.08, -0.07, 16, 0.06],
        [0, -7, 11, 0.09, -0.06, 7, 0.32],
        [0, 0, 5, 0.1, 0, -4, 0.5],
        [-14, 2, -1, 0.01, 0.04, -10, 0.3],
        [0, 9, -6, -0.1, 0.03, -12, 0],
        [0, 7, -10, -0.16, -0.06, 0, -0.25],
        [-10, 3, -6, -0.09, -0.1, 13, -0.19],
      ],
      t,
    );
  } else if (bite || dead) {
    [x, lift, hip, chest, nod, jaw, sweep, tail] = spline(
      bite ? attack : fall,
      t,
    );
    stretch = bite ? 16 * sat(-lift / 45) : 0;
  } else {
    const breath = sin(phase - 0.6);
    chest = -5 * breath;
    hip = -2.4 * sin(phase - 0.85);
    sweep = 0.055 * sin(phase - 1);
    tail = 0.24 * sin(phase + 0.75);
    nod = -0.047 * breath + 0.022 * sin(phase * 2);
  }
  const feet = [];
  for (const front of [false, true])
    for (const near of [false, true]) {
      let px = front ? (near ? 51 : 93) : near ? -74 : -31,
        py = 0;
      if (run) [px, py] = stride(front ? fore : rear, t + (near ? 0 : 0.101));
      if (bite) {
        const contact = front ? (near ? 139 : 173) : near ? 16 : 55;
        const reach = front ? (near ? 104 : 140) : near ? -141 : -119;
        [px, py] = spline(
          [
            [0, px, 0],
            [8, px, 0],
            [10, px, front ? -7 : 0],
            [13, front ? 37 + reach * 0.72 : px, front ? -42 : -5],
            [16, 92 + reach, -54 + (front ? -8 : 0)],
            [19, contact + (front ? 36 : 2), front ? -24 : -36],
            [22, contact, front ? 0 : -13],
            [25, contact, 0],
            [29, px + 48, front ? -28 : -18],
            [32, px + 2, -3],
            [34, px, 0],
            [36, px, 0],
          ],
          t,
        );
        px -= x;
        py -= lift;
      }
      if (dead) {
        px += (front ? 22 : -10) * sat(t / 11);
        py = -10 * sin(Math.PI * sat(t / 9));
      }
      feet.push([px, min(py, -lift), front, near]);
    }
  return {
    x,
    lift,
    hip,
    chest,
    nod,
    jaw,
    sweep,
    tail,
    stretch,
    feet,
    run,
    bite,
    dead,
  };
}

// A two-joint limb with a tapered shin and three articulated toe blades.
function leg([x, y, front, near], ax, ay) {
  const colour = near ? cream : "#81988c";
  const shade = near ? ink : "#08191c";
  const flex = max(0, 1 - Math.hypot(ax - x, ay - y) / 145);
  const joint = [
    (ax + x) / 2 + (front ? -1 : 1) * (10 + 35 * flex),
    (ay + y - 9) / 2,
  ];
  const [kx, ky] = joint;
  const rot = Math.atan2(y - 9 - ky, x - kx);
  const len = Math.hypot(y - 9 - ky, x - kx);
  // Upper arm and forearm join below the torso.
  const tube = (x0, y0, x1, y1, w, h, edge) => {
    const d = Math.hypot(x1 - x0, y1 - y0);
    pivot(x0, y0, Math.atan2(y1 - y0, x1 - x0), () => {
      shape(
        `M0 ${-w} Q${d * 0.5} ${-h * 0.9} ${d} ${-h} Q${d + h * 1.6} 0 ${d} ${h} Q${d / 2} ${w} 0 ${w} Q${-w * 1.8} 0 0 ${-w}Z`,
        shade,
        edge,
        near ? 7 : 4,
      );
    });
  };
  const thick = front ? 17 : 26;
  tube(ax, ay, kx, ky, thick, 10, colour);
  tube(kx, ky, x, y - 9, 11, 8, colour);
  tube(ax, ay, kx, ky, thick, 10);
  pivot(kx, ky, rot, () => {
    shape(`M-7 -10 L${len} -8 L${len} 8 L-7 10Z`, shade);
    if (near) shape(`M-2 7 Q${len * 0.35} 2 ${len - 4} 5 L0 9Z`, leaf);
  });
  pivot(x, y, min(0, y) * 0.0035, () => {
    shape(
      "M-9 -13 Q-12 -7 -6 -4 L19 -4 Q13 -20 1 -16",
      shade,
      colour,
      near ? 5 : 3,
    );
    for (let i = 2; i >= 0; i--)
      pivot(3 + i * 7, -7 - i * 0.4, 0.06 * i, () => {
        shape("M-4 1 Q-5 -10 3 -7 Q9 -5 10 7 Q6 2 0 3Z", colour, ink, 2.6);
      });
  });
}
function beast(action, t, p) {
  const {
    x,
    lift,
    hip,
    chest,
    nod,
    jaw,
    sweep,
    tail,
    stretch,
    feet,
    run,
    bite,
    dead,
  } = p;
  const hx = -50 - stretch,
    hy = -86 + hip,
    sx = 35 + stretch,
    sy = -75 + chest;
  const a = Math.atan2(sy - hy - 11, sx - hx);
  g.save();
  g.translate(x, lift);
  if (dead && t > 13) {
    const fade = sat((t - 13) / 13);
    g.translate(0, -4 * fade);
    g.scale(1 + 0.05 * fade, 1 - 0.54 * fade);
    g.beginPath();
    g.moveTo(-240, 12);
    for (let j = -240; j <= 240; j += 5)
      g.lineTo(
        j,
        -230 + fade * 280 + sin(j * 1.04) * fade * 32 + cos(j * 0.081) * 14,
      );
    g.lineTo(240, 12);
    g.clip();
  }
  // Tail moves in a travelling wave, with a sharp little ivory hook at the tip.
  pivot(hx - 30, hy + 3, tail, () => {
    const curl = run
      ? 13 * cos(t * tau)
      : 13 * sin((bite || dead ? t / 36 : t) * tau + 0.2);
    shape(
      `M5 -14 Q-10 16 -33 8 C-58 2 -87 ${-19 + curl} -100 ${25 + curl}
      Q-89 ${9 + curl} -66 ${18 + curl} C-31 38 -10 32 16 1Z`,
      ink,
      cream,
      6,
    );
    shape(
      `M-104 ${31 + curl} Q-88 ${-22 + curl} -55 ${4 + curl} Q-87 ${-6 + curl} -104 ${31 + curl}Z`,
      cream,
    );
    shape(
      `M-80 ${-1 + curl} Q-63 ${-12 + curl} -47 ${-4 + curl} Q-64 ${-8 + curl} -66 ${5 + curl}`,
      cream,
    );
  });
  leg(feet[0], hx + 12, hy);
  leg(feet[2], sx + 12, sy);
  pivot((sx + hx) * 0.5, (sy + hy) * 0.5, a, () => {
    g.scale(1 + stretch / 90, 1);
    shape(
      "M-71 24 C-104 -21 -61 -57 -21 -56 Q40 -65 84 -20 L71 14 Q22 42 -13 27 L-32 34Z",
      ink,
      cream,
      8,
    );
    shape("M-75 0Q-71 -48 -8 -45L-27 -32Q-58 -36 -75 0", leaf);
    shape("M-21 13 Q8 28 42 5 L24 24 L-11 21", leaf);
  });
  leg(feet[1], hx, hy + 3);
  pivot(hx, hy, 0, () => {
    shape("M-26 24Q-47 -17 -16 -36Q20 -46 30 -10 Q-6 -28 -26 24", ink);
    shape(
      "M-31 22Q-45 -10 -23 -29Q-6 -43 20 -28Q-12 -42 -25 -18Q-36 -3 -31 22",
      cream,
    );
    shape("M-23 -12Q-5 -32 17 -18Q-7 -21 -23 -12", leaf);
    shape("M30 -12Q29 16 15 25L25 21L18 38Q38 22 30 -12", cream);
  });
  leg(feet[3], sx - 2, sy + 4);
  // Spines trail behind a flexing shoulder rather than rotating with the face.
  pivot(sx + 4, sy - 23, a * 0.44 + sweep, () => {
    g.scale(1 + 0.04 * sin((bite || dead ? t / 36 : t) * tau), 1);
    shape(
      "M4 -22 Q-67 -84 -131 -32 Q-82 -43 -51 -9 Q-70 -16 -79 -12 Q-48 -9 -27 24 L18 18Z",
      ink,
    );
    shape(
      "M-8 -25Q-61 -86 -138 -30 Q-74 -62 -36 -21 Q-50 -25 -68 -19 Q-40 -22 -23 -6Z",
      cream,
    );
    shape("M-53 -35 Q-23 -34 -9 -11 Q-34 -30 -53 -35", leaf);
    shape("M15 -30 Q-30 -108 -118 -77 Q-51 -73 -28 -21 L4 -7Z", ink);
    shape(
      "M9 -34Q-31 -114 -126 -75 Q-80 -87 -49 -58 L-60 -59 Q-36 -50 -22 -27 Q-25 -40 -35 -53 Q-13 -41 -2 -15Z",
      cream,
    );
    shape("M-77 -73Q-37 -75 -13 -33 Q-46 -69 -77 -73", leaf);
  });
  pivot(sx + 29, sy - 14, nod, () => {
    const r = sweep * 0.6;
    pivot(-5, -24, r, () => {
      shape("M42 11 Q2 -95 -92 -92 Q-34 -76 -18 13Z", ink);
      shape(
        "M46 25Q3 -101 -98 -92Q-28 -84 -14 -11L-4 -23L-17 -53Q13 -35 22 -15Z",
        cream,
      );
      shape("M-57 -80Q-11 -59 -4 -23Q-29 -71 -57 -80", ink);
    });
    // Lower jaw rotates at its hinge, with a separate mouth interior and fang row.
    const gap = jaw * 0.99;
    if (jaw > 0.1) {
      shape(
        `M10 24L57 25L${10 + 46 * cos(gap)} ${25 + 46 * sin(gap)}Z`,
        "#710d23",
      );
      pivot(11, 23, gap, () => {
        shape("M-7 -5L49 1 Q34 18 5 17 L-10 12Z", ink, cream, 4);
        shape("M1 0L8 -5L12 1L19 -9L24 1L36 -12L39 2L45 -4L46 5L3 9Z", cream);
      });
    }
    shape(
      "M-51 3Q-46 -54 -7 -57 Q36 -60 52 -22 Q66 -4 66 21 Q47 28 16 24 Q11 44 -33 42 L-24 23 L-46 31 Q-42 15 -51 3Z",
      ink,
    );
    shape(
      "M44 -25 Q29 -63 11 -74 L20 -53 Q1 -68 -15 -67 Q1 -71 8 -68 L27 -59 L24 -71 Q44 -54 44 -25",
      cream,
    );
    shape("M65 17 Q65 -28 36 -54 Q63 -41 69 -6Z", cream);
    shape("M-40 -31 Q-16 -58 2 -37 L-7 -38 L5 -23 Q-15 -43 -40 -31", leaf);
    shape(
      "M-30 12 Q-30 38 -54 49 Q-32 44 -23 31 L-30 47 Q-14 30 -30 12",
      cream,
    );
    if (jaw <= 0.1) {
      shape("M-24 11 Q24 6 65 19 Q44 54 -4 39 L-29 27Z", ink);
      shape("M-19 36 Q21 49 56 27 Q24 52 -19 36", rim);
    } else {
      shape("M12 22L20 30L24 23L33 31L36 24L47 39L54 23L59 29L63 20Z", cream);
    }
    const blink = dead
      ? max(0.012, 1 - sat((t - 5) / 4))
      : !bite && !run
        ? 1 - 0.96 * max(0, 1 - Math.abs(t - 0.72) * 24)
        : 1;
    pivot(31, 0, 0, () => {
      // The eye hinge is on the skull, after translation and rotation but before blinking.
      if (run || action === "idle") {
        const m = g.getTransform();
        if (
          Math.abs(Math.hypot(m.a, m.b) - 0.9) > 0.0001 ||
          Math.abs(Math.hypot(m.c, m.d) - 0.9) > 0.0001
        )
          throw Error("Skull scale drift");
      }
      g.scale(1, blink);
      if (!dead || t < 10) {
        shape("M-20 -18 Q10 -8 20 9 Q-11 29 -20 -18Z", red);
        shape("M-15 -13Q4 -5 13 7Q2 2 -15 -13", "#ff4d35");
      }
    });
  });
  g.restore();
}

function noise(i) {
  const f = sin(i * 91.43 + 7.28) * 7507.25;
  return f - Math.floor(f);
}
function dust(x, t) {
  for (let i = 0; i < 11; i++) {
    const speed = 30 + noise(i) * 60;
    pivot(
      x + (noise(i + 3) - 0.65) * (77 + t * speed) - t * 52,
      -2 - sin(t * Math.PI) * (4 + noise(i + 9) * 20),
      noise(i + 5) - 0.5,
      () => {
        g.scale(1 - t, 1 - t);
        shape("M-12 1L3 -2L8 1Z", i % 4 ? "#58807a" : cream);
      },
    );
  }
}
function motes(x, y, n, r, t, seed) {
  for (let i = 0; i < n; i++) {
    const a = tau * noise(i + seed),
      d = r * (0.35 + noise(i + 2)) * (0.3 + t);
    pivot(x + d * cos(a), y + d * sin(a), a, () => {
      g.scale(1 - t, 1 - t);
      shape("M-11 -1L4 -2L10 1L2 3Z", i % 3 ? red : cream);
    });
  }
}
function dissolve(i) {
  if (i === 2 || i === 3) {
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = i === 2 ? "#ffecd1" : "#b52028";
    g.fillRect(-295, -300, 520, 340);
    g.globalCompositeOperation = "source-over";
  }
  if (i > 0 && i <= 9) motes(-29, -114, 22, 88, (i - 1) / 9, 6);
  for (let j = 0; j < 135; j++) {
    const start = 15 + noise(j + 200) * 10;
    const u = (i - start) / (6 + noise(j + 900) * 7);
    if (u < 0 || u >= 1) continue;
    const a = noise(j + 90);
    const x = -186 + noise(j + 44) * 240 - 61 * u * a;
    const y = -min(104, (25 - start) * 15) - (48 + 99 * a) * u;
    pivot(x, y, noise(j) * tau + u * 3, () => {
      const size = (0.5 + noise(j + 2)) * (1 - u);
      g.scale(size, size);
      shape(
        "M-6 1L-1 -4L6 -8L3 2L-4 4Z",
        j % 5 === 0 ? cream : j % 3 === 0 ? red : ink,
        j % 7 === 0 ? rim : undefined,
        1,
      );
    });
  }
}
const clips = { idle: 50, run: 14, bite: 37, death: 38 };
function render(action, i, effects = true) {
  const t = action === "idle" || action === "run" ? i / clips[action] : i;
  const p = pose(action, t);
  const canvas = createCanvas(500, 320);
  g = canvas.getContext("2d");
  g.translate(p.bite ? 220 : 276, 278);
  g.scale(0.9, 0.9);
  if (p.bite && i > 10 && i < 19) {
    const dx = p.x + 68,
      dy = p.lift - 85;
    g.globalAlpha = min(1, (i - 10) / 4);
    shape(
      `M${dx} ${dy - 5}Q${dx - 80} ${dy - 15} ${dx - 245} -47Q${dx - 100} ${dy + 3} ${dx} ${dy + 5}Z`,
      red,
    );
    g.globalAlpha = 1;
    for (let s = 0; s < 6; s++) {
      const x = dx - 120 - ((s * 57 + i * 14) % 115),
        y = dy - 38 + ((s * 37) % 129);
      pivot(x, y, -0.25, () =>
        shape("M-20 0L21 -1L39 1Z", s % 2 ? cream : red),
      );
    }
  }
  if (!p.dead || t < 26) beast(action, t, p);
  if (!effects) return canvas;
  if (p.dead) dissolve(t);
  if (p.bite && i >= 18 && i < 24) {
    const k = (i - 18) / 6;
    pivot(235, -85, -0.25, () => {
      g.scale(1 - k, 1 - k);
      shape(
        "M-67 1L-7 -4L-21 -48L1 -6L19 -20L7 0L33 2L7 6L15 42L-2 8L-27 24L-11 4Z",
        red,
      );
      shape("M-50 0L0 -2L-11 -29L5 1L9 25L-3 3Z", cream);
    });
    motes(226, -88, 16, 27, k, 27);
  }
  if (p.run)
    for (const [x, offset] of [
      [35, 0.29],
      [-78, 0.68],
    ]) {
      const d = (t + 1 - offset) % 1;
      if (d < 0.49) dust(x - 100 * d, d * 2);
    }
  if (p.bite && i >= 9 && i < 20) dust(-61, (i - 9) / 11);
  if (p.bite && i >= 21 && i < 33) dust(155, (i - 21) / 12);
  if (p.dead && i >= 10 && i < 24) dust(-31, (i - 10) / 14);
  return canvas;
}
mkdirSync(temp, { recursive: true });
const looped = (name) => name === "idle" || name === "run";

function board(canvas, frame, name, i) {
  g = canvas.getContext("2d");
  const sky = g.createRadialGradient(245, 175, 32, 245, 175, 300);
  sky.addColorStop(0, "#153436");
  sky.addColorStop(0.72, "#0b2125");
  sky.addColorStop(1, "#041317");
  g.fillStyle = sky;
  g.fillRect(0, 0, 500, 320);
  const p = pose(name, looped(name) ? i / clips[name] : i);
  const x = (p.bite ? 220 : 276) + 0.9 * p.x;
  const fade = p.dead ? 1 - sat((i - 19) / 12) : 1;
  g.globalAlpha = fade;
  oval(x - 7, 278, 116 + p.lift * 0.7, 8, "#040e12");
  oval(x + 2, 278, 99 + p.lift * 0.6, 4, "#020a0e");
  g.globalAlpha = 1;
  g.drawImage(frame, 0, 0);
}
function flipped(src) {
  const mirror = createCanvas(500, 320);
  const ctx = mirror.getContext("2d");
  ctx.translate(500, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return mirror;
}
const put = (filename, canvas) =>
  writeFileSync(filename, canvas.toBuffer("image/png"));
const metadata = {
  art_source: "code",
  placeholder: false,
  disclosure: "code-drawn, no image model",
  sha256: createHash("sha256")
    .update(readFileSync(process.argv[1]))
    .digest("hex"),
  direction: ["right", "left"],
  fps: 25,
  actions: {},
};
const thumbnail = createCanvas(8 * 72, 4 * 48);
const thumb = thumbnail.getContext("2d");
thumb.fillStyle = "#0c2022";
thumb.fillRect(0, 0, thumbnail.width, thumbnail.height);
function encode(name, frames, mode) {
  const pair = mode === "both";
  const path = join(output, pair ? name + ".gif" : name + "-" + mode + ".gif");
  const input = join(temp, name, mode, "frame-%03d.png");
  const last = looped(name) ? 4 : mode === "both" ? 64 : 4;
  execFileSync(ffmpeg, [
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    "-framerate",
    "25",
    "-i",
    input,
    "-frames:v",
    String(frames),
    "-filter_complex",
    "[0:v]split[s][a];[s]palettegen=stats_mode=full:max_colors=192:reserve_transparent=0[p];[a][p]paletteuse=dither=none",
    "-loop",
    looped(name) || pair ? "0" : "-1",
    "-final_delay",
    String(last),
    path,
  ]);
}
if (ffmpeg) mkdirSync(output, { recursive: true });
for (const [name, num] of Object.entries(clips)) {
  const row = createCanvas(1000, 320);
  const ctx = row.getContext("2d");
  const times = {
    idle: [0, 7, 12, 18, 25, 34, 36, 45],
    run: [0, 2, 4, 6, 8, 10, 12, 13],
    bite: [0, 8, 13, 16, 18, 22, 29, 33],
    death: [0, 2, 5, 8, 11, 15, 19, 23],
  }[name];
  for (const mode of ["both", "left", "right", "body"])
    mkdirSync(join(temp, name, mode), { recursive: true });
  let padding = 99;
  for (let i = 0; i < num; i++) {
    const frame = render(name, i);
    const key = "frame-" + String(i).padStart(3, "0") + ".png";
    const rgba = frame.getContext("2d").getImageData(0, 0, 500, 320).data;
    for (let n = 3; n < rgba.length; n += 4)
      if (rgba[n] > 128) {
        const x = (n >> 2) % 500,
          y = Math.floor(n / 2000);
        padding = Math.min(padding, x, y, 499 - x, 319 - y);
      }
    put(join(temp, name, "body", key), render(name, i, false));
    const right = createCanvas(500, 320);
    board(right, frame, name, i);
    const left = flipped(right);
    const both = createCanvas(1000, 320);
    const b = both.getContext("2d");
    b.drawImage(right, 0, 0);
    b.drawImage(left, 500, 0);
    for (const [mode, canvas] of Object.entries({ both, left, right }))
      put(join(temp, name, mode, key), canvas);
    const n = times.indexOf(i);
    if (n >= 0) {
      ctx.drawImage(right, (n % 4) * 250, Math.floor(n / 4) * 160, 250, 160);
      thumb.drawImage(
        frame,
        n * 72,
        Object.keys(clips).indexOf(name) * 48,
        68,
        44,
      );
    }
  }
  if (padding < 10) throw Error("Frame too close to the edge: " + name);
  const info = { frames: num, loop: looped(name), padding };
  if (looped(name)) {
    const first = render(name, 0).toBuffer("image/png");
    if (!render(name, num).toBuffer("image/png").equals(first))
      throw Error("non-periodic " + name);
    info.seam = "periodic";
    info.skullScale = "constant";
    const floor = Array.from({ length: num }, (_, i) => {
      const { feet, lift } = pose(name, i / num);
      return feet.map(([, y]) => Math.abs(lift + y) < 0.5);
    });
    if (name === "idle" && floor.some((paws) => paws.includes(false)))
      throw Error("Idle contact");
    if (
      name === "run" &&
      (![0, 1, 2, 3].every((k) => floor.some((p) => p[k])) ||
        !floor.some((p) => p.every((v) => !v)))
    )
      throw Error("Missing gallop phase");
  }
  metadata.actions[name] = info;
  console.log(name, info);
  put(join(temp, name + ".png"), row);
  if (ffmpeg)
    for (const mode of ["left", "right", "both"]) encode(name, num, mode);
}
put(join(temp, "size.png"), thumbnail);
if (ffmpeg)
  writeFileSync(
    join(output, "codeart-meta.json"),
    JSON.stringify(metadata, null, 2) + "\n",
  );
