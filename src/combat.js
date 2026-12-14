export const WIDTH = 640;
export const HEIGHT = 344;
export const MAX_HP = 100;
export const BOSS_TIME = 120;
// A gentler first kill leaves single-target builds time to grow.
export const healthScale = kills => kills === 0 ? 1 : 2 * 4 ** (kills - 1);
export const PICKUP_RADIUS = 48;
export const SLASH = { damage: 22, reach: 61, arc: 2.4, lifetime: .2, duration: .36, impact: .43, recovery: .045 };
export const CAST = { damage: 54, duration: .6, impact: .43, recovery: .4, speed: 320 };
export const WEAPONS = {
  sword: { name: "长剑", desc: "近战 · 扇形剑气", action: SLASH },
  staff: { name: "赤焰法杖", desc: "屏内目标 · 追踪火球", action: CAST },
};
export const MONSTERS = [
  { name: "芽露", hp: 20, xp: 1, height: 32 },
  { name: "橙伞菇", hp: 38, xp: 2, height: 35 },
  { name: "暮翼猫", hp: 56, xp: 3, height: 31 },
  { name: "苔石灵", hp: 84, xp: 4, height: 41 },
  { name: "赤甲虫", hp: 125, xp: 5, height: 42 },
];
export const BOSS = { name: "夜晶龙王", hp: 1180, xp: 6, height: 84 };
const MOB = { speed: 48, radius: 17 };
const DRAGON = { speed: 88, radius: 34 };
const TAU = 2 * Math.PI;
const WAVES = [
  // Start time, interval and relative chance of each species.
  [0, 1.25, [1]],
  [20, .95, [2, 3]],
  [40, .72, [1, 2, 3]],
  [65, .56, [1, 1, 2, 3]],
  [90, .49, [1, 1, 2, 3, 4]],
  [110, .42, [1, 1, 2, 3, 6]],
];

export const xpNeeded = level => 4 + (level - 1) * 5;
export const UPGRADES = {
  sharp: { name: "锋利", stat: "武器伤害", percent: 50 },
  swift: { name: "迅疾", stat: "移动速度", percent: 20 },
  dance: { name: "剑舞", stat: "攻击速度", percent: 30 },
};
const magicUpgrades = {
  sharp: { name: "炽焰", stat: "火球伤害", icon: "ember" },
  swift: { name: "风行", stat: "移动速度", icon: "wind" },
  dance: { name: "连咏", stat: "施法速度", icon: "barrage" },
};
export function upgradeCards(weapon) {
  return Object.entries(UPGRADES).map(([id, upgrade]) => ({
    id, icon: id, ...upgrade, ...(weapon === "staff" ? magicUpgrades[id] : {}),
  }));
}

const multiplier = (game, id) => 1 + game.ranks[id] * UPGRADES[id].percent / 100;
export const attackPower = game => WEAPONS[game.weapon].action.damage * multiplier(game, "sharp");
export const moveSpeed = game => 137 * multiplier(game, "swift");
export const attackSpeed = game => multiplier(game, "dance");

export function chooseUpgrade(game, id) {
  if (!game.pendingUpgrades || !Object.hasOwn(UPGRADES, id)) return false;
  game.ranks[id]++;
  game.pendingUpgrades--;
  return true;
}

// Facing belongs only to locomotion. Preserve the last axis at diagonal ties.
export function directionFor(x, y, previous = 0) {
  if (!x && !y) return previous;
  const horizontal = Math.abs(x), vertical = Math.abs(y);
  const keepAxis = Math.abs(horizontal - vertical) <= Math.max(horizontal,vertical)*.08;
  if (keepAxis ? previous % 2 === 0 : horizontal > vertical) return x < 0 ? 2 : 0;
  return y < 0 ? 3 : 1;
}

export function cameraView({ inRoom, player }) {
  return {
    left: inRoom ? 0 : Math.round((player.x - WIDTH / 2) * 2) / 2,
    top: inRoom ? 0 : Math.round((player.y - HEIGHT / 2 - 22) * 2) / 2,
  };
}

// The renderer and the staff use the same body centre, including flight and bob.
export function enemyCenterY(enemy, time) {
  const bob = Math.sin(time * 9 + (enemy.phase ?? 0));
  const lift = enemy.boss || enemy.kind === 2 ? 6 + bob * 3 : Math.abs(bob) * 2;
  const species = enemy.boss ? BOSS : MONSTERS[enemy.kind];
  return enemy.y - lift - species.height / 2;
}

function onScreen(enemy, time, view) {
  const y = enemyCenterY(enemy, time);
  return enemy.x >= view.left && enemy.x < view.left + WIDTH &&
    y >= view.top && y < view.top + HEIGHT;
}
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angleDelta = (angle, center) => ((angle - center + 3 * Math.PI) % TAU) - Math.PI;

export function createGame(random = Math.random, inRoom = false, weapon = "sword") {
  return {
    weapon, fireballs: [], slashes: [], inRoom, player: { x: 260, y: 196, hp: MAX_HP, facing: 0, walk: 0, moving: false, hurt: 0 },
    enemies: [], gems: [], effects: [], level: 1, xp: 0, attack: null, boss: null,
    ranks: { sharp: 0, swift: 0, dance: 0 }, pendingUpgrades: 0, contactTime: 0, regenTime: 0,
    cooldown: 0, time: 0, kills: 0, defeat: false,
    nextBossAt: BOSS_TIME, bossKills: 0, bossCount: 0, hpScale: 1,
    random, firstEdge: Math.floor(random() * 4), nextSpawn: .25, spawnCount: 0,
  };
}

// Finish the whole hit before scaling so a slash never depends on enemy order.
function strengthenSurvivors(game) {
  const previousScale = game.hpScale;
  game.hpScale = healthScale(game.bossKills);
  const factor = game.hpScale / previousScale;
  for (const enemy of game.enemies) {
    enemy.hp *= factor;
    enemy.maxHp *= factor;
  }
}

function spawn(game, kind) {
  const id = game.spawnCount++;
  const boss = kind === MONSTERS.length;
  const hp = (boss ? BOSS : MONSTERS[kind]).hp * game.hpScale;
  const offset = game.random() * 2 - 1;
  const [dx, dy] = boss ? [195, 0] : [
    [offset * WIDTH / 2, -HEIGHT / 2 - 65],
    [WIDTH / 2 + 50, offset * HEIGHT / 2],
    [offset * WIDTH / 2, HEIGHT / 2 + 65],
    [-WIDTH / 2 - 50, offset * HEIGHT / 2],
  ][(id + game.firstEdge) % 4];
  const enemy = { id, kind, boss, x: game.player.x + dx, y: game.player.y + dy,
    hp, maxHp: hp, phase: id * 1.7, flash: 0 };
  game.enemies.push(enemy);
}

function spawnWave(game) {
  while (game.time >= game.nextBossAt) {
    spawn(game, MONSTERS.length);
    game.nextBossAt += BOSS_TIME;
  }
  while (game.time >= game.nextSpawn) {
    const [, interval, weights] = WAVES.findLast(([start]) => game.nextSpawn >= start);
    let roll = game.random() * weights.reduce((a, b) => a + b);
    const kind = weights.findIndex(w => (roll -= w) < 0);
    // Bound crowd collision work even when kiting in circles indefinitely.
    if (game.enemies.length < 96) spawn(game, kind);
    game.nextSpawn += interval;
  }
}

function nearest(game, p = game.player) {
  const view = game.weapon === "staff" ? cameraView(game) : null;
  let best = null;
  let closest = Infinity;
  for (const enemy of game.enemies) {
    if (view && !onScreen(enemy, game.time, view)) continue;
    const range = distance(p, enemy) - (enemy.boss && game.weapon === "sword" ? DRAGON.radius - MOB.radius : 0);
    if (range < closest && (game.weapon === "staff" || range <= SLASH.reach)) {
      best = enemy;
      closest = range;
    }
  }
  return best;
}

function beginAttack(game) {
  const best = nearest(game);
  if (!best) return;
  const p = game.player;
  const dx = best.x - p.x, dy = best.y - p.y;
  game.attack = { aim: Math.atan2(dy, dx), elapsed: 0, hit: false };
}

function hitEnemies(game) {
  const p = game.player;
  const damage = attackPower(game);
  game.slashes.push({ x:p.x, y:p.y-21, angle:game.attack.aim, age:0 });
  for (const target of game.enemies) {
    const range = distance(p, target);
    const angle = Math.atan2(target.y - p.y, target.x - p.x);
    if (range > SLASH.reach + (target.boss ? DRAGON.radius - MOB.radius : 0) ||
        (range > 12 && Math.abs(angleDelta(angle, game.attack.aim)) > SLASH.arc / 2)) continue;
    damageEnemy(game, target, damage, angle);
  }
  game.enemies = game.enemies.filter(target => target.hp > 0);
}

function damageEnemy(game, target, damage, knockback) {
  target.hp -= damage;
  target.flash = .18;
  game.effects.push({ x: target.x, y: target.y - 35, value: Math.round(damage), life: .5 });
  if (target.hp <= 0) {
    game.kills++;
    const source = target.boss ? BOSS : MONSTERS[target.kind];
    game.gems.push({ x: target.x, y: target.y, xp: source.xp });
    if (target.boss) game.bossKills++;
  } else if (!target.boss && knockback !== undefined) {
    target.x += Math.cos(knockback) * 12;
    target.y += Math.sin(knockback) * 12;
  }
}

function cast(game) {
  // Reacquire on the release frame, even if the original enemy died during windup.
  const target = nearest(game);
  if (!target) return;
  const p = game.player;
  // Conjure in free space on the target's side, independent of pose and hero.
  const angle = Math.atan2(target.y-p.y, target.x-p.x);
  const origin = { x:p.x+35*Math.cos(angle), y:p.y-34+46*Math.sin(angle) };
  game.fireballs.push({ ...origin, target, damage: attackPower(game),
    angle: Math.atan2(enemyCenterY(target, game.time) - origin.y, target.x - origin.x) });
}

function fly(game, dt) {
  const step = CAST.speed * dt;
  const view = cameraView(game);
  game.fireballs = game.fireballs.filter(ball => {
    if (ball.target.hp <= 0 || !onScreen(ball.target, game.time, view)) {
      ball.target = nearest(game, ball);
    }
    if (!ball.target) return false;
    const target = ball.target;
    const dx = target.x - ball.x, dy = enemyCenterY(target, game.time) - ball.y;
    const range = Math.hypot(dx, dy);
    if (range <= step + (target.boss ? 21 : 9)) {
      damageEnemy(game, target, ball.damage);
      if (target.hp <= 0) game.enemies.splice(game.enemies.indexOf(target), 1);
      return false;
    }
    ball.angle = Math.atan2(dy,dx);
    ball.x += step * dx / range;
    ball.y += step * dy / range;
    return true;
  });
}

export function movePlayer(game, input, dt) {
  const p = game.player;
  const length = Math.hypot(input.x, input.y);
  p.moving = length > .08;
  if (!p.moving) return;
  const speed = moveSpeed(game);
  const factor = speed * dt / Math.max(1, length);
  const x = p.x + input.x * factor, y = p.y + input.y * factor;
  const nx = game.inRoom ? clamp(x, 40, WIDTH - 40) : x;
  const ny = game.inRoom ? clamp(y, 95, HEIGHT - 30) : y;
  p.facing = directionFor(input.x, input.y, p.facing);
  p.walk += Math.hypot(nx - p.x, ny - p.y) / 137;
  p.x = nx;
  p.y = ny;
}

function updateHealth(game, touching, dt) {
  const p = game.player;
  game.contactTime = touching ? game.contactTime + dt : 0;
  game.regenTime += dt;
  // One shared clock for the entire crowd, including the boss.
  while (game.contactTime >= .1 - 1e-9) {
    game.contactTime -= .1;
    p.hp = Math.max(0, p.hp - 2);
    p.hurt = .16;
    if (p.hp === 0) {
      game.defeat = true;
      return;
    }
  }
  while (game.regenTime >= 1 - 1e-9) {
    game.regenTime--;
    p.hp = Math.min(MAX_HP, p.hp + 1);
  }
}

function chase(game, dt) {
  let touching = false;
  game.boss = null;
  game.bossCount = 0;
  let closestBoss = Infinity;
  const p = game.player;
  for (const target of game.enemies) {
    const { radius, speed } = target.boss ? DRAGON : MOB;
    target.flash = Math.max(0, target.flash - dt);
    const range = distance(p, target);
    if (range > radius && target.flash < .08) {
      const step = Math.min(range - radius, speed * dt) / range;
      target.x += (p.x - target.x) * step;
      target.y += (p.y - target.y) * step;
    }
    const remaining = distance(p, target);
    if (remaining <= radius + 2) touching = true;
    if (target.boss) {
      game.bossCount++;
      if (remaining < closestBoss) {
        closestBoss = remaining;
        game.boss = target;
      }
    }
  }
  updateHealth(game, touching, dt);
  // Push neighbouring bodies apart gently so that a pack remains readable.
  for (let i = 0; i < game.enemies.length; i++) {
    const a = game.enemies[i];
    for (let j = i + 1; j < game.enemies.length; j++) {
      const b = game.enemies[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const spacing = a.boss || b.boss ? 37 : 21;
      if (Math.abs(dx) >= spacing || Math.abs(dy) >= spacing) continue;
      const d = Math.hypot(dx, dy);
      if (d >= spacing || !d) continue;
      const force = Math.min(.5, 6 * dt) * (spacing - d) / d;
      if (!a.boss) { a.x -= dx * force; a.y -= dy * force; }
      if (!b.boss) { b.x += dx * force; b.y += dy * force; }
    }
  }
  // Retire distant stragglers on long straight runs. The dragon always pursues.
  game.enemies = game.enemies.filter(e => e.boss || distance(p,e) < WIDTH * 1.25);
}

function collect(game, dt) {
  const p = game.player;
  game.gems = game.gems.filter(gem => {
    const range = distance(p, gem);
    if (!gem.attracted && range > PICKUP_RADIUS) return true;
    gem.attracted = true;
    const step = Math.max(260, moveSpeed(game) + 100) * dt;
    if (range > step + 6) {
      gem.x += (p.x - gem.x) * step / range;
      gem.y += (p.y - gem.y) * step / range;
      return true;
    }
    game.xp += gem.xp;
    while (game.xp >= xpNeeded(game.level)) {
      game.xp -= xpNeeded(game.level);
      game.level++;
      game.pendingUpgrades++;
    }
    return false;
  });
}

export function update(game, input, dt) {
  if (game.inRoom || game.defeat || game.pendingUpgrades) return;
  game.time += dt;
  if (Math.abs(game.time - game.nextBossAt) < 1e-8) game.time = game.nextBossAt;
  spawnWave(game);
  const attackDt = dt * attackSpeed(game);
  game.player.hurt = Math.max(0, game.player.hurt - dt);
  movePlayer(game, input, dt);
  if (game.slashes.length) {
    for (const slash of game.slashes) slash.age += dt;
    game.slashes = game.slashes.filter(slash=>slash.age < SLASH.lifetime);
  }
  const previousKills = game.bossKills;
  if (game.fireballs.length) fly(game, dt);

  const action = WEAPONS[game.weapon].action;
  const attack = game.attack;
  if (attack) {
    attack.elapsed += attackDt;
    if (!attack.hit && attack.elapsed >= action.duration * action.impact) {
      attack.hit = true;
      if (game.weapon === "staff") cast(game);
      else hitEnemies(game);
    }
    if (attack.elapsed >= action.duration) {
      game.attack = null;
      game.cooldown = action.duration + action.recovery - attack.elapsed;
    }
  } else if (game.cooldown > 0) {
    game.cooldown -= attackDt;
  }
  if (!game.attack && game.cooldown <= 0) {
    beginAttack(game);
    // Carry sub-frame time across consecutive swings so high attack speeds stay accurate.
    if (game.attack) game.attack.elapsed = -game.cooldown;
    game.cooldown = 0;
  }
  if (game.bossKills !== previousKills) strengthenSurvivors(game);
  chase(game, dt);
  if (!game.defeat) collect(game, dt);
  for (const effect of game.effects) {
    effect.life -= dt;
    effect.y -= 16 * dt;
  }
  game.effects = game.effects.filter(({ life }) => life > 0);
}
