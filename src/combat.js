export const WIDTH = 640;
export const HEIGHT = 344;
export const MAX_HP = 100;
export const DIRECTIONS = ["东", "东南", "南", "西南", "西", "西北", "北", "东北"];
import { attackPower, rollWeapon, WEAPONS } from "./gear.js";
export { WEAPONS };
const LIMITS = [69, 101, 566, 294];
const SPAWN_MARGIN = 38;
const pressure = (time) => Math.max(0, time - 15.5);
const spawnInterval = (time) => Math.max(0.24, 1.55 - pressure(time) * 0.055);
const TAU = 2 * Math.PI;

export const directionFor = (x, y) => (Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const angleDelta = (angle, center) => ((angle - center + 3 * Math.PI) % TAU) - Math.PI;

function spawnEnemy(game) {
  const id = game.spawnCount++;
  const edge = (id + game.firstEdge) % 4;
  const offset = 0.12 + game.random() * 0.76;
  const [x, y] = [
    [offset * WIDTH, -SPAWN_MARGIN],
    [WIDTH + SPAWN_MARGIN, offset * HEIGHT],
    [offset * WIDTH, HEIGHT + SPAWN_MARGIN],
    [-SPAWN_MARGIN, offset * HEIGHT],
  ][edge];
  const maxHp = game.dungeon ? game.dungeon.hp + Math.floor(game.time * game.dungeon.hpGrowth)
    : Math.min(100, 22 + Math.floor(pressure(game.time) * 2.4));
  game.enemies.push({ id, x, y, maxHp, hp: maxHp, phase: id * 1.7, flash: 0 });
}

export function createGame(random = Math.random, { dungeon = null } = {}) {
  return {
    player: { x: 308, y: 217, hp: MAX_HP, facing: 1, walk: 0, moving: false, hurt: 0 },
    enemies: [], loot: [], effects: [], equipped: "sword", level: 1, attack: null,
    dungeon, victory: false, newDrops: [], dropCount: 0,
    cooldown: 0, time: 0, kills: 0, gold: 0, defeat: false,
    random, firstEdge: Math.floor(random() * 4), nextSpawn: 0.35, spawnCount: 0,
  };
}

export function equip(game, id, level = 1) {
  if (Object.hasOwn(WEAPONS, id)) {
    game.equipped = id;
    game.level = level;
  }
}

function beginAttack(game, target) {
  const aim = Math.atan2(target.y - game.player.y, target.x - game.player.x);
  const direction = directionFor(target.x - game.player.x, target.y - game.player.y);
  game.player.facing = direction;
  game.attack = { direction, aim, elapsed: 0, weapon: game.equipped, damage: attackPower(game.equipped, game.level), hit: false };
}

function nearestEnemy(game) {
  const { x, y } = game.player;
  let best = null;
  let distance = Infinity;
  for (const enemy of game.enemies) {
    const range = Math.hypot(enemy.x - x, enemy.y - y);
    if (range < distance) {
      best = enemy;
      distance = range;
    }
  }
  return { enemy: best, distance };
}

function hitEnemies(game, attack, weapon) {
  const p = game.player;
  for (const target of game.enemies) {
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const distance = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    if (distance > weapon.reach || (distance > 12 && Math.abs(angleDelta(angle, attack.aim)) > weapon.arc / 2)) continue;
    target.hp -= attack.damage;
    target.flash = 0.18;
    target.x += Math.cos(angle) * 12;
    target.y += Math.sin(angle) * 9;
    game.effects.push({ x: target.x, y: target.y - 25, value: attack.damage, life: 0.55 });
    if (target.hp <= 0) {
      game.kills += 1;
      if (game.dungeon) p.hp = Math.min(MAX_HP, p.hp + 6);
      game.loot.push({ x: target.x, y: target.y, amount: 3 + (target.id % 3) });
      const drop = game.dungeon && rollWeapon(game.dungeon, game.random);
      if (drop) {
        game.newDrops.push(drop);
        game.dropCount += 1;
        game.effects.push({ x: target.x, y: target.y - 39, value: `LV${drop.level}`, life: 1.05 });
      }
    }
  }
  game.enemies = game.enemies.filter((target) => target.hp > 0);
}

export function movePlayer(game, input, dt) {
  const p = game.player;
  const length = Math.hypot(input.x, input.y);
  p.moving = length > 0.08;
  if (p.moving) {
    const speed = game.attack ? 72 : 137;
    const factor = speed * dt / Math.max(1, length);
    const x = clamp(p.x + input.x * factor, LIMITS[0], LIMITS[2]);
    const y = clamp(p.y + input.y * factor, LIMITS[1], LIMITS[3]);
    const distance = Math.hypot(x-p.x, y-p.y);
    p.moveDirection = directionFor(input.x, input.y);
    if (!game.attack) p.facing = p.moveDirection;
    p.walk += distance / 137;
    p.x = x;
    p.y = y;
  }
}

export function update(game, input, dt) {
  if (game.defeat || game.victory) return;
  const dungeon = game.dungeon;
  game.time += dt;
  if (dungeon && game.time >= dungeon.duration) {
    game.time = dungeon.duration;
    game.victory = true;
    return;
  }
  while (game.time >= game.nextSpawn) {
    spawnEnemy(game);
    game.nextSpawn += dungeon ? Math.max(dungeon.minSpawn, dungeon.spawn - game.time * .009) : spawnInterval(game.time);
  }
  game.cooldown = Math.max(0, game.cooldown - dt);
  const p = game.player;
  p.hurt = Math.max(0, p.hurt - dt);
  movePlayer(game, input, dt);

  if (game.attack) {
    const attack = game.attack;
    const weapon = WEAPONS[attack.weapon];
    attack.elapsed += dt;
    if (!attack.hit && attack.elapsed >= weapon.duration * weapon.impact) {
      attack.hit = true;
      hitEnemies(game, attack, weapon);
    }
    if (attack.elapsed >= weapon.duration) {
      game.attack = null;
      game.cooldown = weapon.recovery;
    }
  }
  if (!game.attack && game.cooldown === 0) {
    const { enemy: target, distance } = nearestEnemy(game);
    if (target && distance <= WEAPONS[game.equipped].reach) {
      beginAttack(game, target);
    }
  }

  const chaseSpeed = dungeon ? dungeon.speed + game.time * dungeon.speedGrowth
    : Math.min(205, 48 + game.time * 0.24 + pressure(game.time) * 4.8);
  const contactDamage = dungeon ? dungeon.damage + Math.floor(game.time / 40)
    : Math.min(34, 5 + Math.floor(pressure(game.time) * 0.82));
  for (const target of game.enemies) {
    target.flash = Math.max(0, target.flash - dt);
    const dx = p.x - target.x;
    const dy = p.y - target.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 17 && target.flash < 0.08) {
      const speed = Math.min(distance - 17, chaseSpeed * dt) / distance;
      target.x += dx * speed;
      target.y += dy * speed;
    }
    if (Math.hypot(p.x - target.x, p.y - target.y) <= 19 && p.hurt === 0) {
      p.hp = Math.max(0, p.hp - contactDamage);
      p.hurt = 0.8;
      game.defeat = p.hp === 0;
    }
  }
  game.loot = game.loot.filter((item) => {
    if (Math.hypot(item.x - p.x, item.y - p.y) > 23) return true;
    game.gold += item.amount;
    return false;
  });
  for (const effect of game.effects) {
    effect.life -= dt;
    effect.y -= 16 * dt;
  }
  game.effects = game.effects.filter(({ life }) => life > 0);
}
