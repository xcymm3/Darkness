// Rig the user's Cartethyia design in the same HD canvas as Rose.
import { createCanvas, loadImage, Path2D } from "@napi-rs/canvas";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { bake, layer, path } from "./hd_rig.mjs";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const folder = "art/cartethyia";
const front = await loadImage(folder + "/front.png");
const turn = await loadImage(folder + "/views.png");
const navy = "#282248", gold = "#edc075", white = "#f5eff9";
const edge = "#412330", shade = "#b9b9dd";

// Coordinates in each 627-square drawing. The hem separates the leg chain
// from the coat. Each ribbon has its own hinge and an overlapping top edge.
const rigs = {
  0: {
    slot: 1, root: [329,606], shoulders: [[334,252]],
    armMasks: ["M317 264Q341 274 351 256L349 281L343 342L348 361L344 367Q354 416 328 420Q302 418 312 367L308 350L316 345Z"],
    hips: [-12,11], stance: [-16,15],
    shoes: [[321,544,293,529,84,79],[321,544,293,529,84,79]],
    hem: "M0 0H627V448H402L370 431L355 428L324 433L309 428L303 452L266 449L254 424H0Z",
    ribbons: [[224,403,"M0 396H266L250 491V606H0Z"]],
    fill: [
      ["M300 262H360V428H300Z",navy],
      ["M304 270H337L312 394L301 408Z",white],
      ["M304 402L360 394V427H304Z","#243986"],
      ["M305 397Q344 392 353 397",null,3,gold],
    ],
    eyes: [[372,160,19,17]],
  },
  2: {
    root: [315,615], shoulders: [[261,283],[369,283]],
    armMasks: [
      "M259 286L277 282L280 312L266 351L244 380L252 394L242 396L231 431Q220 449 209 429L211 406L224 391L219 374L228 374L248 320Z",
      "M352 281L374 286L382 320L402 373L411 374L408 392L421 407Q424 443 405 437L386 395L380 394L388 379L363 348L353 314Z",
    ],
    hips: [-29,28], stance: [-39,40],
    shoes: [[275,563,251,545,49,73],[355,563,332,545,49,73]],
    hem: "M0 0H627V442H415L382 477L365 462L345 460L316 476L288 457L269 455L268 463L251 478L214 464L208 441H0Z",
    ribbons: [[185,411,"M0 404H205L213 469L232 516V610H0Z"],
      [440,411,"M426 405H600V600H390L406 501L432 449Z"]],
    fill: [
      ["M200 281H430V451H200Z",navy],
      ["M252 278H378L396 338L425 422L377 366L351 307H282L249 375L205 430Z",shade],
      ["M199 384L262 290L250 337L205 437ZM378 301L426 392V435L399 359Z",white],
    ],
    eyes: [[277,182,25,18],[354,180,25,18]],
  },
  6: {
    slot: 3, root: [306,603],
    hips: [-29,29], stance: [-41,42],
    shoes: [[266,543,240,525,54,80],[350,543,324,525,52,80]],
    hem: "M0 0H627V412H421L402 441L370 432L368 426L343 429L310 448L281 431L253 424L250 438L207 427L195 407H0Z",
    ribbons: [[176,393,"M0 390H210L203 443L221 602H0Z"],
      [435,396,"M420 389H570V604H393L409 465Z"]],
  },
};

function stocking(ctx, seg, far, hx, hy, kx, ky, ax, ay) {
  seg(hx,hy,kx,ky,45,edge);
  seg(hx,hy,kx,ky,39,far ? "#db9e89" : "#ffe1cb");
  seg(kx,ky+3,ax,ay,42,edge);
  seg(kx,ky+3,ax,ay,36,far ? "#272039" : "#403660");
  ctx.save();
  ctx.translate(kx,ky);
  ctx.rotate(Math.atan2(ky-ay,kx-ax)+Math.PI/2);
  path(ctx,"M-19 -8Q0 -6 0 4Q7 -7 19 -9L18 -5L4 3L0 13L-5 3L-18 -4Z",gold,1);
  ctx.restore();
}

function layers(rig) {
  const ref = layer(), c = ref.getContext("2d");
  if (rig.slot == null) c.drawImage(front,107,1,413,625);
  else c.drawImage(turn,rig.slot%2*627,Math.floor(rig.slot/2)*627,627,627,0,0,627,627);

  const body = layer(), b = body.getContext("2d");
  b.clip(new Path2D(rig.hem));
  b.drawImage(ref,0,0);
  b.globalCompositeOperation = "destination-out";
  const tails = rig.ribbons.map(([x,y,mask])=>{
    const strip = layer(), s = strip.getContext("2d");
    s.clip(new Path2D(mask));
    s.drawImage(ref,0,0);
    b.save();
    b.beginPath();
    b.rect(0,y+4,627,627);
    b.clip();
    path(b,mask,"black");
    b.restore();
    return { x, y, strip };
  });
  return { ...rig, body, ref, tails, stocking, hipHeight: 206 };
}

function drawExtras(c, rig, type, n) {
  for (const [i,{x,y,strip}] of rig.tails.entries()) {
    const phase = n * Math.PI/6 + i*.7;
    const wind = type === "walk" ? 6*Math.sin(phase-.9)+4*Math.cos(2*phase)
      : 3.5*Math.sin(phase);
    c.save();
    c.translate(x,y);
    c.rotate(wind * Math.PI/180);
    c.drawImage(strip,-x,-y);
    c.restore();
  }
}

await bake({ id:"cartethyia", rigs, layers, height:600, drawExtras });
const icon = createCanvas(96,96);
const brush = icon.getContext("2d");
brush.imageSmoothingQuality = "high";
brush.drawImage(front,122,4,785,785,0,0,96,96);
await writeFile("public/sprites/cartethyia-portrait.png",icon.toBuffer("image/png"));
