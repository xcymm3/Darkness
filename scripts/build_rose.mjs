// Bake the HD actor in local 627px art coordinates. Each leg and the weapon arm
// have separate joint chains. The world-space foot anchor never follows the bob.
import { createCanvas, loadImage, Path2D } from "@napi-rs/canvas";
import { writeFile } from "node:fs/promises";
import { strict as assert } from "node:assert";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const folder = "art/rose-motion";
const turn = await loadImage(folder + "/views.png");
const front = await loadImage("art/rose-chibi-hd/sprite/master_rgba.png");
const CELL = 160, SIZE = 96, STEPS = 12, ROOT = [48, 82], SCALE = 68 / 566;
const TAU = Math.PI * 2, rad = Math.PI / 180;
const ink = "#311423";
const atlas = createCanvas(CELL * STEPS, CELL * 24);
const sheet = atlas.getContext("2d");
const AA = 4;
const tile = createCanvas(CELL * AA, CELL * AA);
const down = createCanvas(CELL * 2, CELL * 2);
const half = down.getContext("2d");
const meta = {
  cell: CELL, size: SIZE, anchor: ROOT, fps: { idle: 7, walk: 19 }, impactFrame: 5, gripRadius: 1.7,
  directions: [], weapons: { sword: { grip: [9, 12] }, axe: { grip: [9, 18] } },
};
const path = (ctx, d, color, width = 0, stroke = ink) => {
  const p = new Path2D(d);
  if (color) { ctx.fillStyle = color; ctx.fill(p); }
  if (width) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(p); }
};
const layer = () => createCanvas(627, 627);

// Local pivots, hemline occlusion masks, shoe crops (ankle, bounding box,
// rotation), sleeve backfills and eye curves for each of the five drawings.
const rigs = {
  0: { slot: 1, root: [299, 580], shoulder: [307, 273], rest: [328, 368], carry: 34,
    hem: "M0 0H627V460H326L291 457L267 454L244 446L222 446H0Z",
    shoes: [[288, 537, 264, 529, 90, 53], [288, 537, 264, 529, 90, 53]],
    hips: [-12, 10], stance: [-17, 18],
    fill: [
      ["M282 261Q308 244 325 278L340 320L295 360L268 353Z", "#f8dfd3"],
      ["M292 318L345 320L350 413L274 420Z", "#43354c", 3],
      ["M305 321L314 322L312 415L293 424Z", "#32283d"],
      ["M269 255L282 260Q298 313 274 365L252 372Z", "#9d4e5c"],
    ],
    eyes: [[350, 174, 23, 23]] },
  1: { slot: 0, root: [355, 583], shoulder: [331, 272], rest: [325, 375], carry: 27,
    hem: "M0 0H627V446L438 443L414 454L372 460L328 458L302 453L281 445H0Z",
    shoes: [[325, 536, 301, 530, 62, 54], [380, 525, 363, 518, 73, 56]],
    hips: [-18, 21], stance: [-30, 27],
    fill: [
      ["M312 262Q326 248 344 277L345 333L296 378L293 333Z", "#ae5962"],
      ["M326 275L344 276L351 321L322 327Z", "#f9dfd2"],
      ["M328 317L348 319L347 407L297 416Z", "#45354b", 3],
      ["M337 324L347 323L320 412L305 419Z", "#31273b"],
    ],
    eyes: [[371, 176, 29, 22], [427, 169, 14, 21]] },
  2: { root: [318, 583], shoulder: [368, 284], rest: [393, 395], carry: 42,
    hem: "M0 0H627V464H400L367 478L322 481L278 478L238 465H0Z",
    shoes: [[284, 539, 259, 531, 49, 53], [348, 539, 325, 531, 49, 53]],
    hips: [-25, 24], stance: [-34, 31],
    fill: [
      ["M367 276L385 310L405 348L395 390L365 362Z", "#ac505e"],
      ["M360 289L372 290L380 342L363 341Z", "#fce5d8"],
      ["M359 338L368 335L398 416L382 426Z", "#433449", 3],
    ],
    eyes: [[276, 190, 31, 23], [360, 182, 30, 24]] },
  7: { slot: 2, root: [351, 585], shoulder: [403, 271], rest: [429, 371], carry: -32,
    hem: "M0 0H627V444H437L409 455L363 461L321 458L277 451H0Z",
    shoes: [[325, 539, 295, 531, 55, 45], [372, 546, 349, 536, 79, 51]],
    hips: [-20, 19], stance: [-27, 22],
    fill: [
      ["M390 256L412 257L434 345L426 373L397 367L384 314Z", "#a45962"],
      ["M387 340L411 333L434 406L415 416Z", "#37283e", 3],
      ["M388 289Q409 333 377 363L363 369Z", "#d87780"],
    ] },
  6: { slot: 3, root: [279, 585], shoulder: [341, 270], rest: [389, 390], carry: -46,
    hem: "M0 0H627V446H366L327 455L276 460L230 456L191 445H0Z",
    shoes: [[244, 542, 217, 535, 53, 52], [315, 542, 289, 535, 52, 52]],
    hips: [-25, 26], stance: [-35, 36],
    fill: [["M341 377L361 373L378 426L351 422Z", "#3c2e42"]] },
};

function layers(rig) {
  const ref = layer(), c = ref.getContext("2d");
  if (rig.slot == null) c.drawImage(front, -54, -81, 735, 735);
  else c.drawImage(turn, rig.slot % 2 * 627, Math.floor(rig.slot / 2) * 627, 627, 627, 0, 0, 627, 627);
  const body = layer(), b = body.getContext("2d");
  b.clip(new Path2D(rig.hem));
  b.drawImage(ref, 0, 0);
  b.globalCompositeOperation = "source-atop";
  for (const patch of rig.fill) path(b, ...patch);
  // Back-facing hands are hidden by the hair, so trim only the exposed fingers.
  if (rig.slot === 3 || rig.slot === 2) {
    b.globalCompositeOperation = "destination-out";
    path(b, rig.slot === 3 ? "M351 374L389 362V410L362 409Z" : "M411 330L452 318V412H427Z", "#000");
  }
  return { ...rig, ref, body };
}

function blink(ctx, [x, y, w, h]) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 28, h / 23);
  path(ctx, "M-30 -10Q-2 -31 26 -16L27 8Q22 24 -7 22Q-26 15 -30 -10", "#ffe2d2");
  path(ctx, "M-27 0 Q-5 15 23 0Q3 21 -25 6Z", ink, 2);
  ctx.restore();
}

// Two-link knee solve. The planted ankle moves backward relative to the
// advancing pelvis. The passing foot lifts and rolls while the other bears weight.
function leg(ctx, rig, i, step, wave, lunge, facing, bob) {
  const [cx, cy] = rig.root, [ax, ay, x, y, w, h] = rig.shoes[i];
  const dx = Math.cos(facing), dy = Math.sin(facing);
  // cos(t) advances from -1 to +1 when sin(t) is negative.
  const lift = Math.max(0, -wave);
  const ankleX = cx + rig.stance[i] + dx * (step * 78 + lunge * (i ? 35 : -11));
  const ankleY = cy - (y + h - ay) - lift * 43 + dy * step * 13 - (i === 1 && dy > 0 && dx > .3 ? 8 : 0);
  const hx = cx + rig.hips[i] + dx * lunge * 22, hy = cy - 167 + bob;
  const bend = Math.sqrt(Math.max(0, 74 ** 2 - ((ankleX - hx) ** 2 + (ankleY - hy) ** 2) / 4));
  const kneeX = (hx + ankleX) / 2 + dx * bend * (.06 + .74 * lift);
  const kneeY = (hy + ankleY) / 2 + dy * bend * .16;
  const seg = (x0,y0,x1,y1,width,color) => {
    ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x1,y1);
    ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
  };
  ctx.save();
  ctx.lineCap = "round";
  const far = dx > .4 && (rig.slot === 2 ? !i : !!i);
  seg(hx,hy,kneeX,kneeY,42,ink);
  seg(kneeX,kneeY,ankleX,ankleY,37,ink);
  seg(hx,hy,kneeX,kneeY,35,far ? "#d9998e" : "#ffdac4");
  seg(kneeX,kneeY+12,ankleX,ankleY,37,ink);
  seg(kneeX,kneeY+12,ankleX,ankleY,30,far ? "#322331" : "#503541");
  ctx.translate(ankleX, ankleY);
  ctx.rotate(dx * .49 * lift);
  ctx.drawImage(rig.ref, x,y,w,h,x-ax,y-ay,w,h);
  ctx.restore();
}


// The puffy sleeve follows two quadratic curves through the elbow, with a
// separate striped cuff and closed hand. The handle pivots at the knuckles.
function arm(c, [sx, sy], [x, y], bend) {
  const length = Math.hypot(x-sx, y-sy);
  c.save();
  c.translate(sx,sy);
  c.rotate(Math.atan2(y-sy,x-sx) - Math.PI / 2);
  c.lineJoin = "round";
  const m = length * .5, end = length - 24;
  path(c, `M-16 -2 Q-2 -24 16 -3 Q${bend+17} ${m} 23 ${end-19} Q28 ${end-6} 14 ${end} L-15 ${end} Q-29 ${end-9} -22 ${end-21} Q${bend-18} ${m} -16 -2Z`, "#ffeade", 3.5);
  path(c, `M12 -3 Q${bend+13} ${m} 21 ${end-17} Q25 ${end-6} 11 ${end} L-13 ${end} Q-23 ${end-6} -20 ${end-13} Q-10 ${end+1} -4 ${end-15} Q4 ${end-28} 10 ${end-10} Q17 ${end-19} 11 ${end-26}Z`, "#e7b9b0");
  c.translate(0, length);
  path(c, "M-11 -12L-14 1Q-14 12 -2 14L8 13Q18 10 14 -3L9 -13Z", "#ffdbc8", 3.5);
  path(c, "M-10 3Q-4 -3 6 1M-4 7L6 6", null, 2, "#b67569");
  path(c, "M-17 -30L17 -30L16 -10L-16 -10Z", "#40344a", 3.5);
  path(c, "M-15 -25H15M-15 -17H15", null, 3, "#ffeada");
  c.restore();
}

// Key poses: ready, overhead anticipation, contact, follow-through, recovery.
// Angles are absolute screen-space angles; frame 5 is the damage key.
const strikes = {
  0: [[408, 193,-76], [454,267,0], [362,384,72]],
  1: [[233, 211,-98], [422,343,45], [318,394,118]],
  2: [[490, 261,-18], [373,402,90], [246,336,168]],
  7: [[346, 190,-141], [493,197,-45], [515,315,14]],
  6: [[430, 341,-12], [386,175,-90], [227,233,-166]],
};
const recoil = [0,-.22,-.57,-.62,-.14,1,1.12,.85,.54,.26,.07,0];
const pitch = [0,-6,-11,-13,-3,12,16,12,7,4,1,0];
const blend = (a,b,t) => a.map((n,k) => n+(b[k]-n)*t);
function sample(rig, dir, type, n) {
  const a = TAU * n / STEPS, facing = dir * Math.PI/4;
  const attack = type === "attack", walk = type === "walk";
  const step = walk ? Math.cos(a) : 0, wave = walk ? Math.sin(a) : 0;
  const dx = Math.cos(facing), dy = Math.sin(facing);
  const lunge = attack ? recoil[n] : 0;
  const bob = walk ? 8 * Math.cos(2*a) : attack ? lunge*13 : Math.sin(a)*6;
  const lean = attack ? pitch[n]*(dx+.28*dy) : walk ? 4*dx+step*1.8 : .85*Math.sin(a);
  const shift = lunge * dx * 34 + (walk ? wave*dy*9 : 0);
  const rest = [...rig.rest, rig.carry];
  let pose = rest;
  if (attack) {
    const [up, hit, down] = strikes[dir];
    const poses = [rest, blend(rest,up,.33), blend(rest,up,.85), up,
      blend(up,hit,.52), hit, blend(hit,down,.57), down, down,
      blend(down,rest,.35), blend(down,rest,.8), rest];
    pose = poses[n];
  } else if (walk) {
    pose = [rest[0] - step*dx*48 + step*dy*11, rest[1] - step*dy*18 - step**2*11, rig.carry - 13*step];
  } else {
    pose = [rest[0]+4*Math.sin(a), rest[1]+3*Math.cos(a), rig.carry+4*Math.sin(a)];
  }
  return { step,wave,bob,lean,shift,lunge,facing,pose };
}

function draw(rig, dir, mirrored, type, n, row) {
  const { step,wave,bob,lean,shift,lunge,facing,pose } = sample(rig,dir,type,n);
  const [cx,cy] = rig.root;
  const c = tile.getContext("2d");
  const destX = n*CELL, destY = row*CELL;
  c.save();
  c.clearRect(0, 0, tile.width, tile.height);
  c.scale(tile.width / SIZE, tile.width / SIZE);
  c.translate(...ROOT);
  c.scale(mirrored ? -SCALE : SCALE,SCALE);
  c.translate(-cx,-cy);
  const near = dir === 7 ? 1 : 0;
  for (const i of [1-near,near]) {
    const side = i === near ? 1 : -1;
    leg(c,rig,i,step*side,wave*side,lunge,facing,bob);
  }
  c.translate(cx+shift,cy-187+bob);
  c.rotate(lean*rad);
  c.translate(-cx,187-cy);
  const sleeve = () => arm(c,rig.shoulder,pose, type === "attack" ? 17 : 5);
  if (dir === 6) sleeve();
  c.drawImage(rig.body,0,0);
  if (type === "idle" && n === 9) rig.eyes?.forEach(eye => blink(c, eye));
  if (dir !== 6) sleeve();
  const m = c.getTransform();
  const grip = [(m.a*pose[0]+m.c*pose[1]+m.e)*SIZE/tile.width,
    (m.b*pose[0]+m.d*pose[1]+m.f)*SIZE/tile.height].map(x=> +x.toFixed(2));
  c.restore();
  half.clearRect(0,0,down.width,down.height);
  half.drawImage(tile,0,0,down.width,down.height);
  sheet.drawImage(down,destX,destY,CELL,CELL);
  assert(grip.every(v => v > 0 && v < SIZE));
  const angle = mirrored ? 180 - pose[2] : pose[2];
  return { row, column:n, grip, angle:+angle.toFixed(2), behind:dir === 6 || (dir === 7 && type === "attack" && n >= 2 && n < 5) };
}

for (const dir of Object.keys(rigs)) rigs[dir] = layers(rigs[dir]);
for (const [d,source] of [0,1,2,1,0,7,6,7].entries()) {
  const actions = {};
  for (const [i,type] of ["idle","walk","attack"].entries()) {
    actions[type] = Array.from({length:STEPS}, (_,n) => draw(rigs[source],source,source!==d,type,n,d*3+i));
  }
  meta.directions.push(actions);
}
await writeFile("public/sprites/rose.webp", await atlas.encode("webp",94));
await writeFile("public/sprites/rose.json",JSON.stringify(meta));
const preview = createCanvas(8*152,3*152), p = preview.getContext("2d");
p.fillStyle = "#28232c"; p.fillRect(0,0,preview.width,preview.height);
for (let d=0;d<8;d++) {
  for (const [i,n] of [0,2,5].entries()) {
    p.drawImage(atlas,n*CELL,(d*3+i)*CELL,CELL,CELL,d*152,i*152,152,152);
  }
}
await writeFile(folder+"/body-check.png",preview.toBuffer("image/png"));
const hood = await loadImage("public/sprites/body.png");
for (const [id, photo, x, y, size] of [
  ["rose", front, 315, 127, 403], ["hood", hood, 28, 186, 32],
]) {
  const icon = createCanvas(96, 96), brush = icon.getContext("2d");
  brush.imageSmoothingEnabled = id === "rose";
  brush.drawImage(photo, x, y, size, size, 0, 0, 96, 96);
  await writeFile("public/sprites/" + id + "-portrait.png", icon.toBuffer("image/png"));
}

