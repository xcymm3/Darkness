// Render four directions and independent combat effects. Requires ffmpeg on PATH.
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createGame, update } from "../src/combat.js";
import { HEROES } from "../src/campaign.js";
import { drawPlayer, drawSlash, drawFireball } from "../src/render.js";

const assets = {heroes:{}};
for (const key of ["meadow","fireball"]) {
  assets[key] = await loadImage("public/sprites/"+key+".webp");
}
const actors = [];
for (const [row,id] of Object.keys(HEROES).entries()) {
  const base = "public/sprites/"+id;
  const metadata = JSON.parse(await readFile(base+".json","utf8"));
  assets.heroes[id] = {body:await loadImage(base+".webp"),metadata};
  for (const [col,weapon] of ["sword","staff"].entries()) {
    const game = createGame(Math.random,false,weapon);
    game.nextSpawn = Infinity;
    Object.assign(game.player,{x:56+col*50,y:91});
    actors.push({row,col,id,game});
  }
}

const canvas = createCanvas(800,640);
const ctx = canvas.getContext("2d");
const encoder = spawn("ffmpeg",["-loglevel","error","-y","-framerate","24","-f","image2pipe",
  "-vcodec","png","-i","pipe:0","-filter_complex",
  "[0:v]split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle",
  "-loop","0","art/survival/motion.gif"],{windowsHide:true,stdio:["pipe","inherit","inherit"]});
const done = once(encoder,"close");
ctx.scale(2,2);
const route = [[0,1],[1,0],[0,-1],[-1,0]];
for (let frame=0;frame<144;frame++) {
  const phase = frame%36;
  const [dx,dy] = route[Math.floor(frame/36)];
  ctx.drawImage(assets.meadow,-152,-130,768,512);
  ctx.fillStyle="#142b3650";
  ctx.fillRect(0,0,400,320);
  for (const {row,col,id,game} of actors) {
    const p = game.player;
    const walk = phase<18;
    const input = {x:walk ? dx*2/3 : 0,y:walk ? dy*2/3 : 0};
    // Alternate releases during the stride and at rest, against invisible targets.
    if (phase===(dx ? 17 : 6)) {
      game.enemies.push({x:p.x+(col ? -122 : 52),y:p.y,kind:0,hp:500,flash:0,phase:0});
    }
    if (phase===(dx ? 26 : 15) + (col ? 8 : 0)) game.enemies.length = 0;
    for (let n=0;n<3;n++) update(game,input,1/72);
    ctx.save();
    ctx.translate(col*200,row*160);
    ctx.beginPath();
    ctx.rect(0,0,200,160);
    ctx.clip();
    // Follow part of the distance so a whole stride fits in each preview tile.
    ctx.translate((56+col*50-p.x)*.55,(91-p.y)*.68);
    for (const arc of game.slashes) drawSlash(ctx,arc);
    drawPlayer(ctx,game,assets,id);
    for (const ball of game.fireballs) drawFireball(ctx,ball,assets.fireball);
    ctx.restore();
  }
  if (!encoder.stdin.write(canvas.toBuffer("image/png"))) await once(encoder.stdin,"drain");
}
encoder.stdin.end();
if ((await done)[0]!==0) throw Error("GIF encoding failed");
