import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame, update, movePlayer, attackPower, xpNeeded, MAX_HP,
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
  const target = { x:g.player.x+dx, y:g.player.y, hp, maxHp:hp, flash:0 };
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
    tick(g,3);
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

test("several levels in one pickup retain surplus XP and multiply actual damage by 1.2 each time", () => {
  const g = empty();
  for (let i=0; i<xpNeeded(1)+xpNeeded(2)+1; i++) g.gems.push({x:g.player.x,y:g.player.y});
  const e = enemy(g,40,100);
  tick(g,14);
  assert.equal(g.level,3);
  assert.equal(g.xp,1);
  assert.equal(attackPower(2),SLASH.damage*1.2);
  assert(Math.abs(100 - e.hp - SLASH.damage * 1.2**2) < 1e-8);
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
  tick(g,1);
  assert(g.defeat && !g.victory);
  update(g,idle,125);
  assert.equal(g.boss,null);
  assert.equal(g.player.hp,0);
});
