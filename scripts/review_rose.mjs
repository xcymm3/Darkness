// Offline preview of the actual game renderer. Run from the project root.
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { readFile, writeFile } from "node:fs/promises";
import { createGame } from "../src/combat.js";
import { HEROES } from "../src/campaign.js";
import { WEAPONS } from "../src/gear.js";
import { drawPlayer } from "../src/render.js";

const actor = process.argv[2] === "cartethyia" ? "cartethyia" : "rose";
const folder = actor === "rose" ? "art/rose-motion" : "art/cartethyia";
const assets = { heroes: {}, weapons: {} };
for (const [id, {atlas, format}] of Object.entries(HEROES)) {
  const metadata = JSON.parse(await readFile("public/sprites/" + atlas + ".json", "utf8"));
  const body = await loadImage("public/sprites/" + atlas + "." + format);
  assets.heroes[id] = {metadata, body};
}
for (const id of Object.keys(WEAPONS)) assets.weapons[id] = await loadImage("public/sprites/" + id + ".png");

const game = createGame();
const size = 184;
const strip = createCanvas(8*size, 4*size), sheet = strip.getContext("2d");
function hero(c, d, action, phase, id) {
  const weapon = WEAPONS[id];
  const p = game.player;
  const {fps} = assets.heroes[actor].metadata;
  game.time = phase * 12 / fps.idle;
  p.x = 60; p.y = 87; p.facing = d; p.walk = phase*12/fps.walk; p.moving = action === "walk";
  game.equipped = id;
  game.attack = action === "attack" ? { weapon:id, elapsed:phase*weapon.duration, aim:d*Math.PI/4, direction:d } : null;
  c.imageSmoothingEnabled = false;
  drawPlayer(c,game,assets,actor);
}
const bg = (c,w,h) => { c.fillStyle="#30332f"; c.fillRect(0,0,w,h); };
bg(sheet,strip.width,strip.height);
for (let d=0; d<8; d++) {
  for (const [i,[type,t,id]] of [["idle",0,"sword"],["walk",.44,"sword"],["attack",.43,"sword"],["attack",.51,"axe"]].entries()) {
    sheet.save(); sheet.translate(d*size,i*size);sheet.scale(size/120,size/120);
    hero(sheet,d,type,t,id);sheet.restore();
  }
}
await writeFile(folder+"/equipment.png",strip.toBuffer("image/png"));
const all = createCanvas(12*120,8*120), c = all.getContext("2d");
for (const type of ["attack","walk","idle"]) {
  bg(c,all.width,all.height);
  for(let d=0;d<8;d++) for(let k=0;k<12;k++) {
    c.save(); c.translate(k*120,d*120);
    hero(c,d,type,(k+.25)/12,"sword");
    c.restore();
  }
  await writeFile(folder+"/"+type+".png", all.toBuffer("image/png"));
}
// Simultaneous movement and attacks, played at half speed for wrist inspection.
if (process.argv.includes("--closeup")) {
  const close = createCanvas(900,480), pen = close.getContext("2d");
  for (let n=0; n<72; n++) {
    bg(pen,close.width,close.height);
    for (const [row,id] of ["cartethyia","rose"].entries()) {
      for (const [col,d] of [0,1,7].entries()) {
        pen.save();
        pen.translate(col*300,row*240);
        pen.scale(2.15,2.15);
        Object.assign(game.player,{x:63,y:89,facing:d,moveDirection:d,moving:true,walk:n/48});
        game.equipped = "sword";
        const elapsed = (n-24)/48;
        game.attack = elapsed>=0 && elapsed<WEAPONS.sword.duration
          ? {weapon:"sword",elapsed,aim:d*Math.PI/4,direction:d} : null;
        drawPlayer(pen,game,assets,id);
        pen.restore();
      }
    }
    if (!process.stdout.write(close.toBuffer("image/png"))) {
      await new Promise(resolve=>process.stdout.once("drain",resolve));
    }
  }
} else if (process.argv.includes("--frames")) {
  const sample = createCanvas(960, 480), brush = sample.getContext("2d");
  for (let n=0;n<48;n++) {
    bg(brush,960,480);
    for(let d=0;d<8;d++) for(let row=0; row<4; row++) {
      brush.save(); brush.translate(d*120,row*120);
      const t=[n/48,n%12/12,(n%24)/9,(n%24)/13][row];
      const action = ["idle","walk","attack","attack"][row];
      hero(brush,d,t>=1?"idle":action,t>=1?0:t,row===3?"axe":"sword");
      brush.restore();
    }
    if (!process.stdout.write(sample.toBuffer("image/png"))) {
      await new Promise(resolve=>process.stdout.once("drain",resolve));
    }
  }
}
