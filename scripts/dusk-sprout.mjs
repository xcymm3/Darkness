// Standalone preview rig for Dusk Sprout. No game imports or engine assets.
// node scripts/dusk-sprout.mjs <scratch-dir> [ffmpeg] [output-dir]
import { createCanvas, Path2D } from "@napi-rs/canvas";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const [, , temp, ffmpeg, output = "design/ux/dusk-sprout"] = process.argv;
import { draw, clips, pose } from '../src/game/duskSprout.js'
globalThis.Path2D = Path2D
function render(action, i, effects = true) {
  const canvas = createCanvas(500, 320)
  draw(canvas.getContext('2d'), action, i, effects, true)
  return canvas
}
mkdirSync(temp, { recursive: true });
const looped = (name) => name === "idle" || name === "run";

function board(canvas, frame, name, i) {
  const g = canvas.getContext("2d");
  function oval(x,y,w,h,color){g.beginPath();g.ellipse(x,y,w,h,0,0,2*Math.PI);g.fillStyle=color;g.fill()}
  const sky = g.createRadialGradient(245, 175, 32, 245, 175, 300);
  sky.addColorStop(0, "#153436");
  sky.addColorStop(0.72, "#0b2125");
  sky.addColorStop(1, "#041317");
  g.fillStyle = sky;
  g.fillRect(0, 0, 500, 320);
  const p = pose(name, looped(name) ? i / clips[name] : i);
  const x = (p.bite ? 220 : 276) + 0.9 * p.x;
  const fade = p.dead ? 1 - Math.min(1,Math.max(0,(i-19)/12)) : 1;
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
    .update(readFileSync(new URL("../src/game/duskSprout.js",import.meta.url)))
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
