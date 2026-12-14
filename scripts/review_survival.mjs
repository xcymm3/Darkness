// Render the actual game at a reproducible point in a run, without browser automation.
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { readFile, writeFile } from "node:fs/promises";
import { createCampaign, advanceCampaign } from "../src/campaign.js";
import { WIDTH, HEIGHT, chooseUpgrade } from "../src/combat.js";
import { render } from "../src/render.js";

const assets = { heroes: {} };
for (const id of ["gate", "meadow", "bestiary", "armory", "fireball"]) {
  assets[id] = await loadImage("public/sprites/" + id + ".webp");
}
const canvas = createCanvas(WIDTH * 2, HEIGHT * 2);
const ctx = canvas.getContext("2d");
let seed = 1;
const campaign = createCampaign(null, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const { hero } = campaign;
assets.heroes[hero] = {
  metadata: JSON.parse(await readFile("public/sprites/" + hero + ".json", "utf8")),
  body: await loadImage("public/sprites/" + hero + ".webp"),
};

async function capture(name, state=campaign) {
  render(ctx, state.game, assets, state.hero);
  await writeFile("art/survival/" + name + ".png", canvas.toBuffer("image/png"));
}
await capture("camp");
while (campaign.game.inRoom) advanceCampaign(campaign, {x: 1, y: 0}, 1/60);
const game = campaign.game;
let savedSlash = false;
for (let i = 0; i < 9000 && !game.defeat; i++) {
  const gem = !game.boss && game.gems[0];
  const {x,y} = game.player;
  const input = gem ? { x: gem.x-x, y: gem.y-y } : { x: 0, y: 0 };
  advanceCampaign(campaign, input, 1/60);
  while (game.pendingUpgrades) {
    const choice = ["sharp", "dance", "swift"][(game.level - game.pendingUpgrades - 1) % 3];
    chooseUpgrade(game, choice);
  }
  if (!savedSlash && game.slashes.some(slash=>slash.age>.05)) {
    await capture("slash");
    savedSlash = true;
  }
  if (i === 7201) await capture("boss");
}
console.log({ bossKills: game.bossKills, hpScale: game.hpScale, seconds: game.time, level: game.level, kills: game.kills, hp: game.player.hp });

const magic = createCampaign({weapon:"staff"}, () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 2**32);
while (magic.game.inRoom) advanceCampaign(magic,{x:1,y:0},1/60);
for (let i=0;i<2400;i++) {
  const g = magic.game;
  advanceCampaign(magic,{x:0,y:0},1/60);
  while (g.pendingUpgrades) chooseUpgrade(g,"dance");
  if (g.time>20 && g.enemies.length>=3 && g.fireballs.some(b=>Math.abs(b.x-g.player.x)>70)) {
    await capture("fireball",magic);
    break;
  }
  if (i===2399) throw Error("Missing fireball capture");
}
