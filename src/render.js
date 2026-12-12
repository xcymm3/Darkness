import { BLADE, STAFF, weaponPoint } from "./blade.js";
import { HEIGHT, WEAPONS, WIDTH } from "./combat.js";
import { HEROES, RACK_X, EXIT_X } from "./campaign.js";

const BASE_URL = import.meta.env?.BASE_URL ?? "./";

function texture(name, format = "png") {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`无法载入 ${name}`));
    image.src = `${BASE_URL}sprites/${name}.${format}`;
  });
}

async function loadHero([id, { atlas, format }]) {
  const [response, body] = await Promise.all([
    fetch(`${BASE_URL}sprites/${atlas}.json`), texture(atlas, format),
  ]);
  if (!response.ok) throw new Error("无法载入角色动作");
  return [id, { metadata: await response.json(), body }];
}

export async function loadAssets() {
  const rigs = Object.entries(HEROES).flatMap(([id, hero]) => [
    [id, hero], [id + "-staff", { ...hero, atlas: hero.atlas + "-staff" }],
  ]);
  const [heroes, sword, textures] = await Promise.all([
    Promise.all(rigs.map(loadHero)), texture("sword"),
    Promise.all(["meadow","bestiary","gate","armory","staff","fireball"].map(async key =>
      [key, await texture(key, "webp")])),
  ]);
  return { heroes: Object.fromEntries(heroes), sword, ...Object.fromEntries(textures) };
}

function shadow(ctx, x, y, size) {
  ctx.fillStyle = "#07152975";
  ctx.beginPath();
  ctx.ellipse(x, y, size, 4, 0, 0, 2 * Math.PI);
  ctx.fill();
}

export function playerPose(game, metadata) {
  const p = game.player;
  const attack = game.attack;
  const action = attack ? "attack" : p.moving ? "walk" : "idle";
  const direction = attack?.direction ?? p.facing;
  const track = metadata.directions[direction][action];
  if (!attack) {
    const fps = metadata.fps[action];
    return track[Math.floor((p.moving ? p.walk : game.time) * fps) % track.length];
  }
  const { duration, impact } = WEAPONS[game.weapon].action;
  const progress = attack.elapsed / duration;
  // Align the contact pose with the damage tick.
  const contact = (metadata.impactFrame + .5) / track.length;
  const phase = progress < impact ? progress * contact / impact
    : contact + (progress - impact) * (1 - contact) / (1 - impact);
  return track[Math.min(track.length - 1, Math.floor(phase * track.length))];
}

// Sweep a tapered band from earlier tip positions to the current tip.
// Interpolating both grip and angle keeps the trail on the moving blade.
function drawTrail(ctx, track, frame) {
  if (frame < 4 || frame > 8) return;
  const length = BLADE.tip;
  const start = Math.max(3, frame-2);
  const points = [];
  for (let k=start;k<frame;k++) {
    const a = track[k], b = track[k+1];
    for (let j=0;j<6;j++) {
      const t = j/6;
      points.push({
        grip: a.grip.map((v,i)=>v+(b.grip[i]-v)*t),
        angle: a.angle + (b.angle-a.angle)*t,
      });
    }
  }
  points.push(track[frame]);
  ctx.save();
  const strength = [0.42,.92,.85,.55,.16][frame-4];
  for (const [width,alpha,color] of [[.58,.3,"#fff1a7"],[.1,.86,"#fff5ca"]]) {
    ctx.globalAlpha = strength*alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const pose of points) ctx.lineTo(...weaponPoint(pose));
    for (let i=points.length-1;i>=0;i--) {
      ctx.lineTo(...weaponPoint(points[i],length*(1-width*i/(points.length-1))));
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawHeld(ctx, pose, image, config, charge) {
  const { pivot:[x,y], size:[w,h] } = config;
  ctx.save();
  ctx.translate(...pose.grip);
  ctx.rotate(pose.angle * Math.PI/180);
  ctx.drawImage(image,-x,-y,w,h);
  if (charge > 0) {
    const glow = ctx.createRadialGradient(config.tip,0,0,config.tip,0,15*charge);
    glow.addColorStop(0,"#fffad0");
    glow.addColorStop(.34,"#ffb946db");
    glow.addColorStop(1,"#ff502000");
    ctx.fillStyle = glow;
    ctx.fillRect(config.tip-16,-16,32,32);
  }
  // Fingers wrap over the handle in the same local transform, regardless
  // of the source atlas scale. No second copy of the torso is involved.
  ctx.scale(1, pose.mirror ? -1 : 1);
  ctx.fillStyle = "#ffdfcd";
  ctx.strokeStyle = "#4c2931";
  ctx.lineWidth = .55;
  ctx.beginPath();
  ctx.moveTo(-2.15,-1.2);
  ctx.quadraticCurveTo(-1.95,-2.3,.7,-2.1);
  ctx.lineTo(2.2,-1.25);
  ctx.lineTo(2,1.4);
  ctx.quadraticCurveTo(0,2.8,-2.05,1.45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1.9,-.85);
  ctx.lineTo(.3,.18);
  ctx.lineTo(-.65,-.15);
  ctx.strokeStyle = "#b96e61";
  ctx.lineWidth = .43;
  ctx.stroke();
  ctx.restore();
}

export function drawPlayer(ctx, game, assets, hero) {
  const p = game.player;
  const attack = game.attack;
  const magic = game.weapon === "staff";
  const {body, metadata:m} = assets.heroes[magic ? hero + "-staff" : hero];
  const {cell, size, anchor, feet} = m;
  const pose = playerPose(game,m);
  const facing = attack?.direction ?? p.facing;
  const clips = m.directions[facing];
  const scale = size/cell;
  shadow(ctx,p.x,p.y,19);
  ctx.save();
  ctx.translate(p.x-anchor[0],p.y-anchor[1]);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const charge = magic && attack ? [0,.2,.4,.68,.88,1,.6,.25,0,0,0,0][pose.column] : 0;
  if (attack && !magic) drawTrail(ctx,clips.attack,pose.column);
  if (p.hurt > 0) ctx.globalAlpha = .78 + .17 * Math.sin(game.time * 16);
  if (pose.feet) {
    // The weapon tracks the target while the lower body continues its step.
    const steps = m.directions[p.moveDirection ?? facing].walk;
    const gait = attack && p.moving
      ? steps[Math.floor(p.walk*m.fps.walk)%steps.length] : pose;
    ctx.drawImage(body,...gait.feet,feet.width,feet.height,
      (size-feet.width*scale)/2,size-feet.height*scale,feet.width*scale,feet.height*scale);
  }
  if (pose.behind) drawHeld(ctx,pose,assets[game.weapon],magic ? STAFF : BLADE,charge);
  ctx.drawImage(body,pose.column*cell,pose.row*cell,cell,cell,0,0,size,size);
  if (!pose.behind) drawHeld(ctx,pose,assets[game.weapon],magic ? STAFF : BLADE,charge);
  ctx.restore();
}

// Mirror neighbouring patches so both edges match even at negative coordinates.
function drawGround(ctx, image, left, top) {
  const w = 768, h = 512;
  for (let row = Math.floor(top / h); row * h < top + HEIGHT; row++) {
    for (let col = Math.floor(left / w); col * w < left + WIDTH; col++) {
      const flipX = col & 1, flipY = row & 1;
      ctx.save();
      ctx.translate((col + flipX) * w, (row + flipY) * h);
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      ctx.drawImage(image, 0, 0, w, h);
      ctx.restore();
    }
  }
}

const portraits = [
  [55, 58, 416, 394, 32], [533, 59, 440, 396, 35], [1003, 70, 524, 374, 31],
  [8, 547, 495, 431, 41], [524, 539, 449, 438, 42], [999, 528, 526, 454, 84],
];

function drawEnemy(ctx, enemy, game, image) {
  const [sx, sy, sw, sh, h] = portraits[enemy.kind];
  const w = h * sw / sh;
  const bob = Math.sin(game.time * 9 + enemy.phase);
  const lift = enemy.boss || enemy.kind === 2 ? 6 + bob * 3 : Math.abs(bob) * 2;
  shadow(ctx, enemy.x, enemy.y, w * .32);
  ctx.save();
  ctx.translate(enemy.x, enemy.y - lift);
  if (enemy.x < game.player.x) ctx.scale(-1, 1);
  if (enemy.flash > .09) ctx.globalAlpha = .67;
  ctx.drawImage(image, sx, sy, sw, sh, -w/2, -h, w, h);
  ctx.restore();
  if (!enemy.boss && enemy.hp < enemy.maxHp) {
    ctx.fillStyle = "#122332";
    ctx.fillRect(enemy.x - 13, enemy.y - h - lift - 4, 26, 4);
    ctx.fillStyle = "#ff806a";
    ctx.fillRect(enemy.x - 12, enemy.y - h - lift - 3, 24 * enemy.hp / enemy.maxHp, 2);
  }
}

function drawGem(ctx, item, time) {
  shadow(ctx, item.x, item.y, 4);
  ctx.save();
  ctx.translate(item.x, item.y - 7 + Math.sin(time * 5 + item.x) * 1.4);
  const size = 1 + (item.xp - 1) * .12;
  ctx.scale(size, size);
  ctx.fillStyle = "#5dfbe64d";
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#50ffda";
  ctx.strokeStyle = "#064563";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0,-6); ctx.lineTo(4,-1); ctx.lineTo(0,6); ctx.lineTo(-4,-1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "white";
  ctx.beginPath();
  ctx.moveTo(0,-5); ctx.lineTo(0,1); ctx.lineTo(-3,-1);
  ctx.fill();
  ctx.restore();
}

function edgePointer(ctx, target, left, top, gem = false) {
  const dx = target.x - left - WIDTH / 2, dy = target.y - top - HEIGHT / 2 - (gem ? 7 : 40);
  const scale = Math.max(Math.abs(dx) / (WIDTH / 2 - 22), Math.abs(dy) / (HEIGHT / 2 - 45));
  if (scale <= 1) return;
  ctx.save();
  ctx.translate(left + WIDTH/2 + dx/scale, top + HEIGHT/2 + dy/scale);
  ctx.rotate(Math.atan2(dy,dx));
  ctx.fillStyle = gem ? "#67ffe0" : "#ffc261";
  ctx.strokeStyle = "#421842";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(9,0); ctx.lineTo(-8,-7); ctx.lineTo(-4,0); ctx.lineTo(-8,7);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  if (gem) {
    ctx.translate(-14,0);
    ctx.rotate(-Math.atan2(dy,dx));
    drawGem(ctx, { x:0, y:7, xp:1 }, 0);
  }
  ctx.restore();
}

export function render(ctx, game, assets, hero) {
  const { player:p, inRoom, time } = game;
  const left = inRoom ? 0 : Math.round((p.x - WIDTH / 2) * 2) / 2;
  const top = inRoom ? 0 : Math.round((p.y - HEIGHT / 2 - 22) * 2) / 2;
  ctx.setTransform(ctx.canvas.width / WIDTH, 0, 0, ctx.canvas.height / HEIGHT, 0, 0);
  ctx.translate(-left, -top);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  drawGround(ctx, assets.meadow, left, top);
  if (inRoom) {
    shadow(ctx, RACK_X, 213, 40);
    ctx.drawImage(assets.armory, RACK_X-42, 88, 84, 130);
    shadow(ctx, EXIT_X, 213, 56);
    ctx.drawImage(assets.gate, EXIT_X - 80, 81, 160, 144);
    ctx.fillStyle = "#fffad4";
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = .6 + .4 * Math.sin(time * 4 - i);
      ctx.beginPath();
      const x = EXIT_X - 138 + i * 17;
      ctx.moveTo(x,168); ctx.lineTo(x+10,178); ctx.lineTo(x,188);
      ctx.lineTo(x+5,178); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const visible = a => a.x > left - 65 && a.x < left + WIDTH + 65 &&
    a.y > top - 15 && a.y < top + HEIGHT + 110;
  for (const gem of game.gems) if (visible(gem)) drawGem(ctx, gem, time);
  const actors = game.enemies.filter(visible).sort((a,b) => a.y - b.y);
  for (const actor of actors) drawEnemy(ctx, actor, game, assets.bestiary);
  // Keep the hero legible when several enemies reach melee range.
  drawPlayer(ctx, game, assets, hero);
  for (const ball of game.fireballs) {
    if (!visible(ball)) continue;
    ctx.save();
    ctx.translate(ball.x,ball.y);
    ctx.rotate(ball.angle);
    ctx.drawImage(assets.fireball,-35,-19,52,38);
    ctx.restore();
  }
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#132035";
  ctx.lineWidth = 2.5;
  for (const effect of game.effects) {
    ctx.globalAlpha = Math.min(1, effect.life * 4);
    ctx.font = "bold 12px sans-serif";
    const nearHero = Math.abs(effect.x - p.x) < 33 && effect.y > p.y - 72;
    const x = nearHero ? p.x + (effect.x < p.x ? -36 : 36) : effect.x;
    ctx.strokeText(effect.value, x, effect.y);
    ctx.fillStyle = "#ffe89e";
    ctx.fillText(effect.value, x, effect.y);
  }
  ctx.globalAlpha = 1;
  if (game.boss && !game.victory) edgePointer(ctx, game.boss, left, top);
  if (game.weapon === "staff" && !game.boss) {
    let closest = Infinity, crystal;
    for (const gem of game.gems) {
      const range = Math.hypot(gem.x-p.x,gem.y-p.y);
      if (range < closest) { closest = range; crystal = gem; }
    }
    if (crystal && (crystal.x < left || crystal.x > left+WIDTH ||
        crystal.y < top || crystal.y > top+HEIGHT)) edgePointer(ctx, crystal, left, top,true);
  }
}
