// Rig the user's Cartethyia design in the same HD canvas as Rose.
import { createCanvas, loadImage, Path2D } from "@napi-rs/canvas";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { bake, layer, path } from "./hd_rig.mjs";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const folder = "art/cartethyia";
const front = await loadImage(folder + "/front.png");
const turn = await loadImage(folder + "/views.png");
const navy = "#282248", blue = "#294ebc", gold = "#edc075", white = "#f5eff9";
const edge = "#412330", shade = "#b9b9dd";

// Coordinates in each 627-square drawing. The hem separates the leg chain
// from the coat. Each ribbon has its own hinge and an overlapping top edge.
const rigs = {
  0: {
    slot: 1, root: [329,606], shoulder: [334,252],
    hips: [-12,11], stance: [-16,15],
    shoes: [[321,544,293,529,84,79],[321,544,293,529,84,79]],
    hem: "M0 0H627V448H402L370 431L355 428L324 433L309 428L303 452L266 449L254 424H0Z",
    ribbons: [[224,403,"M0 396H266L250 491V606H0Z"]],
    fill: [
      ["M317 282L345 259L361 325L347 403L309 414L302 354Z", navy],
      ["M322 280L315 333L307 398L267 410L312 318Z", white,2],
      ["M306 392Q323 357 319 314L324 324Q322 363 306 392",gold],
      ["M304 399Q322 392 348 399L340 420L307 424Z","#243986",2],
    ],
    eyes: [[372,160,19,17]],
  },
  1: {
    slot: 0, root: [358,606], shoulder: [331,253],
    hips: [-19,24], stance: [-42,25],
    shoes: [[315,540,291,526,68,83],[385,542,360,526,67,78]],
    hem: "M0 0H627V425H463L450 450L411 449L411 438L399 446L370 431L368 418L349 417L347 433L316 426L314 452L272 450L247 428H0Z",
    ribbons: [[230,405,"M0 396H250L258 456L275 604H0Z"],
      [460,421,"M460 410L438 455L411 501L411 573H560V410Z"]],
    fill: [
      ["M313 269L339 257L341 302L282 384L266 383L306 309Z","#c29264"],
      ["M333 273L346 279L308 396L282 424L258 414L299 360Z",white,2],
      ["M273 414L304 369L284 418Z",shade],
      ["M307 399L346 305Q326 358 322 389Z",navy,1],
    ],
    eyes: [[358,163,26,17],[418,163,15,16]],
  },
  2: {
    root: [315,615], shoulder: [361,275],
    hips: [-29,28], stance: [-39,40],
    shoes: [[275,563,251,545,49,73],[355,563,332,545,49,73]],
    hem: "M0 0H627V442H415L382 477L365 462L345 460L316 476L288 457L269 455L268 463L251 478L214 464L208 441H0Z",
    ribbons: [[185,411,"M0 404H205L213 469L232 516V610H0Z"],
      [440,411,"M426 405H600V600H390L406 501L432 449Z"]],
    fill: [
      ["M351 290L377 282L388 337L425 417L403 442L374 409L351 341Z",white,2],
      ["M379 324L389 372L422 425L406 441Z",shade],
      ["M355 323L376 401L388 427L370 419Z",navy,2],
      ["M360 372L378 408L369 401Z",gold],
    ],
    eyes: [[277,182,25,18],[354,180,25,18]],
  },
  7: {
    slot: 2, root: [349,604], shoulder: [390,233],
    hips: [-18,24], stance: [-43,22],
    shoes: [[302,543,283,530,60,76],[374,542,346,526,80,80]],
    hem: "M0 0H627V409H437L405 429L404 419L379 425L355 433L342 440L337 432L286 456L252 441L222 412H0Z",
    ribbons: [[210,402,"M81 400L233 400L240 457L214 535L217 601H112Z"],
      [310,412,"M286 394L333 405L323 435L278 502L282 609H215L218 509Z"]],
    cut: "M403 271L458 285L470 402H431L422 370L408 333Z",
    fill: [
      ["M375 235L402 245L410 290L432 397L395 371L376 296Z",navy,2],
      ["M380 254L423 391L391 384L374 306Z",white],
      ["M392 344L417 388L410 382Z",gold],
    ],
  },
  6: {
    slot: 3, root: [306,603], shoulder: [379,257],
    hips: [-29,29], stance: [-41,42],
    shoes: [[266,543,240,525,54,80],[350,543,324,525,52,80]],
    hem: "M0 0H627V412H421L402 441L370 432L368 426L343 429L310 448L281 431L253 424L250 438L207 427L195 407H0Z",
    ribbons: [[176,393,"M0 390H210L203 443L221 602H0Z"],
      [435,396,"M420 389H570V604H393L409 465Z"]],
    fill: [
      ["M383 365Q382 374 377 387L401 409L416 397L403 369Z",white,2],
      ["M397 370L411 389L413 403L405 396Z", shade],
    ],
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
  b.globalCompositeOperation = "source-atop";
  for (const patch of rig.fill) path(b, ...patch);
  b.globalCompositeOperation = "destination-out";
  if (rig.cut) path(b,rig.cut,"black");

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

function drawExtras(c, rig, type, n, lean, lunge) {
  for (const [i,{x,y,strip}] of rig.tails.entries()) {
    const phase = n * Math.PI/6 + i*.7;
    const wind = type === "walk" ? 6*Math.sin(phase-.9)+4*Math.cos(2*phase)
      : type === "idle" ? 3.5*Math.sin(phase) : -lean*.35 + lunge*8;
    c.save();
    c.translate(x,y);
    c.rotate(wind * Math.PI/180);
    c.drawImage(strip,-x,-y);
    c.restore();
  }
}

const armStyle = {
  width: 29, line: edge, cloth: "#ffe6d4", shadow: "#edb39b",
  decorate(c,upper,len) {
    if (upper) {
      path(c,"M-17 0Q0 12 17 0L18 6Q0 20 -17 6Z",blue,2,navy);
      c.translate(0,len*.48);
      path(c,"M-16 -4Q0 0 16 -4V3Q0 8 -16 3Z",gold,2,edge);
      path(c,"M-6 0L0 -8L6 0L0 8Z",blue,2,gold);
    } else {
      c.translate(0,len-23);
      path(c,"M-19 -5L-8 -2L-4 -9L4 -3L19 -7L13 0L15 6L2 3L-12 7L-10 1Z",white,2,navy);
    }
  },
};

// Shoulder-relative hand and world blade angle: guard, wind-up, contact, follow-through.
const strikes = {
  0: [[78,125,-34],[132,-43,-83],[150,61,0],[98,122,32]],
  1: [[66,129,-16],[119,40,-49],[142,63,45],[85,120,76]],
  2: [[61,135,14],[125,91,-15],[-43,132,90],[-114,85,156]],
  7: [[101,111,-40],[148,40,7],[142,-62,-45],[100,-115,-86]],
  6: [[124,86,-47],[150,34,-19],[103,-117,-90],[12,-137,-148]],
};
await bake({ id:"cartethyia", folder, rigs, layers, armStyle, span: 163, strikes, height:600, drawExtras });
const icon = createCanvas(96,96);
const brush = icon.getContext("2d");
brush.imageSmoothingQuality = "high";
brush.drawImage(front,122,4,785,785,0,0,96,96);
await writeFile("public/sprites/cartethyia-portrait.png",icon.toBuffer("image/png"));
