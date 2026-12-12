import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseUpgrade, moveSpeed, attackSpeed, createGame, update, movePlayer, attackPower, xpNeeded, MAX_HP,
  WIDTH, HEIGHT, PICKUP_RADIUS, MONSTERS, BOSS, SLASH } from "./combat.js";

const idle = {x:0, y:0};
function tick(g, frames) {
  for (let n = 0; n < frames; n++) update(g,idle,1/60);
}
function empty() {
  const g = createGame();
  g.nextSpawn = Infinity;
  return g;
}
function enemy(g, dx, hp) {
  const target = { kind:0, x:g.player.x+dx, y:g.player.y, hp, maxHp:hp, flash:0 };
  g.enemies.push(target);
  return target;
}

test("unbounded travel in all directions, diagonal movement normalized", () => {
  const g = empty();
  const { x,y } = g.player;
  movePlayer(g,{x:-1,y:-1},100);
  assert(g.player.x < -WIDTH && g.player.y < -HEIGHT);
  assert(Math.abs(Math.hypot(g.player.x-x,g.player.y-y) - 13700) < 1e-6);
  movePlayer(g,{x:1,y:1},200);
  assert(g.player.x > WIDTH && g.player.y > HEIGHT);
});

test("later waves introduce five fixed HP values, spawn outside the moving view, speed and damage stay equal", () => {
  assert.equal(new Set(MONSTERS.map(m => m.hp)).size,5);
  let previous = Infinity;
  for (const [kind,time] of [0,20,40,65,90,110].entries()) {
    const g = createGame(()=>.999);
    g.player.x = -6800;
    g.player.y = 9800;
    g.time = g.nextSpawn = time;
    tick(g,1);
    const e = g.enemies[0];
    assert.equal(e.kind, Math.min(4,kind));
    assert.equal(e.hp, MONSTERS[e.kind].hp);
    assert(g.nextSpawn - time < previous);
    previous = g.nextSpawn - time;
    assert(Math.abs(e.x-g.player.x) > WIDTH/2 || Math.abs(e.y-g.player.y) > HEIGHT/2);
    const range = () => Math.hypot(e.x-g.player.x,e.y-g.player.y);
    const before = range();
    tick(g,1);
    assert(Math.abs(before - range() - 48/60) < 1e-6);
    e.x = g.player.x + 17;
    e.y = g.player.y;
    tick(g,6);
    assert.equal(g.player.hp, MAX_HP-2);
  }
});

test("auto slash hits the nearest group once and leaves XP until approached", () => {
  const g = empty();
  const back = enemy(g,-61,20);
  enemy(g,57,20).y += 13;
  enemy(g,57,20).y -= 13;
  tick(g,12);
  assert.equal(g.kills,2);
  assert.equal(back.hp,20);
  assert.equal(g.gems.length,2);
  assert.equal(g.xp,0);
  assert(g.gems.every(gem=>Math.hypot(gem.x-g.player.x,gem.y-g.player.y)>PICKUP_RADIUS));
  g.player.x += 20;
  tick(g,12);
  assert.equal(g.gems.length,0);
  assert.equal(g.xp,2);
});

test("each species drops a higher XP value and each new level costs more", () => {
  for (const [kind, monster] of MONSTERS.entries()) {
    const g = empty();
    g.player.hp = 64;
    g.ranks.sharp = 14;
    enemy(g, 61, monster.hp).kind = kind;
    tick(g, 12);
    assert.equal(g.player.hp, 64);
    assert.equal(g.gems[0].xp, kind + 1);
    g.player.x += 26;
    tick(g, 10);
    assert.equal(g.xp, (kind + 1) % xpNeeded(1));
    assert(xpNeeded(kind + 2) > xpNeeded(kind + 1));
  }
});

test("excess XP queues one choice per level and freezes the whole run until confirmed", () => {
  const g = empty();
  g.gems.push({ ...g.player, xp: xpNeeded(1) + xpNeeded(2) + 1 });
  const target = enemy(g, 40, 100);
  tick(g, 1);
  assert.equal(g.level, 3);
  assert.equal(g.xp, 1);
  assert.equal(g.pendingUpgrades, 2);
  assert.equal(attackPower(g), SLASH.damage);
  assert(!chooseUpgrade(g, "invalid"));
  assert(chooseUpgrade(g, "sharp"));
  const paused = JSON.stringify(g);
  for (let i = 0; i < 120; i++) update(g, {x:1, y:0}, 1/60);
  assert.equal(JSON.stringify(g), paused);
  assert(chooseUpgrade(g, "sharp"));
  assert(!chooseUpgrade(g, "sharp"));
  assert.equal(attackPower(g), SLASH.damage * 2);
  tick(g, 11);
  assert.equal(target.hp, 100 - SLASH.damage * 2);
});

test("movement and attack bonuses add from base and swinging never slows movement", () => {
  const g = empty();
  g.pendingUpgrades = 4;
  for (const id of ["swift","swift","dance","dance"]) chooseUpgrade(g, id);
  assert.equal(moveSpeed(g), 137 * 1.4);
  assert.equal(attackSpeed(g), 1.6);
  const start = g.player.x;
  movePlayer(g, {x:1, y:0}, .5);
  const halfway = g.player.x;
  g.attack = { elapsed:0, direction:0, aim:0, hit:false };
  movePlayer(g, {x:1, y:0}, .5);
  assert(Math.abs(g.player.x - halfway - (halfway - start)) < 1e-8);
  assert(Math.abs(g.player.x - start - moveSpeed(g)) < 1e-8);
  const target = enemy(g, 38, 1000);
  target.boss = true;
  tick(g, 60);
  assert.equal(target.hp, 1000 - 4 * SLASH.damage);
});

test("contact damage ticks every 100 ms once for a whole crowd, regeneration once a second", () => {
  for (const count of [1, 5]) {
    const g = empty();
    g.cooldown = 10;
    for (let i=0; i<count; i++) enemy(g, i ? 17 : -34, 1000).boss = !i;
    tick(g,5);
    assert.equal(g.player.hp,100);
    tick(g,1);
    assert.equal(g.player.hp,98);
    tick(g,54);
    assert.equal(g.player.hp,81);
    g.enemies.length = 0;
    tick(g,60);
    assert.equal(g.player.hp,82);
    tick(g,1200);
    assert.equal(g.player.hp,MAX_HP);
  }
});

test("breaking contact clears partial damage ticks", () => {
  const g = empty();
  g.cooldown = 10;
  const target = enemy(g,17,100);
  tick(g,5);
  target.x += 120;
  tick(g,1);
  target.x = g.player.x + 17;
  tick(g,5);
  assert.equal(g.player.hp,100);
  tick(g,1);
  assert.equal(g.player.hp,98);
});

test("dragon spawns just once at two minutes even when the player outruns it", () => {
  const g = empty();
  g.time = 119.97;
  tick(g,1);
  assert.equal(g.boss,null);
  tick(g,1);
  assert.equal(g.boss.hp,BOSS.hp);
  for (let i=0; i<1200; i++) update(g,{x:-1,y:0},1/60);
  assert.equal(g.enemies.length,1);
  assert.equal(g.enemies[0],g.boss);
  assert(!g.victory);
});

test("death freezes play and prevents a late boss spawn", () => {
  const g = empty();
  g.player.hp = 1;
  enemy(g,17,20);
  tick(g,6);
  assert(g.defeat && !g.victory);
  update(g,idle,125);
  assert.equal(g.boss,null);
  assert.equal(g.player.hp,0);
});
