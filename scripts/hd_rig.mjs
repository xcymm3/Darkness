// Shared HD animation baker. Rig drawings use 627 × 627 local coordinates.
// Legs and the weapon arm follow separate joint chains with a fixed foot anchor.
import { createCanvas, Path2D } from "@napi-rs/canvas";
import { writeFile } from "node:fs/promises";
import { strict as assert } from "node:assert";

const CELL = 160, SIZE = 96, STEPS = 12, ROOT = [48, 82];
const TAU = Math.PI * 2, rad = Math.PI / 180;
const ink = "#311423";
export const path = (ctx, d, color, width = 0, stroke = ink) => {
  const p = new Path2D(d);
  if (color) { ctx.fillStyle = color; ctx.fill(p); }
  if (width) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(p); }
};
export const layer = () => createCanvas(627, 627);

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
  const hx = cx + rig.hips[i] + dx * lunge * 22, hy = cy - (rig.hipHeight ?? 167) + bob;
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
  if (rig.stocking) {
    rig.stocking(ctx, seg, far, hx, hy, kneeX, kneeY, ankleX, ankleY);
  } else {
    seg(hx,hy,kneeX,kneeY,42,ink);
    seg(kneeX,kneeY,ankleX,ankleY,37,ink);
    seg(hx,hy,kneeX,kneeY,35,far ? "#d9998e" : "#ffdac4");
    seg(kneeX,kneeY+12,ankleX,ankleY,37,ink);
    seg(kneeX,kneeY+12,ankleX,ankleY,30,far ? "#322331" : "#503541");
  }
  ctx.translate(ankleX, ankleY);
  ctx.rotate(dx * .49 * lift);
  ctx.drawImage(rig.ref, x,y,w,h,x-ax,y-ay,w,h);
  ctx.restore();
}

const recoil = [0,-.22,-.57,-.62,-.14,1,1.12,.85,.54,.26,.07,0];
const pitch = [0,-6,-11,-13,-3,12,16,12,7,4,1,0];
const blend = (a,b,t) => a.map((n,k) => n+(b[k]-n)*t);
function sample(rig, dir, type, n, strikes) {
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

export async function bake({ id, folder, rigs, layers, arm, strikes, height, drawExtras }) {
  const scale = 68 / height;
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
  function draw(rig, dir, mirrored, type, n, row) {
    const { step,wave,bob,lean,shift,lunge,facing,pose } = sample(rig,dir,type,n,strikes);
    const [cx,cy] = rig.root;
    const c = tile.getContext("2d");
    const destX = n*CELL, destY = row*CELL;
    c.save();
    c.clearRect(0, 0, tile.width, tile.height);
    c.scale(tile.width / SIZE, tile.width / SIZE);
    c.translate(...ROOT);
    c.scale(mirrored ? -scale : scale,scale);
    c.translate(-cx,-cy);
    const torsoTransform = () => {
      c.translate(cx+shift,cy-187+bob);
      c.rotate(lean*rad);
      c.translate(-cx,187-cy);
    };
    if (drawExtras) {
      c.save();
      torsoTransform();
      drawExtras(c, rig, type, n, lean, lunge);
      c.restore();
    }
    const near = dir === 7 ? 1 : 0;
    for (const i of [1-near,near]) {
      const side = i === near ? 1 : -1;
      leg(c,rig,i,step*side,wave*side,lunge,facing,bob);
    }
    torsoTransform();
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
  await writeFile(`public/sprites/${id}.webp`, await atlas.encode("webp",94));
  await writeFile(`public/sprites/${id}.json`,JSON.stringify(meta));
  const preview = createCanvas(8*152,3*152), p = preview.getContext("2d");
  p.fillStyle = "#28232c"; p.fillRect(0,0,preview.width,preview.height);
  for (let d=0;d<8;d++) {
    for (const [i,n] of [0,2,5].entries()) {
      p.drawImage(atlas,n*CELL,(d*3+i)*CELL,CELL,CELL,d*152,i*152,152,152);
    }
  }
  await writeFile(folder+"/body-check.png",preview.toBuffer("image/png"));
}
