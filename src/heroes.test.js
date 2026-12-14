import { test } from "node:test";
import assert from "node:assert/strict";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { readFile } from "node:fs/promises";
import { advanceCampaign, createCampaign, cycleHero, HEROES, returnToRoom, saveCampaign } from "./campaign.js";
import { drawPlayer, playerPose } from "./render.js";
import { createGame, movePlayer, update, SLASH } from "./combat.js";

const assets = { heroes: {} };
for (const [id, {atlas, format}] of Object.entries(HEROES)) {
  const metadata = JSON.parse(await readFile("public/sprites/" + atlas + ".json", "utf8"));
  const body = await loadImage("public/sprites/" + atlas + "." + format);
  assets.heroes[id] = {metadata, body};
  await loadImage("public/sprites/" + id + "-portrait.png");
}

function startRun(campaign) {
  advanceCampaign(campaign,{x:1,y:0},2);
  assert.equal(campaign.game.inRoom,false);
}

test("C cycles through both heroes and persists Cartethyia without restarting the run", () => {
  const campaign = createCampaign();
  startRun(campaign);
  const run = campaign.game;
  run.player.hp = 63;
  run.time = 7.4;
  for (const expected of ["rose", "cartethyia", "rose", "cartethyia"]) {
    cycleHero(campaign);
    assert.equal(campaign.hero, expected);
    assert.equal(campaign.game, run);
    assert.equal(run.player.hp, 63);
    assert.equal(run.time, 7.4);
  }
  assert.equal(createCampaign(saveCampaign(campaign)).hero, "cartethyia");
  returnToRoom(campaign);
  assert.equal(campaign.hero, "cartethyia");
});

const directions = [{x:1,y:0},{x:0,y:1},{x:-1,y:0},{x:0,y:-1}];
const idle = {x:0,y:0};

for (const [id,{metadata:m,body}] of Object.entries(assets.heroes)) {
  test(id+" · four directions with only idle and walk, no clipped or missing frames", () => {
    const {cell} = m;
    assert.equal(m.directions.length,4);
    assert.equal(body.width,12*cell);
    assert.equal(body.height,8*cell);
    const ctx = createCanvas(body.width,body.height).getContext("2d");
    ctx.drawImage(body,0,0);
    const pixels = ctx.getImageData(0,0,body.width,body.height).data;
    const cells = new Set();
    for (const tracks of m.directions) {
      assert.deepEqual(Object.keys(tracks),["idle","walk"]);
      for (const frames of Object.values(tracks)) {
        assert.equal(frames.length,12);
        for (const {row,column} of frames) {
          assert(row>=0 && row<8 && column>=0 && column<12);
          cells.add(row+":"+column);
          const alpha = (x,y)=>pixels[4*((row*cell+y)*body.width+column*cell+x)+3];
          assert(alpha(cell/2,cell/2)>50);
          for(let i=0;i<cell;i++) {
            assert(Math.max(alpha(i,0),alpha(i,cell-1),alpha(0,i),alpha(cell-1,i))<15,
              "clipped frame "+row+":"+column);
          }
        }
      }
    }
    assert.equal(cells.size,96);
  });

  test(id+" · either loadout renders just one unarmed body through both loops", () => {
    const ctx = createCanvas(160,160).getContext("2d");
    const calls = [];
    const draw = ctx.drawImage.bind(ctx);
    ctx.drawImage = (image,...args)=>{
      assert.equal(image,body);
      calls.push(args.slice(0,2));
      draw(image,...args);
    };
    for (const weapon of ["sword","staff"]) {
      const g = createGame(Math.random,false,weapon);
      for (const [d,input] of directions.entries()) {
        movePlayer(g,input,.01);
        for (const action of ["walk","idle"]) {
          if (action==="idle") movePlayer(g,idle,.01);
          for (let i=0;i<24;i++) {
            g.time = g.player.walk = (i+.1)/m.fps[action];
            g.attack = {aim:Math.PI,elapsed:i/60,hit:i>10};
            const expected = m.directions[d][action][i%12];
            assert.equal(playerPose(g,m),expected);
            drawPlayer(ctx,g,assets,id);
            assert.deepEqual(calls.splice(0),[[expected.column*m.cell,expected.row*m.cell]]);
          }
        }
      }
    }
  });
}

test("turning during an attack never locks movement, stopping keeps the last direction", () => {
  for (const weapon of ["sword","staff"]) {
    const g = createGame(Math.random,false,weapon);
    g.nextSpawn = Infinity;
    g.enemies.push({x:g.player.x+42,y:g.player.y,kind:0,hp:500,flash:0});
    update(g,idle,1/60);
    assert(g.attack);
    for (const [d,input] of directions.entries()) {
      update(g,input,1/60);
      assert.equal(g.player.facing,d);
      update(g,idle,1/60);
      assert.equal(g.player.facing,d);
    }
  }
});

test("sword energy follows the hit angle in all directions while the hero stays still", () => {
  for (const input of [...directions,{x:1,y:1}]) {
    const c = createCampaign();
    startRun(c);
    const g = c.game;
    g.nextSpawn = Infinity;
    const p = g.player;
    const enemy = {x:p.x+38*input.x,y:p.y+38*input.y,hp:100,kind:0,flash:0};
    g.enemies.push(enemy);
    advanceCampaign(c,idle,1/60);
    cycleHero(c);
    assert.equal(g.slashes.length,0);
    advanceCampaign(c,idle,SLASH.duration*SLASH.impact+.001);
    assert.equal(g.slashes.length,1);
    const slash = g.slashes[0];
    assert.equal(slash.angle,Math.atan2(input.y,input.x));
    assert.equal(enemy.hp,100-SLASH.damage);
    assert.equal(p.facing,0);
    assert.equal(p.moving,false);
    update(g,directions[1],.05);
    assert.equal(slash.y,p.y-21-.05*137);
    update(g,idle,SLASH.lifetime);
    assert.equal(g.slashes.length,0);
    assert.equal(enemy.hp,100-SLASH.damage);
  }
});
