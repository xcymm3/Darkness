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
  const waves = rows("enemies-and-waves").filter(row => row[1]?.includes("/"));
  assert.equal(waves.length, catalog.waves.length);
  catalog.waves.forEach(({ spawn, peaks }, i) => {
    const row = waves[i]!;
    assert.deepEqual(peaks, row[2]!.split("/").map(Number));
    assert.deepEqual(catalog.enemies.map(e => spawn[e.id]), row[1]!.split("/").map(Number));
    assert.equal(peaks.reduce((a,b) => a+b, 0), Number(row[3]));
    assert.equal(catalog.enemies.reduce((n,e) => n + spawn[e.id]! * e.hp, 0), Number(row[4]));
  });
});

test("07 四档货架及 03 首轮五抽采用同一配置", () => {
  const p = catalog.preparation;
  const weights = rows("gold-and-equipment-shop").filter(row => row.length === 5);
  assert.deepEqual(weights.map(row => row.slice(1).map(Number)), p.shelfWeights);
  assert.deepEqual(p.prices, [45, 90, 150, 230]);
  assert.equal(p.capacity, 36);
  assert.equal(p.goldChance, 15);
  assert.deepEqual(Array.from({length: 5}, (_,i) => p.firstCost + i*p.costStep),
    [10,15,20,25,30]);
});
