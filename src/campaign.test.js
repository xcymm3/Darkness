import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceCampaign, closePanel, createCampaign, enterDungeon, equipItem, returnToRoom, saveCampaign, STATIONS } from "./campaign.js";
import { attackPower, DUNGEONS, itemKey, rollWeapon, WEAPONS } from "./gear.js";

const step = 1 / 60;
function seeded(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

function approach(campaign, station) {
  let ticks = 0;
  while (ticks < 360 && !campaign.panel) {
    const target = STATIONS[station];
    const player = campaign.game.player;
    const x = target.x - player.x;
    const y = target.y - player.y;
    const distance = Math.hypot(x, y);
    advanceCampaign(campaign, { x: x / distance, y: y / distance }, step);
    ticks++;
  }
  assert.equal(campaign.panel, station);
  return ticks * step;
}

function play(campaign, dungeon, movement) {
  enterDungeon(campaign, dungeon);
  const game = campaign.game;
  assert.equal(game.dungeon?.id, dungeon);
  while (!game.defeat && !game.victory) {
    const angle = game.time / 1.4;
    advanceCampaign(campaign, { x: Math.cos(angle) * movement, y: Math.sin(angle) * movement }, step);
  }
  return game;
}

test("stations open on approach, pause movement, and can be reopened after leaving", () => {
  const campaign = createCampaign(null, seeded(8));
  enterDungeon(campaign, "crypt");
  assert.equal(campaign.game.dungeon, null);
  approach(campaign, "armory");
  const { player } = campaign.game;
  const x = player.x;
  advanceCampaign(campaign, { x: -1, y: 0 }, .1);
  assert.equal(player.x, x);
  equipItem(campaign, "axe-1");
  closePanel(campaign);
  advanceCampaign(campaign, { x: 0, y: 0 }, step);
  assert.equal(campaign.panel, null);
  for (let i = 0; i < 55; i++) advanceCampaign(campaign, { x: 1, y: 0 }, step);
  approach(campaign, "armory");
  const restored = createCampaign(saveCampaign(campaign), seeded(8));
  assert.equal(restored.game.equipped, "axe");
  assert.equal(restored.game.dungeon, null);
});

test("every tier uses a ten-percent weapon roll and higher tiers yield higher levels", () => {
  for (const dungeon of DUNGEONS) {
    assert.equal(dungeon.drops.reduce((sum, weight) => sum + weight), 100);
    assert.equal(rollWeapon(dungeon, () => .10), null);
    const rolls = [.099, .9999, .9];
    assert.deepEqual(rollWeapon(dungeon, () => rolls.shift()), { type: "axe", level: dungeon.drops.length });
  }
  const odds = DUNGEONS.map((dungeon) => dungeon.drops.slice(5).reduce((sum, weight) => sum + weight, 0));
  assert.ok(odds[0] < odds[1] && odds[1] < odds[2]);
  for (let level = 1; level <= 10; level++) {
    assert.ok(attackPower("axe", level) > attackPower("sword", level));
    if (level > 1) assert.ok(attackPower("sword", level) > attackPower("sword", level - 1));
  }
  assert.ok(WEAPONS.axe.duration + WEAPONS.axe.recovery > WEAPONS.sword.duration + WEAPONS.sword.recovery);
});

test("a full playthrough upgrades through earned drops and clears hard around ten minutes", (t) => {
  const campaign = createCampaign(null, seeded(42));
  let total = approach(campaign, "portal");
  const early = play(campaign, "crypt", 1);
  total += early.time;
  assert.equal(early.defeat, true);
  t.diagnostic(`初装困难关 ${early.time.toFixed(1)} 秒，落败`);
  returnToRoom(campaign);
  for (const id of ["catacombs", "catacombs", "forge", "forge", "crypt", "crypt"]) {
    total += approach(campaign, "armory");
    const score = ({ type, level }) => attackPower(type, level) / (type === "axe" ? .65 : .48);
    const strongest = [...campaign.inventory.values()].sort((a, b) => score(b) - score(a))[0];
    equipItem(campaign, itemKey(strongest));
    closePanel(campaign);
    total += approach(campaign, "portal");
    const run = play(campaign, id, .36);
    total += run.time;
    t.diagnostic(`${run.dungeon.name} LV${run.level} ${WEAPONS[run.equipped].label} · ${run.time.toFixed(1)} 秒 · 掉落 ${run.dropCount} · ${run.victory ? "通关" : "落败"}`);
    if (id === "crypt") {
      assert.ok(run.level >= 6);
    }
    returnToRoom(campaign);
    if (campaign.cleared.has("crypt")) break;
  }
  assert.equal(campaign.cleared.has("crypt"), true);
  assert.ok(total >= 525 && total <= 675, `playthrough took ${total.toFixed(1)} seconds`);
  assert.equal(createCampaign(saveCampaign(campaign)).cleared.size, 3);
  t.diagnostic(`游戏内总计 ${total.toFixed(1)} 秒`);
});
