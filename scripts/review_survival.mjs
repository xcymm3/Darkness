// Render the actual game at a reproducible point in a run, without browser automation.
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { readFile, writeFile } from "node:fs/promises";
import { createCampaign, advanceCampaign } from "../src/campaign.js";
import { WIDTH, HEIGHT, chooseUpgrade } from "../src/combat.js";
import { render } from "../src/render.js";

const assets = { heroes: {}, sword: await loadImage("public/sprites/sword.png") };
for (const id of ["gate", "meadow", "bestiary", "armory"]) {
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

async function capture(name) {
  render(ctx, campaign.game, assets, hero);
  await writeFile("art/survival/" + name + ".png", canvas.toBuffer("image/png"));
}
await capture("camp");
while (campaign.game.inRoom) advanceCampaign(campaign, {x: 1, y: 0}, 1/60);
const game = campaign.game;
for (let i = 0; i < 9000 && !game.defeat; i++) {
  const gem = !game.boss && game.gems[0];
  const {x,y} = game.player;
  const input = gem ? { x: gem.x-x, y: gem.y-y } : { x: 0, y: 0 };
  advanceCampaign(campaign, input, 1/60);
  while (game.pendingUpgrades) {
    const choice = ["sharp", "dance", "swift"][(game.level - game.pendingUpgrades - 1) % 3];
    chooseUpgrade(game, choice);
  }
  if (i === 7201) await capture("boss");
}
console.log({ bossKills: game.bossKills, hpScale: game.hpScale, seconds: game.time, level: game.level, kills: game.kills, hp: game.player.hp });
