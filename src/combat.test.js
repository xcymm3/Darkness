import assert from "node:assert/strict";
import { test } from "node:test";
import { createGame, directionFor, equip, HEIGHT, update, WIDTH } from "./combat.js";

const still = { x: 0, y: 0 };
const directions = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

function advance(game, seconds) {
  for (let frame = 0; frame < Math.ceil(seconds * 100); frame++) update(game, still, .01);
}

function target(game, dx, dy) {
  return { id: 1, x: game.player.x + dx, y: game.player.y + dy, hp: 34, maxHp: 34, flash: 0 };
}

function isolatedGame() {
  const game = createGame();
  game.nextSpawn = Infinity;
  return game;
}

test("movement selects all eight directions and normalizes diagonal speed", () => {
  for (const [[x, y], index] of directions.map((value, index) => [value, index])) {
    const game = isolatedGame();
    const start = [game.player.x, game.player.y];
    assert.equal(directionFor(x, y), index);
    update(game, { x, y }, .04);
    assert.equal(game.player.facing, index);
    assert.ok(Math.abs(Math.hypot(game.player.x - start[0], game.player.y - start[1]) - 137 * .04) < 1e-9);
  }
});

test("an automatic swing targets the nearest enemy and keeps its original weapon", () => {
  const game = isolatedGame();
  const inFront = target(game, 27, 0);
  const behind = target(game, -42, 0);
  game.enemies = [behind, inFront];
  advance(game, .02);
  assert.equal(game.attack.direction, 0);
  equip(game, "axe");
  advance(game, .39);
  assert.equal(inFront.hp, 12);
  assert.equal(behind.hp, 34);
  assert.equal(game.equipped, "axe");
  assert.equal(game.attack, null);
});

test("auto attack selects a nearby target and dropped loot can be collected", () => {
  const game = isolatedGame();
  const close = target(game, 0, -28);
  game.enemies = [close];
  equip(game, "axe");
  advance(game, .01);
  assert.equal(game.attack.direction, 6);
  advance(game, .54);
  assert.equal(game.kills, 1);
  const [loot] = game.loot;
  game.player.x = loot.x;
  game.player.y = loot.y;
  advance(game, .01);
  assert.equal(game.gold, loot.amount);
});

test("spawns continue on all four outside edges while enemies are alive and moving toward the player", () => {
  const game = createGame(() => 0);
  const edges = [
    (enemy) => enemy.y < 0,
    (enemy) => enemy.x > WIDTH,
    (enemy) => enemy.y > HEIGHT,
    (enemy) => enemy.x < 0,
  ];
  for (const [index, outside] of edges.entries()) {
    while (game.spawnCount <= index) update(game, still, 0.01);
    const spawned = game.enemies.find((enemy) => enemy.id === index);
    assert.ok(outside(spawned));
    const distance = () => Math.hypot(spawned.x - game.player.x, spawned.y - game.player.y);
    const before = distance();
    advance(game, 0.08);
    assert.ok(distance() < before);
  }
  assert.ok(game.enemies.length > 1);
});

test("standing still is survivable at first and loses near the thirty-second mark", () => {
  for (const seed of [197753, 791012, 3559554]) {
    let value = seed;
    const game = createGame(() => ((value = (Math.imul(value, 1664525) + 1013904223) >>> 0) / 4294967296));
    while (!game.defeat && game.time < 40) update(game, still, 1 / 60);
    assert.equal(game.player.hp, 0);
    assert.ok(game.time >= 26 && game.time <= 34, `survived ${game.time.toFixed(1)}s`);
  }
});
