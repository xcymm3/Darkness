import { test } from "node:test";
import assert from "node:assert/strict";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { readFile } from "node:fs/promises";
import { advanceCampaign, createCampaign, cycleHero, HEROES, returnToRoom, saveCampaign, selectHero } from "./campaign.js";
import { drawPlayer, playerPose } from "./render.js";
import { BLADE, weaponPoint } from "./blade.js";
import { movePlayer, SLASH } from "./combat.js";

const assets = { heroes: {} };
for (const [id, {atlas, format}] of Object.entries(HEROES)) {
  const metadata = JSON.parse(await readFile("public/sprites/" + atlas + ".json", "utf8"));
  const body = await loadImage("public/sprites/" + atlas + "." + format);
  assets.heroes[id] = {metadata, body};
  await loadImage("public/sprites/" + id + "-portrait.png");
}
assets.sword = await loadImage("public/sprites/sword.png");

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

for (const heroId of ["rose", "cartethyia"]) {
  test(heroId + " · wrist follows the same two arm links through all poses", () => {
    const {directions, anchor} = assets.heroes[heroId].metadata;
    const dist = (a,b)=> Math.hypot(a[0]-b[0], a[1]-b[1]);
    const base = directions[0].idle[0];
    const length = dist(base.shoulder,base.elbow);
    for (const {idle,walk,attack} of directions) {
      for (const pose of [...idle,...walk,...attack]) {
        assert(Math.abs(dist(pose.shoulder,pose.elbow)-length)<.01);
        assert(Math.abs(dist(pose.elbow,pose.grip)-length)<.01);
        const {tip,pivot,size} = BLADE;
        assert.deepEqual(weaponPoint(pose,0),pose.grip);
        assert(Math.abs(dist(weaponPoint(pose),pose.grip)-tip)<.01);
        assert(pivot[0]+tip < size[0]);
      }
      for (const [i,pose] of walk.entries()) {
        const next = walk[(i+1)%walk.length];
        assert(dist(pose.grip,next.grip)<3);
        assert(Math.abs(pose.angle-next.angle)<6);
        assert(weaponPoint(pose)[1] < anchor[1]-5);
      }
      for (const [i,pose] of attack.entries()) {
        assert(dist(pose.grip,attack[(i+1)%attack.length].grip)<14);
      }
      assert.deepEqual(attack[0].grip,attack.at(-1).grip);
      assert.equal(attack[0].angle,attack.at(-1).angle);
    }
  });

  test(heroId + " · a moving strike keeps the upper pose while stepping in the movement direction", () => {
    const {game} = createCampaign();
    const {metadata:m,body} = assets.heroes[heroId];
    game.attack = {direction:0,elapsed:.15};
    const target = playerPose(game,m);
    const calls = [];
    const ctx = createCanvas(256,256).getContext("2d");
    const draw = ctx.drawImage.bind(ctx);
    ctx.drawImage = (image,...args) => {
      if (image===body) calls.push(args.slice(0,2));
      draw(image,...args);
    };
    for (const [x,y,dir] of [[0,-1,0],[-1,0,1],[1,1,0],[-.5,1,1]]) {
      movePlayer(game,{x,y},.05);
      drawPlayer(ctx,game,assets,heroId);
      const i = Math.floor(game.player.walk*m.fps.walk)%12;
      assert.deepEqual(calls.shift(),m.directions[dir].walk[i].feet);
      assert.deepEqual(calls.shift(),[target.column*m.cell,target.row*m.cell]);
    }
  });

  test(heroId + " · all 72 HD frames have alpha margins, a grip in the figure, valid rows and columns", () => {
    const {metadata:m,body} = assets.heroes[heroId];
    const {cell,size} = m;
    assert.equal(m.directions.length,2);
    const ctx = createCanvas(body.width,body.height).getContext("2d");
    ctx.drawImage(body,0,0);
    const rgba = ctx.getImageData(0,0,body.width,body.height).data;
    const cells = new Set();
    for (const actions of m.directions) {
      for (const action of ["idle","walk","attack"]) {
        assert.equal(actions[action].length,12);
      for (const {row,column,grip,angle,feet} of actions[action]) {
          const left = column*cell, top = row*cell;
          assert(left>=0 && top>=0 && left+cell<=body.width && top+cell<=body.height);
          assert(Number.isFinite(angle));
          cells.add(row+":"+column);
          const alpha = (x,y) => rgba[4*((top+y)*body.width+left+x)+3];
          const [gx,gy] = grip.map(v=>Math.floor(v*cell/size));
          assert(alpha(gx,gy) > 50, "unattached grip at "+row+":"+column);
        if (action !== "idle") {
          const [x,y] = feet, {width:w,height:h}=m.feet;
          assert(x>=cell*12 && x+w<=body.width && y>=0 && y+h<=body.height);
          const a = (i,j)=>rgba[4*((y+j)*body.width+x+i)+3];
          for(let i=0;i<w;i++) assert(Math.max(a(i,0),a(i,h-1))<15);
          for(let j=0;j<h;j++) assert(Math.max(a(0,j),a(w-1,j))<15);
        }
          for (let i=0;i<cell;i++) {
            assert(Math.max(alpha(i,0),alpha(i,cell-1),alpha(0,i),alpha(cell-1,i)) < 15,
              "clipped body at "+row+":"+column);
          }
        }
      }
    }
    assert.equal(cells.size,72);
  });

  test(heroId + " · idle and walk repeat, the blade draws as a separate layer in every direction", () => {
    const { game } = createCampaign();
    const m = assets.heroes[heroId].metadata;
    const ctx = createCanvas(240,240).getContext("2d");
    ctx.scale(2,2);
    const p = game.player;
    p.x = 60; p.y = 86;
    for (let d=0;d<2;d++) {
      p.facing = d;
      for (const action of ["idle","walk"]) {
        p.moving = action==="walk";
        const track = m.directions[d][action];
        for (let n=0;n<24;n++) {
          game.time = p.walk = (n+.1)/m.fps[action];
          assert.equal(playerPose(game,m),track[n%12]);
        }
        const draw = ctx.drawImage.bind(ctx);
        let bladeCount = 0;
        ctx.drawImage = (image,...args) => {
          if (image === assets.sword) bladeCount++;
          draw(image,...args);
        };
        drawPlayer(ctx,game,assets,heroId);
        ctx.drawImage = draw;
        assert.equal(bladeCount,1);
      }
    }
  });

  test(heroId + " · auto-attack connects on the correct frame on both sides even when switching mid-swing", () => {
    for (let d=0;d<2;d++) {
      const campaign = createCampaign();
      selectHero(campaign,heroId);
      startRun(campaign);
      const {game} = campaign;
      game.nextSpawn = Infinity;
      const p = game.player, a = d*Math.PI;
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
      tick(SLASH.duration*SLASH.impact-.04+.0001);
      const pose = playerPose(game,assets.heroes[heroId].metadata);
      assert.equal(pose.column,5);
      assert(Math.cos((pose.angle-d*180)*Math.PI/180)>.999);
      assert.equal(target.hp,100-SLASH.damage);
      for (let n=0;n<20;n++) tick(.015);
      assert.equal(target.hp,100-SLASH.damage);
    }
  });
}

test("vertical travel and sword hits retain the last side while aiming freely", () => {
  for (const y of [-1,1]) for (const x of [-1,1]) {
    const c = createCampaign();
    startRun(c);
    const g = c.game;
    g.nextSpawn = Infinity;
    movePlayer(g,{x,y:0},.1);
    const {x:px,y:py,facing} = g.player;
    movePlayer(g,{x:0,y},.1);
    assert.equal(g.player.x,px);
    assert((g.player.y-py)*y>0);
    assert.equal(g.player.facing,facing);
    assert.equal(g.player.moveDirection,facing);
    const target = {x:px,y:g.player.y+48*y,hp:100,flash:0,kind:0};
    g.enemies.push(target);
    for (let i=0;i<14;i++) advanceCampaign(c,{x:0,y:0},1/60);
    assert.equal(g.attack.direction,facing);
    assert.equal(target.hp,100-SLASH.damage);
  }
});
