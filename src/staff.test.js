import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { advanceCampaign, createCampaign, selectWeapon, saveCampaign, returnToRoom, HEROES } from "./campaign.js";
import { CAST, SLASH, attackPower, attackSpeed, chooseUpgrade, createGame, update, upgradeCards } from "./combat.js";
import { drawPlayer, playerPose } from "./render.js";
import { STAFF, weaponPoint } from "./blade.js";

const idle = {x:0,y:0};
function battle() {
  const game = createGame(Math.random,false,"staff");
  game.nextSpawn = Infinity;
  return game;
}
function enemy(g,x,y=0,hp=500) {
  const target = {x:g.player.x+x,y:g.player.y+y,kind:0,hp,maxHp:hp,flash:0};
  g.enemies.push(target);
  return target;
}

test("left rack pauses camp, equips once per approach and persists across runs", () => {
  const c = createCampaign();
  selectWeapon(c,"staff");
  assert.equal(c.game.weapon,"sword");
  const walk = (x,steps) => {
    for (let i=0;i<steps;i++) advanceCampaign(c,{x,y:0},1/60);
  };
  walk(-1,80);
  assert(c.armory);
  const paused = c.game.time;
  walk(1,60);
  assert.equal(c.game.time,paused);
  selectWeapon(c,"invalid");
  assert(c.armory);
  selectWeapon(c,"staff");
  walk(-1,10);
  assert(!c.armory);
  assert.equal(createCampaign(saveCampaign(c)).game.weapon,"staff");
  walk(1,180);
  assert(!c.game.inRoom);
  selectWeapon(c,"sword");
  assert.equal(c.game.weapon,"staff");
  returnToRoom(c);
  assert.equal(c.game.weapon,"staff");
  walk(-1,80);
  selectWeapon(c,"sword");
  assert.equal(c.game.weapon,"sword");
});

function releases(g, frames) {
  const shots = new Map();
  for (let f=1;f<=frames;f++) {
    update(g,idle,1/60);
    for (const ball of g.fireballs) if (!shots.has(ball)) shots.set(ball,f);
  }
  return shots;
}

test("only visible enemies can trigger a cast, including after the camera moves", () => {
  const g = battle();
  Object.assign(g.player,{x:-1043.2,y:-640.3});
  for (const [x,y] of [[-340,0],[340,0],[0,-200],[0,200]]) enemy(g,x,y);
  update(g,idle,1/60);
  assert.equal(g.attack,null);
  // A closer enemy just above the frame must not steal the cast.
  const visible = enemy(g,300);
  const [ball] = releases(g,17).keys();
  assert.equal(ball.target,visible);
});

test("staff fires once per second while its target is on screen", () => {
  const g = battle();
  const near = enemy(g,300);
  const far = enemy(g,-310);
  const shots = releases(g,180);
  assert.deepEqual([...shots.values()],[17,77,137]);
  assert([...shots.keys()].every(ball => ball.target === near));
  assert.equal(near.hp,500-3*CAST.damage);
  assert.equal(far.hp,500);
});

test("losing sight during windup cancels the release", () => {
  const g = battle();
  const target = enemy(g,300);
  update(g,idle,1/60);
  assert(g.attack);
  g.player.x -= 90;
  assert.equal(releases(g,30).size,0);
  assert.equal(target.hp,500);
});

test("a flying fireball redirects within the view or vanishes before offscreen damage", () => {
  const g = battle();
  const first = enemy(g,290);
  const [ball] = releases(g,17).keys();
  const other = enemy(g,-200);
  g.player.x -= 100;
  Object.assign(ball,{x:first.x,y:first.y-18});
  update(g,idle,1/60);
  assert.equal(first.hp,500);
  assert.equal(ball.target,other);
  g.player.y += 250;
  update(g,idle,1/60);
  assert.equal(g.fireballs.length,0);
  assert.equal(other.hp,500);
});

test("nearest is rechecked at release, hits grant one kill and nearby gems grant XP", () => {
  const g = battle();
  const first = enemy(g,135);
  update(g,idle,1/60);
  enemy(g,-80,0,20);
  for (let i=0;i<16;i++) update(g,idle,1/60);
  assert.equal(g.attack.direction,2);
  assert.equal(g.kills,0);
  for (let i=0;i<22;i++) update(g,idle,1/60);
  assert.equal(first.hp,500);
  assert.equal(g.kills,1);
  assert.equal(g.gems.length,1);
  g.player.x = g.gems[0].x;
  update(g,idle,1/60);
  assert.equal(g.xp,1);
});

test("staff uses three unique upgrade icons with additive bonuses and faster casting", () => {
  const g = battle();
  const cards = upgradeCards("staff");
  const icons = [...upgradeCards("sword"),...cards].map(c=>c.icon);
  assert.equal(new Set(icons).size,6);
  g.pendingUpgrades = 4;
  for (const id of ["sharp","sharp","dance","dance"]) assert(chooseUpgrade(g,id));
  assert.equal(attackPower(g),CAST.damage*2);
  assert.equal(attackSpeed(g),1.6);
  enemy(g,300,0,2000);
  const shots = releases(g,180);
  assert.equal(shots.size,5);
  assert([...shots.keys()].every(b=>b.damage===CAST.damage*2));
  assert.equal(attackPower(createGame()),SLASH.damage);
});

for (const id of Object.keys(HEROES)) {
  test(id + " · staff grips and fireball origins match in all four directions", async () => {
    const key = id+"-staff";
    const path = "public/sprites/"+key;
    const m = JSON.parse(await readFile(path+".json","utf8"));
    const body = await loadImage(path+".webp");
    const staff = await loadImage("public/sprites/staff.webp");
    const ctx = createCanvas(640,344).getContext("2d");
    assert.equal(m.directions.length,4);
    for (let d=0;d<4;d++) {
      const g = battle();
      const a = d*Math.PI/2;
      enemy(g,200*Math.cos(a),200*Math.sin(a));
      for (const action of ["idle","walk","attack"]) {
        const track = m.directions[d][action];
        assert.equal(track.length,12);
        for (const pose of track) {
          assert(pose.grip.every(v=>v>0&&v<m.size));
          assert((pose.row+1)*m.cell<=body.height);
        }
      }
      for (let i=0;i<17;i++) update(g,idle,1/60,m);
      const pose = playerPose(g,m);
      assert.equal(pose.column,m.impactFrame);
      const [x,y] = weaponPoint(pose,STAFF.tip);
      assert.equal(g.fireballs[0].x,g.player.x+x-m.anchor[0]);
      assert.equal(g.fireballs[0].y,g.player.y+y-m.anchor[1]);
      drawPlayer(ctx,g,{heroes:{[key]:{body,metadata:m}}, staff},id);
    }
  });
}
