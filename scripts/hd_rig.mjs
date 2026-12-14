// Shared HD animation baker. Rig drawings use 627 × 627 local coordinates.
// Original relaxed hands pivot at the shoulders, with a fixed ground anchor.
import { createCanvas, Path2D } from "@napi-rs/canvas";
import { writeFile } from "node:fs/promises";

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
function leg(ctx, rig, i, step, wave, facing, bob) {
  const [cx, cy] = rig.root, [ax, ay, x, y, w, h] = rig.shoes[i];
  const dx = Math.cos(facing), dy = Math.sin(facing);
  // cos(t) advances from -1 to +1 when sin(t) is negative.
  const lift = Math.max(0, -wave);
  const ankleX = cx + rig.stance[i] * (1 - Math.abs(dx * step)) + dx * step * 96;
  const ankleY = cy - (y + h - ay) - lift * (45 - 11*Math.abs(dy)) + dy * step * 21;
  const hx = cx + rig.hips[i], hy = cy - (rig.hipHeight ?? 167) + bob;
  const bend = Math.sqrt(Math.max(0, 74 ** 2 - ((ankleX - hx) ** 2 + (ankleY - hy) ** 2) / 4));
  const kneeX = (hx + ankleX) / 2 + dx * bend * (.06 + .74 * lift);
  const kneeY = (hy + ankleY) / 2 + dy * bend * .16;
  const seg = (x0,y0,x1,y1,width,color) => {
    ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x1,y1);
    ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
  };
  ctx.save();
  ctx.lineCap = "round";
  const far = dx > .4 && i === 1;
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

// The source drawing already has open fingers, sleeves and wrist details.
// Use the original linework on swinging arms, filling the dress underneath.
function splitArms(rig) {
  const body = rig.body.getContext("2d");
  for (const [i,mask] of (rig.armMasks ?? []).entries()) {
    const arm = layer(), brush = arm.getContext("2d");
    const outline = new Path2D(mask);
    brush.clip(outline);
    brush.drawImage(rig.ref,0,0);
    body.save();
    body.clip(outline);
    body.globalCompositeOperation = "source-atop";
    for (const patch of rig.fill) path(body,...patch);
    body.restore();
    rig.arms.push({image:arm,pivot:rig.shoulders[i]});
  }
  return rig;
}

function swing(c, arm, angle, rise) {
  const [x,y] = arm.pivot;
  c.save();
  c.translate(x,y-rise);
  c.rotate(angle*rad);
  c.drawImage(arm.image,-x,-y);
  c.restore();
}

export async function bake({id, rigs, layers, height, drawExtras}) {
  const scale = 68 / height;
  const views = [0,2,6].map(key=>splitArms({...layers(rigs[key]),arms:[]}));
  const atlas = createCanvas(CELL * STEPS, CELL * 8);
  const sheet = atlas.getContext("2d");
  const tile = createCanvas(CELL*4,CELL*4), c = tile.getContext("2d");
  const down = createCanvas(CELL*2,CELL*2), half = down.getContext("2d");
  const meta = {cell:CELL, size:SIZE, anchor:ROOT, fps:{idle:7, walk:24}, directions:[]};

  function draw(rig, dir, type, n, row) {
    const walking = type === "walk";
    const phase = TAU*n/STEPS, side = dir===0 || dir===2;
    const facing = side ? 0 : dir*Math.PI/2;
    const step = walking ? Math.cos(phase) : 0;
    const wave = walking ? Math.sin(phase) : 0;
    const bob = walking ? 7*Math.cos(2*phase) : 5*Math.sin(phase);
    const lean = walking ? (side ? 2.6+step : -wave*1.5) : .4*Math.sin(phase);
    const [cx,cy] = rig.root;
    c.clearRect(0,0,tile.width,tile.height);
    c.save();
    c.scale(tile.width/SIZE,tile.height/SIZE);
    c.translate(...ROOT);
    c.scale(dir===2 ? -scale : scale,scale);
    c.translate(-cx,-cy);
    for (const i of [1,0]) {
      const sign = i ? -1 : 1;
      leg(c,rig,i,step*sign,wave*sign,facing,bob);
    }
    c.translate(cx+(side ? 0 : wave*6),cy-187+bob);
    c.rotate(lean*rad);
    c.translate(-cx,187-cy);
    drawExtras?.(c,rig,type,n);
    const beat = walking ? Math.cos(phase-.24) : 0;
    if (side && walking) {
      // The far arm swings through the gap beyond the front of the torso.
      c.save();
      c.translate(4,0);
      swing(c,rig.arms[0],-22*beat-6,0);
      c.restore();
    }
    c.drawImage(rig.body,0,0);
    if (!walking && n===9) rig.eyes?.forEach(eye=>blink(c,eye));
    for (const [i,arm] of rig.arms.entries()) {
      const swingPhase = (i ? -1 : 1)*beat;
      const angle = walking ? (side ? 23*beat-1 : swingPhase*4) : (i ? -1 : 1)*Math.sin(phase-.4);
      swing(c,arm,angle,side ? 0 : Math.max(0,swingPhase)*7);
    }
    c.restore();
    half.clearRect(0,0,down.width,down.height);
    half.drawImage(tile,0,0,down.width,down.height);
    sheet.drawImage(down,n*CELL,row*CELL,CELL,CELL);
    return {row,column:n};
  }

  // Clockwise, starting with east. West uses the mirrored profile.
  for (const [dir,rig] of [views[0],views[1],views[0],views[2]].entries()) {
    const tracks = {};
    for (const [i,type] of ["idle","walk"].entries()) {
      tracks[type] = Array.from({length:STEPS}, (_,n)=>draw(rig,dir,type,n,dir*2+i));
    }
    meta.directions.push(tracks);
  }
  await writeFile("public/sprites/"+id+".webp",await atlas.encode("webp",94));
  await writeFile("public/sprites/"+id+".json",JSON.stringify(meta));
}
