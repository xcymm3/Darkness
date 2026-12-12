export const WIDTH = 640;
export const HEIGHT = 344;
export const MAX_HP = 100;
export const BOSS_TIME = 120;
export const PICKUP_RADIUS = 48;
export const SLASH = { damage: 22, reach: 61, arc: 2.4, duration: .36, impact: .43, recovery: .045 };
export const MONSTERS = [
  { name: "芽露", hp: 20 },
  { name: "橙伞菇", hp: 38 },
  { name: "暮翼猫", hp: 56 },
  { name: "苔石灵", hp: 84 },
  { name: "赤甲虫", hp: 125 },
];
export const BOSS = { name: "夜晶龙王", hp: 1180 };
const MOB = { speed: 48, damage: 2, radius: 17 };
const DRAGON = { speed: 88, damage: 7, radius: 34 };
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

export const xpNeeded = level => 4 + (level - 1) * 3;
export const attackPower = level => SLASH.damage * 1.2 ** (level - 1);
// Match the atlas order: east, south, west, north. Keep free movement and precise hit angles.
export const directionFor = (x, y) => Math.abs(x) >= Math.abs(y) ? (x < 0 ? 2 : 0) : (y < 0 ? 3 : 1);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angleDelta = (angle, center) => ((angle - center + 3 * Math.PI) % TAU) - Math.PI;

export function createGame(random = Math.random, inRoom = false) {
  return {
    inRoom, player: { x: 260, y: 196, hp: MAX_HP, facing: 0, walk: 0, moving: false, hurt: 0 },
    enemies: [], gems: [], effects: [], level: 1, xp: 0, attack: null, boss: null,
    cooldown: 0, time: 0, kills: 0, defeat: false, victory: false,
    random, firstEdge: Math.floor(random() * 4), nextSpawn: .25, spawnCount: 0,
  };
}

function spawn(game, kind) {
  const id = game.spawnCount++;
  const boss = kind === MONSTERS.length;
  const hp = (boss ? BOSS : MONSTERS[kind]).hp;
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
  if (boss) game.boss = enemy;
}

function spawnWave(game) {
  if (!game.boss && game.time >= BOSS_TIME) spawn(game, MONSTERS.length);
  while (game.time >= game.nextSpawn) {
    const [, interval, weights] = WAVES.findLast(([start]) => game.nextSpawn >= start);
    let roll = game.random() * weights.reduce((a, b) => a + b);
    const kind = weights.findIndex(w => (roll -= w) < 0);
    // Bound crowd collision work even when kiting in circles indefinitely.
    if (game.enemies.length < 96) spawn(game, kind);
    game.nextSpawn += interval;
  }
}

function beginAttack(game) {
  const p = game.player;
  let best = null;
  let closest = Infinity;
  for (const enemy of game.enemies) {
    const range = distance(p, enemy) - (enemy.boss ? DRAGON.radius - MOB.radius : 0);
    if (range < closest && range <= SLASH.reach) {
      best = enemy;
      closest = range;
    }
  }
  if (!best) return;
  const dx = best.x - p.x, dy = best.y - p.y;
  p.facing = directionFor(dx, dy);
  game.attack = { direction: p.facing, aim: Math.atan2(dy, dx), elapsed: 0, hit: false };
}

function hitEnemies(game) {
  const p = game.player;
  const damage = attackPower(game.level);
  for (const target of game.enemies) {
    const range = distance(p, target);
    const angle = Math.atan2(target.y - p.y, target.x - p.x);
    if (range > SLASH.reach + (target.boss ? DRAGON.radius - MOB.radius : 0) ||
        (range > 12 && Math.abs(angleDelta(angle, game.attack.aim)) > SLASH.arc / 2)) continue;
    target.hp -= damage;
    target.flash = .18;
    game.effects.push({ x: target.x, y: target.y - 35, value: Math.round(damage), life: .5 });
    if (target.hp <= 0) {
      game.kills++;
      game.gems.push({ x: target.x, y: target.y });
      if (target.boss) game.victory = true;
    } else if (!target.boss) {
      target.x += Math.cos(angle) * 12;
      target.y += Math.sin(angle) * 12;
    }
  }
  game.enemies = game.enemies.filter(target => target.hp > 0);
}

export function movePlayer(game, input, dt) {
  const p = game.player;
  const length = Math.hypot(input.x, input.y);
  p.moving = length > .08;
  if (!p.moving) return;
  const speed = game.attack ? 90 : 137;
  const factor = speed * dt / Math.max(1, length);
  const x = p.x + input.x * factor, y = p.y + input.y * factor;
  const nx = game.inRoom ? clamp(x, 40, WIDTH - 40) : x;
  const ny = game.inRoom ? clamp(y, 95, HEIGHT - 30) : y;
  p.moveDirection = directionFor(input.x, input.y);
  if (!game.attack) p.facing = p.moveDirection;
  p.walk += Math.hypot(nx - p.x, ny - p.y) / 137;
  p.x = nx;
  p.y = ny;
}

function chase(game, dt) {
  const p = game.player;
  for (const target of game.enemies) {
    const { radius, speed, damage } = target.boss ? DRAGON : MOB;
    target.flash = Math.max(0, target.flash - dt);
    const range = distance(p, target);
    if (range > radius && target.flash < .08) {
      const step = Math.min(range - radius, speed * dt) / range;
      target.x += (p.x - target.x) * step;
      target.y += (p.y - target.y) * step;
    }
    if (distance(p, target) <= radius + 2 && !p.hurt) {
      p.hp = Math.max(0, p.hp - damage);
      p.hurt = .8;
      game.defeat = p.hp === 0;
    }
  }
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
  const before = game.level;
  game.gems = game.gems.filter(gem => {
    const range = distance(p, gem);
    if (!gem.attracted && range > PICKUP_RADIUS) return true;
    gem.attracted = true;
    const step = 260 * dt;
    if (range > step + 6) {
      gem.x += (p.x - gem.x) * step / range;
      gem.y += (p.y - gem.y) * step / range;
      return true;
    }
    game.xp++;
    if (game.xp >= xpNeeded(game.level)) {
      game.xp -= xpNeeded(game.level);
      game.level++;
    }
    return false;
  });
  if (game.level !== before) {
    game.effects.push({ x: p.x, y: p.y - 66, value: 'Lv.' + game.level + '  攻击 +20%', life: 1.15, level: true });
  }
}

export function update(game, input, dt) {
  if (game.inRoom || game.defeat || game.victory) return;
  game.time += dt;
  if (Math.abs(game.time - BOSS_TIME) < 1e-8) game.time = BOSS_TIME;
  spawnWave(game);
  game.cooldown = Math.max(0, game.cooldown - dt);
  game.player.hurt = Math.max(0, game.player.hurt - dt);
  movePlayer(game, input, dt);
  collect(game, dt);
  const attack = game.attack;
  if (attack) {
    attack.elapsed += dt;
    if (!attack.hit && attack.elapsed >= SLASH.duration * SLASH.impact) {
      attack.hit = true;
      hitEnemies(game);
      if (game.victory) return;
    }
    if (attack.elapsed >= SLASH.duration) {
      game.attack = null;
      game.cooldown = SLASH.recovery;
    }
  }
  if (!game.attack && !game.cooldown) beginAttack(game);
  chase(game, dt);
  for (const effect of game.effects) {
    effect.life -= dt;
    effect.y -= 16 * dt;
  }
  game.effects = game.effects.filter(({ life }) => life > 0);
}
