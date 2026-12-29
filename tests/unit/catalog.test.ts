import { test } from "node:test";
import assert from "node:assert/strict";
import garden from "../../src/catalog/garden.json" with { type: "json" };
import { parseCatalog } from "../../src/catalog/parseCatalog.ts";

test("校验目录并冻结独立快照", () => {
  const copy = structuredClone(garden);
  const rules = parseCatalog(copy);
  copy.enemies[0]!.hp = 99;
  assert.equal(rules.enemies[0]?.hp, garden.enemies[0]!.hp);
  assert.ok(Object.isFrozen(rules.waves[0]?.spawn));
  assert.ok(Object.isFrozen(rules.preparation.prices));
});

const invalid: [string, (draft: typeof garden) => void, RegExp][] = [
  ["重复怪物", d => { d.enemies[1]!.id = d.enemies[0]!.id; }, /enemies\[1\].id/],
  ["未定义引用", d => { Object.assign(d.waves[0]!.spawn, {unknown: 1}); }, /spawn.unknown/],
  ["缺失字段", d => { Reflect.deleteProperty(d.boss, "hp"); }, /boss.hp/],
  ["名额不符", d => { d.waves[8]!.peaks[1] = 1; }, /waves\[8\]/],
  ["掉币过多", d => { d.waves[1]!.coinDrops = 500; }, /coinDrops/],
  ["宝箱过多", d => { d.waves[1]!.chests = 3; }, /chests/],
  ["无效时长", d => { d.waves[0]!.duration = 0; }, /duration/],
  ["非法价格", d => { d.preparation.prices[1] = 1; }, /prices/],
  ["不兼容结构", d => { d.schemaVersion = 3; }, /schemaVersion/],
  ["不支持的视野", d => { d.view[0] = 1281; }, /map/],
];
for (const [label, change, error] of invalid) {
  test("拒绝" + label, () => {
    const draft = structuredClone(garden);
    change(draft);
    assert.throws(() => parseCatalog(draft), error);
  });
}
