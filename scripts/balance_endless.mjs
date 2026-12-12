// Reproducible 60 Hz runs with the same rigs, upgrades and combat loop as the game.
import { readFileSync } from "node:fs";
import { advanceCampaign, createCampaign } from "../src/campaign.js";
import { chooseUpgrade } from "../src/combat.js";

const staff = JSON.parse(readFileSync("public/sprites/cartethyia-staff.json","utf8"));
const heroes = { "cartethyia-staff": { metadata:staff } };
const builds = {
  sword: ["sharp","dance"],
  staff: ["sharp","dance","dance"],
};

function simulate(seed, weapon, keepMoving) {
  const random = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 2**32;
  const campaign = createCampaign({weapon}, random);
  while (campaign.game.inRoom) advanceCampaign(campaign,{x:1,y:0},1/60);
  const g = campaign.game;
  const choices = builds[weapon];
  // Stop measuring at eleven minutes. The game itself has no timer cutoff.
  while (g.time < 660 && !g.defeat) {
    const p = g.player;
    let gem = g.gems[0];
    if (weapon === "staff") {
      let best = Infinity;
      for (const target of g.gems) {
        const distance = (p.x-target.x)**2 + (p.y-target.y)**2;
        if (distance < best) {
          gem = target;
          best = distance;
        }
      }
    }
    if (g.boss && !keepMoving) gem = null;
    const input = gem ? {x:gem.x-p.x,y:gem.y-p.y} : {x:0,y:0};
    advanceCampaign(campaign,input,1/60,heroes);
    while (g.pendingUpgrades) {
      chooseUpgrade(g,choices[(g.level-g.pendingUpgrades-1)%choices.length]);
    }
  }
  return Math.round(g.time);
}

for (const weapon of Object.keys(builds)) {
  for (const keepMoving of [false,true]) {
    const times = Array.from({length:10},(_,i)=>simulate(i+1,weapon,keepMoving));
    console.log(weapon,keepMoving ? "collect" : "stand vs boss",times.join(", "), "seconds");
  }
}
