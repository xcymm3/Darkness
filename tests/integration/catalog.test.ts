import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import garden from "../../src/catalog/garden.json" with { type: "json" };
import { families, familyPool } from "../../src/game/monster-tiers.ts";
import { wavePlan } from "../../src/game/waves.ts";
import { parseCatalog } from "../../src/catalog/parseCatalog.ts";

const catalog = parseCatalog(garden);
function rows(name: string) {
  return readFileSync(new URL("../../design/gdd/" + name + ".md", import.meta.url), "utf8")
    .split(/\r?\n/).filter(s => /^\| (?:[1-9]|1[1-9]) \|/.test(s))
    .map(s => s.split("|").slice(1, -1).map(v => v.trim()));
}

test("06 十八个普通波投放量、生命总和与配置逐行一致", () => {
  const waves = rows("gold-and-summons").filter(row => row[1]?.includes("/"));
  assert.equal(waves.length, 18);
  let previousHPPerSecond = 0;
  waves.forEach((row, i) => {
    const wave = i < 9 ? i + 1 : i + 2;
    assert.equal(Number(row[0]), wave);
    const { spawn, peaks, duration, coinDrops, chests } = wavePlan(wave);
    assert.deepEqual(row.slice(5,8).map(Number), [duration, coinDrops, chests]);
    assert.deepEqual(peaks, row[2]!.split("/").map(Number));
    assert.deepEqual(catalog.enemies.map(e => spawn[e.id]), row[1]!.split("/").map(Number));
    assert.equal(peaks.reduce((a,b) => a+b, 0), Number(row[3]));
    const roster = catalog.enemies.flatMap((e, k) => familyPool(k, wave, spawn[e.id]!));
    const total = roster.reduce((n, e) => n + families[e.k]![e.tier].hp, 0);
    assert.equal(total, Number(row[4]));
    assert.deepEqual([0, 1, 2].map(t => roster.filter(e => e.tier === t).length), row[8]!.split("/").map(Number));
    assert.ok(total / duration > previousHPPerSecond, `第 ${wave} 波每秒投放生命应递增`);
    previousHPPerSecond = total / duration;
  });
});

test("装备金币档和金币抽价", () => {
  const p = catalog.preparation;
  assert.deepEqual(p.prices,[25,40,80,200]);
  assert.equal(p.capacity, 36);
  assert.equal(p.goldChance, 15);
  assert.deepEqual(Array.from({length: 5}, (_,i) => p.firstCost + i*p.costStep),
    [10,15,20,25,30]);
});
