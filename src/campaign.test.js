import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceCampaign, createCampaign, returnToRoom, saveCampaign, selectWeapon, selectHero } from "./campaign.js";
import { MAX_HP, chooseUpgrade } from "./combat.js";

test("old saves retain the selected hero and default to sword", () => {
  const saved = { hero: "rose", items: [{ level: 9, type: "axe" }], equipped: "axe-9", cleared: ["forge"] };
  const c = createCampaign(saved);
  assert.deepEqual(saveCampaign(c), { hero: "rose", weapon: "sword" });
  assert.equal(c.game.level, 1);
  selectHero(c, "unknown");
  assert.equal(c.hero, "rose");
  assert.equal(createCampaign({hero:"hood"}).hero,"cartethyia");
});

test("camp is safe and walking right at any height starts a fresh battle directly", () => {
  for (const y of [-1,0,1]) {
    const c = createCampaign({hero:"rose"});
    for (let i = 0; i < 300; i++) advanceCampaign(c,{x:-1,y},1/60);
    assert(c.game.inRoom && !c.game.enemies.length);
    assert(c.armory);
    selectWeapon(c,"sword");
    for (let i = 0; i < 300 && c.game.inRoom; i++) advanceCampaign(c,{x:1,y:0},1/60);
    assert(!c.game.inRoom);
    assert.equal(c.game.time,0);
    c.game.level = 10;
    c.game.ranks.sharp = 9;
    c.game.player.hp = 0;
    c.game.defeat = true;
    returnToRoom(c);
    assert(c.game.inRoom);
    assert.equal(c.game.xp,0);
    assert.equal(c.game.level,1);
    assert.deepEqual(c.game.ranks, { sharp:0, swift:0, dance:0 });
    assert.equal(c.game.player.hp,MAX_HP);
    assert.equal(c.hero,"rose");
  }
});

test("the first dragon kill continues play and returning to camp resets the endless run", () => {
  let seed = 1;
  const c = createCampaign(null, () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 2**32);
  for (let i = 0; i < 120 && c.game.inRoom; i++) advanceCampaign(c,{x:1,y:0},1/60);
  const g = c.game;
  let boss;
  for (let frame = 1; frame <= 60 * 155 && !g.bossKills; frame++) {
    const gem = g.gems[0];
    const input = gem && !g.boss ? { x: gem.x - g.player.x, y: gem.y - g.player.y } : { x: 0, y: 0 };
    advanceCampaign(c,input,1/60);
    while (g.pendingUpgrades) {
      const choice = ["sharp", "dance", "swift"][(g.level - g.pendingUpgrades - 1) % 3];
      assert(chooseUpgrade(g, choice));
    }
    assert(!g.defeat);
    if (frame < 7200) assert.equal(g.boss,null);
    if (frame === 7200) {
      assert.equal(g.time,120);
      boss = g.boss;
      assert(boss && !g.bossKills && g.level > 1);
    }
    if (boss && !g.bossKills) assert.equal(g.boss,boss);
  }
  assert(g.bossKills === 1 && boss.hp <= 0 && !g.enemies.includes(boss));
  assert.equal(g.ranks.sharp + g.ranks.dance + g.ranks.swift, g.level-1);
  const end = g.time;
  advanceCampaign(c,{x:1,y:0},1);
  assert.equal(g.time,end+1);
  assert.equal(g.hpScale,2);
  assert.equal(g.nextBossAt,240);
  assert.equal(g.boss,null);
  returnToRoom(c);
  assert.equal(c.game.bossKills,0);
  assert.equal(c.game.hpScale,1);
  assert.equal(c.game.nextBossAt,120);
});
