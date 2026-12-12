import { test } from "node:test";
import assert from "node:assert/strict";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { readFile } from "node:fs/promises";
import { advanceCampaign, createCampaign, cycleHero, enterDungeon, equipItem, HEROES, returnToRoom, saveCampaign, selectHero } from "./campaign.js";
import { WEAPONS } from "./gear.js";
import { drawPlayer, playerPose } from "./render.js";

const assets = { heroes: {}, weapons: {} };
for (const [id, {atlas, format}] of Object.entries(HEROES)) {
  const metadata = JSON.parse(await readFile("public/sprites/" + atlas + ".json", "utf8"));
  const body = await loadImage("public/sprites/" + atlas + "." + format);
  assets.heroes[id] = {metadata, body};
  await loadImage("public/sprites/" + id + "-portrait.png");
}
for (const key of Object.keys(WEAPONS)) assets.weapons[key] = await loadImage("public/sprites/" + key + ".png");

test("legacy inventory and clears survive hero selection, dungeon entry and reload", () => {
  const saved = { equipped:"axe-8", items:[{type:"axe",level:8}], cleared:["forge"] };
  const campaign = createCampaign(saved);
  assert.equal(campaign.hero,"cartethyia");
  assert.equal(createCampaign({ ...saved, hero:"hood" }).hero, "cartethyia");
  assert.equal(createCampaign({ ...saved, hero:"rose" }).hero, "rose");
  assert.deepEqual(Object.keys(HEROES), ["cartethyia", "rose"]);
  selectHero(campaign,"rose");
  campaign.panel = "portal";
  enterDungeon(campaign,"crypt");
  assert.equal(campaign.hero,"rose");
  assert.equal(campaign.game.level,8);
  returnToRoom(campaign);
  const restored = createCampaign(saveCampaign(campaign));
  selectHero(restored,"unknown");
  assert.equal(restored.hero,"rose");
  assert.equal(restored.game.equipped,"axe");
  assert.equal(restored.inventory.size,3);
  assert.deepEqual([...restored.cleared],["forge"]);
  assert.equal(createCampaign().hero,"cartethyia");
});

test("C cycles through both heroes and persists Cartethyia without restarting the run", () => {
  const campaign = createCampaign();
  campaign.panel = "portal";
  enterDungeon(campaign, "forge");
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

for (const heroId of ["rose", "cartethyia"]) {
  test(heroId + " · all 288 HD frames have alpha margins, a grip in the figure, valid rows and columns", () => {
    const {metadata:m,body} = assets.heroes[heroId];
    const {cell,size} = m;
    assert.equal(m.directions.length,8);
    const ctx = createCanvas(body.width,body.height).getContext("2d");
    ctx.drawImage(body,0,0);
    const rgba = ctx.getImageData(0,0,body.width,body.height).data;
    const cells = new Set();
    for (const actions of m.directions) {
      for (const action of ["idle","walk","attack"]) {
        assert.equal(actions[action].length,12);
        for (const {row,column,grip,angle} of actions[action]) {
          const left = column*cell, top = row*cell;
          assert(left>=0 && top>=0 && left+cell<=body.width && top+cell<=body.height);
          assert(Number.isFinite(angle));
          cells.add(row+":"+column);
          const alpha = (x,y) => rgba[4*((top+y)*body.width+left+x)+3];
          const [gx,gy] = grip.map(v=>Math.floor(v*cell/size));
          assert(alpha(gx,gy) > 50, "unattached grip at "+row+":"+column);
          for (let i=0;i<cell;i++) {
            assert(Math.max(alpha(i,0),alpha(i,cell-1),alpha(0,i),alpha(cell-1,i)) < 15,
              "clipped body at "+row+":"+column);
          }
        }
      }
    }
    assert.equal(cells.size,288);
  });

  test(heroId + " · idle and walk repeat, weapon changes draw a different layer in every direction", () => {
    const { game } = createCampaign();
    const m = assets.heroes[heroId].metadata;
    const ctx = createCanvas(240,240).getContext("2d");
    ctx.scale(2,2);
    const p = game.player;
    p.x = 60; p.y = 86;
    for (let d=0;d<8;d++) {
      p.facing = d;
      for (const action of ["idle","walk"]) {
        p.moving = action==="walk";
        const track = m.directions[d][action];
        for (let n=0;n<24;n++) {
          game.time = p.walk = (n+.1)/m.fps[action];
          assert.equal(playerPose(game,m),track[n%12]);
        }
        const images = Object.keys(WEAPONS).map(id=>{
          ctx.clearRect(0,0,120,120);
          game.equipped=id;
          drawPlayer(ctx,game,assets,heroId);
          return ctx.getImageData(0,0,240,240).data;
        });
        assert(!Buffer.from(images[0]).equals(Buffer.from(images[1])));
      }
    }
  });

  test(heroId + " · auto-attack connects on the correct frame in all eight directions even when switching mid-swing", () => {
    for (const [key,weapon] of Object.entries(WEAPONS)) {
      for (let d=0;d<8;d++) {
        const campaign = createCampaign();
        selectHero(campaign,heroId);
        campaign.panel = "armory";
        equipItem(campaign,key+"-1");
        campaign.panel = "portal";
        enterDungeon(campaign,"catacombs");
        const {game} = campaign;
        game.nextSpawn = Infinity;
        const p = game.player, a = d*Math.PI/4;
        const target = {x:p.x+48*Math.cos(a),y:p.y+48*Math.sin(a),hp:100,flash:0};
        game.enemies.push(target);
        const tick = dt=>advanceCampaign(campaign,{x:0,y:0},dt);
        tick(.001);
        assert.equal(game.attack.direction,d);
        const attack = game.attack;
        cycleHero(campaign);
        assert.notEqual(campaign.hero,heroId);
        tick(.04);
        assert(playerPose(game,assets.heroes[campaign.hero].metadata));
        selectHero(campaign,heroId);
        assert.equal(game.attack,attack);
        tick(weapon.duration*weapon.impact-.04+.0001);
        const pose = playerPose(game,assets.heroes[heroId].metadata);
        assert.equal(pose.column,5);
        assert(Math.cos((pose.angle-d*45)*Math.PI/180)>.999);
        assert.equal(target.hp,100-weapon.damage);
        for (let n=0;n<20;n++) tick(.015);
        assert.equal(target.hp,100-weapon.damage);
      }
    }
  });
}
