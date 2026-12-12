import { createCanvas, loadImage } from "@napi-rs/canvas";
import { readFile, writeFile } from "node:fs/promises";
import { CAST, createGame, update } from "../src/combat.js";
import { drawPlayer, render } from "../src/render.js";
import { HEROES } from "../src/campaign.js";

const assets = { heroes:{}, staff:await loadImage("public/sprites/staff.webp") };
const game = createGame(Math.random, false, "staff");
const canvas = createCanvas(6*206,8*184);
const ctx = canvas.getContext("2d");
for (const [index,id] of Object.keys(HEROES).entries()) {
  const path = "public/sprites/" + id + "-staff";
  assets.heroes[id+"-staff"] = {
    body:await loadImage(path+".webp"),
    metadata:JSON.parse(await readFile(path+".json","utf8")),
  };
  for (let d=0;d<4;d++) {
    for (const [col,t] of [-2,-1,.26,.43,.64,.86].entries()) {
      const row = index*4+d;
      ctx.save();
      ctx.translate(col*206,row*184);
      ctx.fillStyle = (col+row)%2 ? "#233e47" : "#1e3540";
      ctx.fillRect(0,0,206,184);
      ctx.scale(1.65,1.65);
      Object.assign(game.player,{x:62,y:96,facing:d,moving:t===-1,walk:.1});
      game.attack=t>=0 ? {elapsed:t*CAST.duration,direction:d} : null;
      drawPlayer(ctx,game,assets,id);
      ctx.restore();
    }
  }
}
await writeFile("art/survival/staff-poses.png",canvas.toBuffer("image/png"));

// Capture a real automatic cast, including its flight and target.
for (const key of ["fireball","meadow","bestiary"]) {
  assets[key] = await loadImage("public/sprites/"+key+".webp");
}
let seed = 7;
const battle = createGame(() => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0)/2**32, false, "staff");
battle.firstEdge = 1;
const frame = createCanvas(1280,688);
for (let i=0;i<3000;i++) {
  update(battle, {x:0,y:0}, 1/60, assets.heroes["cartethyia-staff"].metadata);
  if (battle.time > 31 && battle.enemies.length >= 5 && battle.fireballs.some(b => Math.abs(b.x-battle.player.x)>75 &&
      Math.abs(b.x-battle.player.x)<225 && Math.abs(b.y-battle.player.y)<95)) {
    render(frame.getContext("2d"),battle,assets,"cartethyia");
    await writeFile("art/survival/fireball.png",frame.toBuffer("image/png"));
    break;
  }
}
