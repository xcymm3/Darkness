// Render both loadouts with the game's side poses. Requires ffmpeg on PATH.
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createGame, update } from "../src/combat.js";
import { HEROES } from "../src/campaign.js";
import { drawPlayer } from "../src/render.js";

const assets = {heroes:{}};
for (const key of ["sword","staff","meadow","fireball"]) {
  assets[key] = await loadImage("public/sprites/"+key+(key==="sword"?".png":".webp"));
}
const actors = [];
for (const [row,id] of Object.keys(HEROES).entries()) {
  for (const [col,weapon] of ["sword","staff"].entries()) {
    const key = weapon==="staff" ? id+"-staff" : id;
    const base = "public/sprites/"+key;
    const metadata = JSON.parse(await readFile(base+".json","utf8"));
    assets.heroes[key] = {body:await loadImage(base+".webp"),metadata};
    const game = createGame(Math.random,false,weapon);
    game.nextSpawn = Infinity;
    Object.assign(game.player,{x:80,y:84});
    actors.push({row,col,id,game,metadata});
  }
}

const canvas = createCanvas(800,416);
const ctx = canvas.getContext("2d");
const encoder = spawn("ffmpeg",["-loglevel","error","-y","-framerate","24","-f","image2pipe",
  "-vcodec","png","-i","pipe:0","-filter_complex",
  "[0:v]split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle",
  "-loop","0","art/survival/sides.gif"],{windowsHide:true,stdio:["pipe","inherit","inherit"]});
const done = once(encoder,"close");
ctx.scale(2,2);
for (let frame=0;frame<96;frame++) {
  const sign = frame<48 ? 1 : -1;
  const phase = frame%48;
  ctx.drawImage(assets.meadow,-152,-130,768,512);
  ctx.fillStyle="#142b3650";
  ctx.fillRect(0,0,400,208);
  for (const {row,col,id,game,metadata} of actors) {
    const p = game.player;
    // Half-speed walk followed by a real attack against an unseen practice target.
    if (phase===28) {
      game.enemies.push({x:p.x+sign*(col?160:48),y:p.y,kind:0,hp:500,flash:0,phase:0});
    }
    if (phase===46) game.enemies.length = 0;
    const walk = phase>=12 && phase<26;
    const input = {x:walk ? sign : 0,y:0};
    for (let n=0;n<3;n++) update(game,input,(walk ? .5 : 1)/72,metadata);
    ctx.save();
    ctx.translate(col*200,row*104);
    ctx.beginPath();
    ctx.rect(0,0,200,104);
    ctx.clip();
    drawPlayer(ctx,game,assets,id);
    for (const ball of game.fireballs) {
      ctx.save();
      ctx.translate(ball.x,ball.y);
      ctx.rotate(ball.angle);
      ctx.drawImage(assets.fireball,-35,-19,52,38);
      ctx.restore();
    }
    ctx.restore();
  }
  if (!encoder.stdin.write(canvas.toBuffer("image/png"))) await once(encoder.stdin,"drain");
}
encoder.stdin.end();
if ((await done)[0]!==0) throw Error("GIF encoding failed");
