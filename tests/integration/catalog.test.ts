import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import garden from "../../src/catalog/garden.json" with { type: "json" };
import { parseCatalog } from "../../src/catalog/parseCatalog.ts";

const catalog = parseCatalog(garden);
function rows(name: string) {
  return readFileSync(new URL("../../design/gdd/" + name + ".md", import.meta.url), "utf8")
    .split(/\r?\n/).filter(s => /^\| [1-9] \|/.test(s))
    .map(s => s.split("|").slice(1, -1).map(v => v.trim()));
}

test("06 九波投放量、生命总和与配置逐行一致", () => {
  const waves = rows("gold-and-summons").filter(row => row[1]?.includes("/"));
  assert.equal(waves.length, catalog.waves.length);
  catalog.waves.forEach(({ spawn, peaks, duration, coinDrops, chests }, i) => {
    const row = waves[i]!;
    assert.deepEqual(row.slice(5,8).map(Number), [duration, coinDrops, chests]);
    assert.deepEqual(peaks, row[2]!.split("/").map(Number));
    assert.deepEqual(catalog.enemies.map(e => spawn[e.id]), row[1]!.split("/").map(Number));
    assert.equal(peaks.reduce((a,b) => a+b, 0), Number(row[3]));
    assert.equal(catalog.enemies.reduce((n,e) => n + spawn[e.id]! * e.hp, 0), Number(row[4]));
  });
});

test("装备金币档和金币抽价", () => {
  const p = catalog.preparation;
  assert.deepEqual(p.prices,[20,40,65,100]);
  assert.equal(p.capacity, 36);
  assert.equal(p.goldChance, 15);
  assert.deepEqual(Array.from({length: 5}, (_,i) => p.firstCost + i*p.costStep),
    [10,15,20,25,30]);
});
