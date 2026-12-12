import { EQUIPMENT, weaponPoint } from "./equipment.js";
import { HEIGHT, WEAPONS, WIDTH } from "./combat.js";
import { HEROES, STATIONS } from "./campaign.js";

const BASE_URL = import.meta.env?.BASE_URL ?? "./";

function texture(name, format = "png") {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`无法载入 ${name}`));
    image.src = `${BASE_URL}sprites/${name}.${format}`;
  });
}

async function loadHero([id, { atlas, format }]) {
  const [response, body] = await Promise.all([
    fetch(`${BASE_URL}sprites/${atlas}.json`), texture(atlas, format),
  ]);
  if (!response.ok) throw new Error("无法载入角色动作");
  return [id, { metadata: await response.json(), body }];
}

export async function loadAssets() {
  const [heroes, weapons] = await Promise.all([
    Promise.all(Object.entries(HEROES).map(loadHero)),
    Promise.all(Object.keys(WEAPONS).map(async (id) => [id, await texture(id)])),
  ]);
  const room = makeRoom();
  const camp = document.createElement("canvas");
  camp.width = WIDTH;
  camp.height = HEIGHT;
  const campContext = camp.getContext("2d");
  campContext.drawImage(room, 0, 0);
  drawStations(campContext);
  return { heroes: Object.fromEntries(heroes), weapons: Object.fromEntries(weapons), room, camp };
}

function block(ctx, color, x, y, width, height) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), width, height);
}

function polygon(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fill();
}

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const columns = [77, 181, 459, 563];
const fires = [[94, 100], [546, 100], [59, 261], [581, 261]];

function makeRoom() {
  const room = document.createElement("canvas");
  room.width = WIDTH;
  room.height = HEIGHT;
  const ctx = room.getContext("2d");
  const random = seeded(1908);
  block(ctx, "#151816", 0, 0, WIDTH, HEIGHT);

  const stone = ["#30342d", "#32362e", "#30362e", "#34382f", "#35392f", "#33352e", "#2d332c", "#2f342d"];
  for (let y = 66; y < 332; y += 18) {
    for (let x = 30 + (y % 4) * 7; x < 612; x += 34) {
      block(ctx, stone[Math.floor(random() * stone.length)], x, y, 33, 17);
      block(ctx, "#414338", x + 2, y + 1, 20 + Math.floor(random() * 8), 1);
      block(ctx, "#262921", x + 1, y + 15, 31, 2);
      if (random() < .35) {
        const dx = x + Math.floor(random() * 21);
        block(ctx, "#252823", dx, y + 5, 1, 5);
        block(ctx, "#252823", dx + 1, y + 9, 8, 1);
        block(ctx, "#3e4334", dx + 7, y + 11, 3, 1);
      }
    }
  }
  for (let y = 8; y < 75; y += 13) {
    for (let x = -14 + (y % 2) * 20; x < WIDTH; x += 39) {
      block(ctx, y < 35 ? "#20251e" : "#2b3028", x, y, 38, 12);
      block(ctx, "#393c31", x + 1, y + 1, 35, 1);
      block(ctx, "#171c17", x + 1, y + 10, 37, 2);
    }
  }
  for (const x of [23, 596]) {
    block(ctx, "#1b211b", x, 64, 21, 257);
    for (let y = 68; y < 321; y += 16) {
      block(ctx, "#373b30", x + 1, y, 18, 12);
      block(ctx, "#484638", x + 1, y, 18, 2);
    }
  }
  for (const x of columns) {
    block(ctx, "#191e17", x - 20, 77, 43, 10);
    block(ctx, "#4a4839", x - 18, 73, 37, 7);
    block(ctx, "#30352c", x - 12, 15, 24, 58);
    block(ctx, "#4c4d3b", x - 11, 17, 5, 55);
    block(ctx, "#282b23", x + 8, 16, 4, 56);
    block(ctx, "#575344", x - 16, 12, 32, 5);
    block(ctx, "#48473a", x - 16, 68, 32, 5);
  }
  for (const x of [211, 405]) {
    polygon(ctx, "#352423", [[x, 12], [x + 24, 12], [x + 24, 52], [x + 12, 65], [x, 52]]);
    polygon(ctx, "#603731", [[x + 2, 14], [x + 22, 14], [x + 22, 49], [x + 12, 60], [x + 2, 49]]);
    block(ctx, "#956747", x + 10, 24, 4, 19);
    block(ctx, "#956747", x + 6, 30, 12, 3);
  }
  polygon(ctx, "#1a1d19", [[283, 69], [283, 33], [292, 16], [310, 7], [333, 7], [351, 18], [360, 34], [360, 69]]);
  polygon(ctx, "#4b4a3c", [[276, 69], [276, 31], [286, 12], [307, 1], [335, 1], [356, 13], [367, 32], [367, 69],
    [359, 69], [359, 34], [350, 19], [333, 10], [310, 10], [293, 20], [284, 34], [284, 69]]);
  for (let i = 0; i < 5; i++) {
    block(ctx, "#393b30", 288 - 3 * i, 56 + i * 6, 66 + 6 * i, 5);
    block(ctx, "#585445", 288 - 3 * i, 56 + i * 6, 66 + 6 * i, 1);
  }
  for (const [x, y] of [[80, 119], [572, 133], [84, 272], [542, 299], [114, 222], [482, 119], [213, 305], [435, 297]]) {
    for (let i = 0; i < 44; i++) {
      const xx = x + Math.floor(random() * 40) - 20;
      const yy = y + Math.floor(random() * 24) - 12;
      block(ctx, i % 3 ? "#3b432d" : "#4b5033", xx, yy, 2 + Math.floor(random() * 5), 1 + (i % 2));
    }
  }
  ctx.strokeStyle = "#555443";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(320, 206, 73, 37, 0, 0, Math.PI * 2);
  ctx.ellipse(320, 206, 66, 32, 0, 0, Math.PI * 2);
  ctx.stroke();
  polygon(ctx, "#555443", [[319, 170], [321, 170], [328, 199], [366, 206], [327, 213],
    [321, 241], [319, 241], [313, 213], [274, 206], [313, 199]]);
  polygon(ctx, "#383b30", [[320, 178], [326, 202], [350, 206], [325, 211], [320, 232], [315, 211], [291, 206], [315, 201]]);
  for (const [x, y] of fires) {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 76);
    glow.addColorStop(0, "#b9763549");
    glow.addColorStop(1, "#b9763500");
    ctx.fillStyle = glow;
    ctx.fillRect(x - 76, y - 76, 152, 152);
    block(ctx, "#20201a", x - 8, y + 6, 16, 3);
    polygon(ctx, "#524036", [[x - 8, y], [x + 8, y], [x + 4, y + 6], [x - 4, y + 6]]);
    block(ctx, "#92613d", x - 8, y, 16, 2);
  }
  const edge = ctx.createRadialGradient(320, 188, 95, 320, 184, 360);
  edge.addColorStop(0, "#11130f00");
  edge.addColorStop(1, "#0c100ddc");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  return room;
}

function shadow(ctx, x, y, size) {
  ctx.fillStyle = "#0b0d0ab8";
  ctx.beginPath();
  ctx.ellipse(x, y, size, 4, 0, 0, 2 * Math.PI);
  ctx.fill();
}

function drawStations(ctx) {
  const { x: ax, y: ay } = STATIONS.armory;
  const { x: px, y: py } = STATIONS.portal;
  for (const { x, y } of Object.values(STATIONS)) {
    const halo = ctx.createRadialGradient(x, y - 8, 4, x, y - 8, 56);
    halo.addColorStop(0, x === ax ? "#b8845266" : "#657d986e");
    halo.addColorStop(1, "#20201c00");
    ctx.fillStyle = halo;
    ctx.fillRect(x - 57, y - 65, 114, 115);
    ctx.strokeStyle = "#b6a571";
    ctx.beginPath();
    ctx.ellipse(x, y, 36, 16, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  block(ctx, "#433229", ax - 17, ay + 1, 34, 6);
  block(ctx, "#927451", ax - 17, ay, 34, 2);
  block(ctx, "#986c47", ax - 2, ay - 59, 4, 61);
  block(ctx, "#73492f", ax - 18, ay - 44, 36, 5);
  polygon(ctx, "#b3aaa0", [[ax - 15, ay - 42], [ax - 5, ay - 47], [ax + 5, ay - 47], [ax + 15, ay - 42],
    [ax + 11, ay - 31], [ax + 8, ay - 20], [ax - 8, ay - 20], [ax - 11, ay - 31]]);
  polygon(ctx, "#676e69", [[ax - 12, ay - 38], [ax - 6, ay - 41], [ax + 7, ay - 43], [ax + 12, ay - 38],
    [ax + 7, ay - 22], [ax - 7, ay - 22]]);
  block(ctx, "#c9bc98", ax - 5, ay - 39, 3, 13);
  polygon(ctx, "#837e78", [[px - 24, py], [px - 24, py - 44], [px - 15, py - 59], [px, py - 65],
    [px + 15, py - 59], [px + 24, py - 44], [px + 24, py]]);
  polygon(ctx, "#252b42", [[px - 17, py], [px - 17, py - 41], [px - 10, py - 53], [px, py - 58],
    [px + 10, py - 53], [px + 17, py - 41], [px + 17, py]]);
  polygon(ctx, "#687eac", [[px, py - 53], [px + 11, py - 34], [px + 3, py - 16], [px + 10, py - 4],
    [px - 10, py - 8], [px - 5, py - 23], [px - 13, py - 37]]);
  block(ctx, "#b4bad0", px - 4, py - 39, 2, 15);
  block(ctx, "#ad9d7c", px - 26, py, 52, 4);
}

function drawEnemy(ctx, enemy, time) {
  const x = Math.round(enemy.x);
  const y = Math.round(enemy.y);
  const bob = Math.round(Math.sin(time * 9 + enemy.phase));
  const yy = y + bob;
  shadow(ctx, x, y, 13);
  polygon(ctx, "#151a14", [[x - 5, yy - 27], [x + 5, yy - 27], [x + 10, yy - 20], [x + 12, yy - 5],
    [x + 7, yy + 1], [x - 7, yy + 1], [x - 12, yy - 5], [x - 10, yy - 20]]);
  polygon(ctx, enemy.flash ? "#a89e6b" : "#526146", [[x - 5, yy - 25], [x + 5, yy - 25], [x + 9, yy - 18],
    [x + 7, yy - 11], [x + 10, yy - 5], [x + 4, yy - 2], [x - 5, yy - 4], [x - 10, yy - 7], [x - 7, yy - 14], [x - 9, yy - 18]]);
  block(ctx, "#738265", x - 4, yy - 23, 7, 3);
  block(ctx, "#242d23", x - 6, yy - 18, 12, 5);
  block(ctx, "#e0c871", x - 5, yy - 17, 2, 2);
  block(ctx, "#e0c871", x + 3, yy - 17, 2, 2);
  block(ctx, "#282b22", x - 12, yy - 34, 24, 3);
  block(ctx, "#a65c48", x - 11, yy - 33, Math.floor(22 * enemy.hp / enemy.maxHp), 1);
}

export function playerPose(game, metadata) {
  const p = game.player;
  const attack = game.attack;
  const action = attack ? "attack" : p.moving ? "walk" : "idle";
  const direction = attack?.direction ?? p.facing;
  const track = metadata.directions[direction][action];
  if (!attack) {
    const fps = metadata.fps[action];
    return track[Math.floor((p.moving ? p.walk : game.time) * fps) % track.length];
  }
  const { duration, impact } = WEAPONS[attack.weapon];
  const progress = attack.elapsed / duration;
  // Both weapons share one track. Centre the contact frame on their own damage time.
  const contact = (metadata.impactFrame + .5) / track.length;
  const phase = progress < impact ? progress * contact / impact
    : contact + (progress - impact) * (1 - contact) / (1 - impact);
  return track[Math.min(track.length - 1, Math.floor(phase * track.length))];
}

// Sweep a tapered band from earlier tip positions to the current tip.
// Interpolating both grip and angle keeps the trail on the moving blade.
function drawTrail(ctx, track, frame, id) {
  if (frame < 4 || frame > 8) return;
  const length = EQUIPMENT[id].tip;
  const start = Math.max(3, frame-2);
  const points = [];
  for (let k=start;k<frame;k++) {
    const a = track[k], b = track[k+1];
    for (let j=0;j<6;j++) {
      const t = j/6;
      points.push({
        grip: a.grip.map((v,i)=>v+(b.grip[i]-v)*t),
        angle: a.angle + (b.angle-a.angle)*t,
      });
    }
  }
  points.push(track[frame]);
  ctx.save();
  const strength = [0.42,.92,.85,.55,.16][frame-4];
  for (const [width,alpha,color] of [[.58,.3,WEAPONS[id].color],[.1,.86,"#fff5ca"]]) {
    ctx.globalAlpha = strength*alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const pose of points) ctx.lineTo(...weaponPoint(pose,id));
    for (let i=points.length-1;i>=0;i--) {
      ctx.lineTo(...weaponPoint(points[i],id,length*(1-width*i/(points.length-1))));
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawEquipment(ctx, pose, id, image) {
  const { pivot:[x,y], size:[w,h] } = EQUIPMENT[id];
  ctx.save();
  ctx.translate(...pose.grip);
  ctx.rotate(pose.angle * Math.PI/180);
  ctx.drawImage(image,-x,-y,w,h);
  // Fingers wrap over the handle in the same local transform, regardless
  // of the source atlas scale. No second copy of the torso is involved.
  ctx.scale(1, pose.mirror ? -1 : 1);
  ctx.fillStyle = "#ffdfcd";
  ctx.strokeStyle = "#4c2931";
  ctx.lineWidth = .55;
  ctx.beginPath();
  ctx.moveTo(-2.15,-1.2);
  ctx.quadraticCurveTo(-1.95,-2.3,.7,-2.1);
  ctx.lineTo(2.2,-1.25);
  ctx.lineTo(2,1.4);
  ctx.quadraticCurveTo(0,2.8,-2.05,1.45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1.9,-.85);
  ctx.lineTo(.3,.18);
  ctx.lineTo(-.65,-.15);
  ctx.strokeStyle = "#b96e61";
  ctx.lineWidth = .43;
  ctx.stroke();
  ctx.restore();
}

export function drawPlayer(ctx, game, assets, hero) {
  const p = game.player;
  const attack = game.attack;
  const id = attack?.weapon ?? game.equipped;
  const {body, metadata:m} = assets.heroes[hero];
  const {cell, size, anchor, feet} = m;
  const pose = playerPose(game,m);
  const facing = attack?.direction ?? p.facing;
  const clips = m.directions[facing];
  const scale = size/cell;
  shadow(ctx,p.x,p.y,19);
  ctx.save();
  ctx.translate(p.x-anchor[0],p.y-anchor[1]);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (attack) drawTrail(ctx,clips.attack,pose.column,id);
  if (p.hurt > .53 && Math.floor(game.time*24)%2) ctx.globalAlpha = .55;
  if (pose.feet) {
    // The weapon tracks the target while the lower body continues its step.
    const steps = m.directions[p.moveDirection ?? facing].walk;
    const gait = attack && p.moving
      ? steps[Math.floor(p.walk*m.fps.walk)%steps.length] : pose;
    ctx.drawImage(body,...gait.feet,feet.width,feet.height,
      (size-feet.width*scale)/2,size-feet.height*scale,feet.width*scale,feet.height*scale);
  }
  if (pose.behind) drawEquipment(ctx,pose,id,assets.weapons[id]);
  ctx.drawImage(body,pose.column*cell,pose.row*cell,cell,cell,0,0,size,size);
  if (!pose.behind) drawEquipment(ctx,pose,id,assets.weapons[id]);
  ctx.restore();
}

export function render(ctx, game, assets, hero) {
  ctx.setTransform(ctx.canvas.width / WIDTH, 0, 0, ctx.canvas.height / HEIGHT, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(game.dungeon ? assets.room : assets.camp, 0, 0);
  if (game.dungeon?.id !== "catacombs" && game.dungeon) {
    block(ctx, game.dungeon.id === "crypt" ? "#581f2d30" : "#466a8226", 0, 0, WIDTH, HEIGHT);
  }
  for (const [x, y] of fires) {
    const shift = Math.round(Math.sin(game.time * 14 + x) * 2);
    polygon(ctx, "#a34d29", [[x - 6, y], [x - 4, y - 8], [x + shift, y - 15], [x + 4, y - 10], [x + 6, y]]);
    polygon(ctx, "#e4863d", [[x - 4, y], [x - 3, y - 7], [x + shift, y - 12], [x + 3, y - 5], [x + 4, y]]);
    block(ctx, "#f3c76b", x - 1, y - 6, 3, 5);
    const ember = (game.time * 10 + x) % 16;
    block(ctx, "#bb7541", x + Math.sin(ember) * 5, y - 16 - ember, 1, 1);
  }
  for (const item of game.loot) {
    shadow(ctx, item.x, item.y, 6);
    block(ctx, "#987041", item.x - 3, item.y - 4, 6, 4);
    block(ctx, "#e6bf6b", item.x - 2, item.y - 5, 4, 3);
  }
  const actors = [...game.enemies, game.player].sort((one, other) => one.y - other.y);
  for (const actor of actors) {
    if (actor === game.player) drawPlayer(ctx, game, assets, hero);
    else drawEnemy(ctx, actor, game.time);
  }
  ctx.font = "bold 11px monospace";
  ctx.textAlign = "center";
  for (const effect of game.effects) {
    ctx.globalAlpha = Math.min(1, effect.life * 4);
    ctx.fillStyle = "#161811";
    ctx.fillText(effect.value, effect.x + 1, effect.y - 1);
    ctx.fillStyle = "#f6cb86";
    ctx.fillText(effect.value, effect.x, effect.y - 2);
  }
  ctx.globalAlpha = 1;
}
