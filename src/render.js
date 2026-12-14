import { BOSS, MONSTERS, HEIGHT, SLASH, WIDTH, cameraView, enemyCenterY } from "./combat.js";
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
  const [heroes, textures] = await Promise.all([
    Promise.all(Object.entries(HEROES).map(loadHero)),
    Promise.all(["meadow","bestiary","gate","armory","fireball"].map(async key =>
      [key, await texture(key, "webp")])),
  ]);
  return { heroes: Object.fromEntries(heroes), ...Object.fromEntries(textures) };
}

function shadow(ctx, x, y, size) {
  ctx.fillStyle = "#07152975";
  ctx.beginPath();
  ctx.ellipse(x, y, size, 4, 0, 0, 2 * Math.PI);
  ctx.fill();
}

export function playerPose(game, metadata) {
  const p = game.player;
  const action = p.moving ? "walk" : "idle";
  const track = metadata.directions[p.facing][action];
  const time = p.moving ? p.walk : game.time;
  return track[Math.floor(time * metadata.fps[action]) % track.length];
}

export function drawPlayer(ctx, game, assets, hero) {
  const p = game.player;
  const {body,metadata} = assets.heroes[hero];
  const {cell,size,anchor} = metadata;
  const {row,column} = playerPose(game,metadata);
  shadow(ctx,p.x,p.y,19);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (p.hurt > 0) ctx.globalAlpha = .78 + .17 * Math.sin(game.time * 16);
  ctx.drawImage(body,column*cell,row*cell,cell,cell,p.x-anchor[0],p.y-anchor[1],size,size);
  ctx.restore();
}

// A crescent opens along the combat arc. Its origin stays in the world
// when the player moves away, and consecutive attacks may overlap.
export function drawSlash(ctx, slash) {
  const t = slash.age / SLASH.lifetime;
  const spread = SLASH.arc * (.38 + .12 * Math.min(1,t*4));
  const radius = SLASH.reach * (.66 + .4 * (1 - (1-t)**3));
  ctx.save();
  ctx.translate(slash.x,slash.y);
  ctx.rotate(slash.angle);
  ctx.globalAlpha = Math.min(1, (1-t)*1.6);
  ctx.globalCompositeOperation = "lighter";
  const glow = ctx.createRadialGradient(0,0,radius-21,0,0,radius+4);
  glow.addColorStop(0,"#33aac900");
  glow.addColorStop(.74,"#41dcff9c");
  glow.addColorStop(1,"#6bdfff00");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.moveTo(0,0);
  ctx.arc(0,0,radius+4,-spread,spread);
  ctx.fill();
  const x = radius*Math.cos(spread), y = radius*Math.sin(spread);
  for (const [offset,thickness,color] of [[0,10,"#5bdaff"],[1,4,"#fffde6"],[-14,1.5,"#91ffff"]]) {
    ctx.save();
    ctx.translate(offset,0);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0,0,radius,-spread,spread);
    ctx.quadraticCurveTo(2*(radius-thickness)-x,0,x,-y);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#fffbd6";
  for (const [i,a] of [-.91,-.49,.09,.31,.81].entries()) {
    ctx.save();
    ctx.rotate(a*spread);
    ctx.translate(radius + 4 + t*(9+i%3*9),0);
    const w = (i%2 ? 9 : 5)*(1-t);
    ctx.beginPath();
    ctx.moveTo(w,0); ctx.lineTo(0,1.2); ctx.lineTo(-w,0); ctx.lineTo(0,-1.2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function drawFireball(ctx, ball, image) {
  ctx.save();
  ctx.translate(ball.x,ball.y);
  ctx.rotate(ball.angle);
  ctx.drawImage(image,-35,-19,52,38);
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
  [55, 58, 416, 394], [533, 59, 440, 396], [1003, 70, 524, 374],
  [8, 547, 495, 431], [524, 539, 449, 438], [999, 528, 526, 454],
];

function drawEnemy(ctx, enemy, game, image) {
  const [sx, sy, sw, sh] = portraits[enemy.kind];
  const h = (enemy.boss ? BOSS : MONSTERS[enemy.kind]).height;
  const w = h * sw / sh;
  const bottom = enemyCenterY(enemy, game.time) + h / 2;
  shadow(ctx, enemy.x, enemy.y, w * .32);
  ctx.save();
  ctx.translate(enemy.x, bottom);
  if (enemy.x < game.player.x) ctx.scale(-1, 1);
  if (enemy.flash > .09) ctx.globalAlpha = .67;
  ctx.drawImage(image, sx, sy, sw, sh, -w/2, -h, w, h);
  ctx.restore();
  if (!enemy.boss && enemy.hp < enemy.maxHp) {
    ctx.fillStyle = "#122332";
    ctx.fillRect(enemy.x - 13, bottom - h - 4, 26, 4);
    ctx.fillStyle = "#ff806a";
    ctx.fillRect(enemy.x - 12, bottom - h - 3, 24 * enemy.hp / enemy.maxHp, 2);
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
  const { left, top } = cameraView(game);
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
  for (const slash of game.slashes) drawSlash(ctx,slash);
  // Keep the hero legible when several enemies reach melee range.
  drawPlayer(ctx, game, assets, hero);
  for (const ball of game.fireballs) {
    if (!visible(ball)) continue;
    drawFireball(ctx,ball,assets.fireball);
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
  if (game.boss) edgePointer(ctx, game.boss, left, top);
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
