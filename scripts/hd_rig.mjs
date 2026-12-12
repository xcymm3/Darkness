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
  const ankleX = cx + rig.stance[i] + dx * (step * 92 + lunge * (i ? 35 : -11));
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

// Key poses are wrist targets relative to the shoulder, not screen-space
// placements. Interpolate the reach and bearing separately to avoid a wrist
// passing through the shoulder when it crosses from backswing to recovery.
const drive = [0,-.12,-.36,-.43,.19,1,.98,.72,.45,.21,.05,0];
const pitch = [0,-2,-6,-8,1,10,12,10,6,3,1,0];
function tween([ax,ay,a],[bx,by,b],t) {
  const start = Math.atan2(ay,ax);
  const delta = Math.atan2(ax*by-ay*bx,ax*bx+ay*by);
  const r = (1-t)*Math.hypot(ax,ay)+t*Math.hypot(bx,by);
  return [Math.cos(start+delta*t)*r,Math.sin(start+delta*t)*r,a+(b-a)*t];
}

// Normalised shoulder-to-hand offsets, plus staff rotation. Lift, channel,
// extend on frame 5, recoil, then ease back upright. West mirrors east.
const casting = {
  0: [[.64,.60,-68],[.64,-.48,-103],[.97,.12,-7],[.78,.14,-31]],
  2: [[.81,.47,-80],[.83,-.26,-102],[.53,.80,32],[.73,.51,-10]],
  6: [[.86,.40,-73],[.91,-.18,-47],[.54,-.81,-87],[.76,-.43,-70]],
};
function sample(rig, dir, type, n, strikes, staffSpan) {
  const a = TAU * n / STEPS, facing = dir * Math.PI/4;
  const attack = type === "attack", walk = type === "walk";
  const step = walk ? Math.cos(a) : 0, wave = walk ? Math.sin(a) : 0;
  const dx = Math.cos(facing), dy = Math.sin(facing);
  if (staffSpan) {
    const [rest,lift,release,recoil] = casting[dir];
    const pose = attack ? [rest, tween(rest,lift,.44), tween(rest,lift,.87), lift,
      tween(lift,release,.37), release, tween(release,recoil,.45), recoil,
      tween(recoil,rest,.18), tween(recoil,rest,.56), tween(recoil,rest,.88), rest][n] : rest;
    const focus = attack ? [0,-.22,-.43,-.5,-.18,1,.58,.24,.08,0,0,0][n] : 0;
    const bob = walk ? Math.cos(2*a)*7 : attack ? focus*6 : Math.sin(a)*5;
    const lean = attack ? focus*(dx*8 + dy*3) : walk ? 3*dx+step : .6*Math.sin(a);
    const target = [pose[0]*staffSpan + step*5, pose[1]*staffSpan - bob*.4,
      pose[2] - lean + (attack ? 0 : 2.4*Math.sin(a))];
    return {step,wave,bob,lean,shift:focus*dx*18 + wave*dy*5,lunge:focus*.35,facing,target};
  }
  const lunge = attack ? drive[n] : 0;
  const bob = walk ? 7*Math.cos(2*a) : attack ? 9*lunge : Math.sin(a)*5;
  const lean = attack ? pitch[n]*(dx+.38*dy) : walk ? 3*dx+step*1.4 : .65*Math.sin(a);
  const shift = lunge*dx*27 + wave*dy*6;
  const [rest, windup, hit, finish] = strikes[dir];
  let target;
  if (attack) {
    target = [rest, tween(rest,windup,.31), tween(rest,windup,.79), windup,
      tween(windup,hit,.42), hit, tween(hit,finish,.65), finish,
      tween(finish,rest,.16), tween(finish,rest,.44), tween(finish,rest,.76), rest][n];
  } else {
    // Carry close to the waist. Let the elbow counter the stride, with a
    // small delayed change in blade pitch rather than a full arm swing.
    const swing = walk ? Math.cos(a-.35) : 0;
    target = [rest[0]-swing*dx*14 + wave*dy*4,
      rest[1]-swing*dy*10 - bob*.46,
      rest[2] + (walk ? 3*Math.cos(a-.8) : 1.25*Math.sin(a)) - lean];
  }
  return {step,wave,bob,lean,shift,lunge,facing,target};
}

function solveArm([sx,sy],[dx,dy],span,bend) {
  const r = Math.hypot(dx,dy);
  assert(r > 0 && r <= span, "wrist outside the arm span");
  const offset = bend*Math.sqrt(span*span-r*r)/2;
  return {
    shoulder: [sx,sy],
    elbow: [sx+dx/2-dy/r*offset, sy+dy/2+dx/r*offset],
    hand: [sx+dx,sy+dy],
  };
}

// Draw a connected upper arm and forearm with rounded, overlapping joints.
// The cuff and gold armband are attached to their own rotating segments.
export function drawArm(ctx, {shoulder,elbow,hand}, style) {
  const {line, cloth, shadow, width, decorate} = style;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const stroke = (color, thickness, ox=0, oy=0) => {
    ctx.beginPath();
    ctx.moveTo(shoulder[0]+ox,shoulder[1]+oy);
    ctx.lineTo(elbow[0]+ox,elbow[1]+oy);
    ctx.lineTo(hand[0]+ox,hand[1]+oy);
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.stroke();
  };
  stroke(line,width+7);
  stroke(shadow,width);
  stroke(cloth,width*.8,-1,-width*.09);
  for (const [p,q,upper] of [[shoulder,elbow,true],[elbow,hand,false]]) {
    ctx.save();
    ctx.translate(...p);
    ctx.rotate(Math.atan2(q[1]-p[1],q[0]-p[0])-Math.PI/2);
    decorate(ctx,upper,Math.hypot(q[0]-p[0],q[1]-p[1]));
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(...hand,19,0,TAU);
  ctx.fillStyle="#ffe4d2";ctx.fill();
  ctx.strokeStyle=line;ctx.lineWidth=3;ctx.stroke();
  ctx.restore();
}

export async function bake(options) {
  const rigs = {};
  for (const dir of [0,2,6]) rigs[dir] = options.layers(options.rigs[dir]);
  for (const staff of [false,true]) await bakeSet({...options,rigs},staff);
}

async function bakeSet({ id, folder, rigs, armStyle, span, strikes, height, drawExtras }, staff) {
  if (staff) id += "-staff";
  const scale = 68 / height;
  // Pack walking and planted attack legs beside the main grid. During a
  // moving strike the upper track can now play over the current stride.
  const feetWidth = 112, feetHeight = 80;
  const atlas = createCanvas(CELL * STEPS + 4*feetWidth, CELL * 12);
  const sheet = atlas.getContext("2d");
  const AA = 4;
  const tile = createCanvas(CELL * AA, CELL * AA);
  const down = createCanvas(CELL * 2, CELL * 2);
  const half = down.getContext("2d");
  const meta = {
    cell: CELL, size: SIZE, anchor: ROOT, fps: { idle: 7, walk: 24 }, impactFrame: 5,
    directions: [], feet: { width: feetWidth, height: feetHeight },
  };
  function draw(rig, dir, mirrored, type, n, row) {
    const { step,wave,bob,lean,shift,lunge,facing,target } = sample(rig,dir,type,n,strikes,staff ? span : 0);
    const [cx,cy] = rig.root;
    const c = tile.getContext("2d");
    const destX = n*CELL, destY = row*CELL;
    c.save();
    c.clearRect(0, 0, tile.width, tile.height);
    c.scale(tile.width / SIZE, tile.width / SIZE);
    c.translate(...ROOT);
    c.scale(mirrored ? -scale : scale,scale);
    c.translate(-cx,-cy);
    let feet;
    const near = 0;
    for (const i of [1-near,near]) {
      const side = i === near ? 1 : -1;
      leg(c,rig,i,step*side,wave*side,lunge,facing,bob);
    }
    if (type !== "idle") {
      // Two rows per direction, twelve cells each, four tiles per atlas row.
      const k = (Math.floor(row/3)*2 + (type==="attack" ? 1 : 0))*STEPS+n;
      feet = [CELL*STEPS+k%4*feetWidth, Math.floor(k/4)*feetHeight];
      half.clearRect(0,0,down.width,down.height);
      half.drawImage(tile,0,0,down.width,down.height);
      sheet.drawImage(down,CELL-feetWidth,(CELL-feetHeight)*2,feetWidth*2,feetHeight*2,
        ...feet,feetWidth,feetHeight);
      c.save();
      c.resetTransform();
      c.clearRect(0,0,tile.width,tile.height);
      c.restore();
    }
    c.translate(cx+shift,cy-187+bob);
    c.rotate(lean*rad);
    c.translate(-cx,187-cy);
    if (drawExtras) drawExtras(c, rig, type, n, lean, lunge);
    const joints = solveArm(rig.shoulder,target,span,dir===2 ? -1 : 1);
    const behind = dir===6;
    if (behind) drawArm(c,joints,armStyle);
    c.drawImage(rig.body,0,0);
    if (type === "idle" && n === 9) rig.eyes?.forEach(eye => blink(c, eye));
    if (!behind) drawArm(c,joints,armStyle);
    const m = c.getTransform();
    const project = ([x,y]) => [(m.a*x+m.c*y+m.e)*SIZE/tile.width,
      (m.b*x+m.d*y+m.f)*SIZE/tile.height].map(v=>+v.toFixed(3));
    const grip = project(joints.hand);
    c.restore();
    half.clearRect(0,0,down.width,down.height);
    half.drawImage(tile,0,0,down.width,down.height);
    sheet.drawImage(down,destX,destY,CELL,CELL);
    assert(grip.every(v => v > 0 && v < SIZE));
    const angle = mirrored ? 180 - target[2] : target[2];
    return {row,column:n,feet,grip,angle:+angle.toFixed(2),behind,mirror:mirrored,
      shoulder:project(joints.shoulder),elbow:project(joints.elbow)};
  }

  // Source poses retain their original eighth-turn keys. Emit right, down, left, up.
  for (const [d,source] of [0,2,0,6].entries()) {
    const actions = {};
    for (const [i,type] of ["idle","walk","attack"].entries()) {
      actions[type] = Array.from({length:STEPS}, (_,n) => draw(rigs[source],source,d===2,type,n,d*3+i));
    }
    meta.directions.push(actions);
  }
  await writeFile(`public/sprites/${id}.webp`, await atlas.encode("webp",94));
  await writeFile(`public/sprites/${id}.json`,JSON.stringify(meta));
  if (staff) return;
  const preview = createCanvas(4*152,3*152), p = preview.getContext("2d");
  p.fillStyle = "#28232c"; p.fillRect(0,0,preview.width,preview.height);
  for (let d=0;d<4;d++) {
    for (const [i,n] of [0,2,5].entries()) {
      const feet = meta.directions[d][["idle","walk","attack"][i]][n].feet;
      if (feet) p.drawImage(atlas,...feet,feetWidth,feetHeight,d*152+22.8,i*152+76,106.4,76);
      p.drawImage(atlas,n*CELL,(d*3+i)*CELL,CELL,CELL,d*152,i*152,152,152);
    }
  }
  await writeFile(folder+"/body-check.png",preview.toBuffer("image/png"));
}
