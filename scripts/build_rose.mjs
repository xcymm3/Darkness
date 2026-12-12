import { createCanvas, loadImage, Path2D } from "@napi-rs/canvas";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { bake, layer, path } from "./hd_rig.mjs";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const folder = "art/rose-motion";
const turn = await loadImage(folder + "/views.png");
const front = await loadImage("art/rose-chibi-hd/sprite/master_rgba.png");
// Local pivots, hemline occlusion masks, shoe crops (ankle, bounding box,
// rotation), sleeve backfills and eye curves for each of the five drawings.
const rigs = {
  0: { slot: 1, root: [299, 580], shoulder: [307, 273], rest: [328, 368], carry: 34,
    hem: "M0 0H627V460H326L291 457L267 454L244 446L222 446H0Z",
    shoes: [[288, 537, 264, 529, 90, 53], [288, 537, 264, 529, 90, 53]],
    hips: [-12, 10], stance: [-17, 18],
    fill: [
      ["M282 261Q308 244 325 278L340 320L295 360L268 353Z", "#f8dfd3"],
      ["M292 318L345 320L350 413L274 420Z", "#43354c", 3],
      ["M305 321L314 322L312 415L293 424Z", "#32283d"],
      ["M269 255L282 260Q298 313 274 365L252 372Z", "#9d4e5c"],
    ],
    eyes: [[350, 174, 23, 23]] },
  1: { slot: 0, root: [355, 583], shoulder: [331, 272], rest: [325, 375], carry: 27,
    hem: "M0 0H627V446L438 443L414 454L372 460L328 458L302 453L281 445H0Z",
    shoes: [[325, 536, 301, 530, 62, 54], [380, 525, 363, 518, 73, 56]],
    hips: [-18, 21], stance: [-30, 27],
    fill: [
      ["M312 262Q326 248 344 277L345 333L296 378L293 333Z", "#ae5962"],
      ["M326 275L344 276L351 321L322 327Z", "#f9dfd2"],
      ["M328 317L348 319L347 407L297 416Z", "#45354b", 3],
      ["M337 324L347 323L320 412L305 419Z", "#31273b"],
    ],
    eyes: [[371, 176, 29, 22], [427, 169, 14, 21]] },
  2: { root: [318, 583], shoulder: [368, 284], rest: [393, 395], carry: 42,
    hem: "M0 0H627V464H400L367 478L322 481L278 478L238 465H0Z",
    shoes: [[284, 539, 259, 531, 49, 53], [348, 539, 325, 531, 49, 53]],
    hips: [-25, 24], stance: [-34, 31],
    fill: [
      ["M367 276L385 310L405 348L395 390L365 362Z", "#ac505e"],
      ["M360 289L372 290L380 342L363 341Z", "#fce5d8"],
      ["M359 338L368 335L398 416L382 426Z", "#433449", 3],
    ],
    eyes: [[276, 190, 31, 23], [360, 182, 30, 24]] },
  7: { slot: 2, root: [351, 585], shoulder: [403, 271], rest: [429, 371], carry: -32,
    hem: "M0 0H627V444H437L409 455L363 461L321 458L277 451H0Z",
    shoes: [[325, 539, 295, 531, 55, 45], [372, 546, 349, 536, 79, 51]],
    hips: [-20, 19], stance: [-27, 22],
    fill: [
      ["M390 256L412 257L434 345L426 373L397 367L384 314Z", "#a45962"],
      ["M387 340L411 333L434 406L415 416Z", "#37283e", 3],
      ["M388 289Q409 333 377 363L363 369Z", "#d87780"],
    ] },
  6: { slot: 3, root: [279, 585], shoulder: [341, 270], rest: [389, 390], carry: -46,
    hem: "M0 0H627V446H366L327 455L276 460L230 456L191 445H0Z",
    shoes: [[244, 542, 217, 535, 53, 52], [315, 542, 289, 535, 52, 52]],
    hips: [-25, 26], stance: [-35, 36],
    fill: [["M341 377L361 373L378 426L351 422Z", "#3c2e42"]] },
};

function layers(rig) {
  const ref = layer(), c = ref.getContext("2d");
  if (rig.slot == null) c.drawImage(front, -54, -81, 735, 735);
  else c.drawImage(turn, rig.slot % 2 * 627, Math.floor(rig.slot / 2) * 627, 627, 627, 0, 0, 627, 627);
  const body = layer(), b = body.getContext("2d");
  b.clip(new Path2D(rig.hem));
  b.drawImage(ref, 0, 0);
  b.globalCompositeOperation = "source-atop";
  for (const patch of rig.fill) path(b, ...patch);
  // Back-facing hands are hidden by the hair, so trim only the exposed fingers.
  if (rig.slot === 3 || rig.slot === 2) {
    b.globalCompositeOperation = "destination-out";
    path(b, rig.slot === 3 ? "M351 374L389 362V410L362 409Z" : "M411 330L452 318V412H427Z", "#000");
  }
  return { ...rig, ref, body };
}

// The puffy sleeve follows two quadratic curves through the elbow, with a
// separate striped cuff and closed hand. The handle pivots at the knuckles.
function arm(c, [sx, sy], [x, y], bend) {
  const length = Math.hypot(x-sx, y-sy);
  c.save();
  c.translate(sx,sy);
  c.rotate(Math.atan2(y-sy,x-sx) - Math.PI / 2);
  c.lineJoin = "round";
  const m = length * .5, end = length - 24;
  path(c, `M-16 -2 Q-2 -24 16 -3 Q${bend+17} ${m} 23 ${end-19} Q28 ${end-6} 14 ${end} L-15 ${end} Q-29 ${end-9} -22 ${end-21} Q${bend-18} ${m} -16 -2Z`, "#ffeade", 3.5);
  path(c, `M12 -3 Q${bend+13} ${m} 21 ${end-17} Q25 ${end-6} 11 ${end} L-13 ${end} Q-23 ${end-6} -20 ${end-13} Q-10 ${end+1} -4 ${end-15} Q4 ${end-28} 10 ${end-10} Q17 ${end-19} 11 ${end-26}Z`, "#e7b9b0");
  c.translate(0, length);
  path(c, "M-11 -12L-14 1Q-14 12 -2 14L8 13Q18 10 14 -3L9 -13Z", "#ffdbc8", 3.5);
  path(c, "M-10 3Q-4 -3 6 1M-4 7L6 6", null, 2, "#b67569");
  path(c, "M-17 -30L17 -30L16 -10L-16 -10Z", "#40344a", 3.5);
  path(c, "M-15 -25H15M-15 -17H15", null, 3, "#ffeada");
  c.restore();
}

// Key poses: ready, overhead anticipation, contact, follow-through, recovery.
// Angles are absolute screen-space angles; frame 5 is the damage key.
const strikes = {
  0: [[408, 193,-76], [454,267,0], [362,384,72]],
  1: [[233, 211,-98], [422,343,45], [318,394,118]],
  2: [[490, 261,-18], [373,402,90], [246,336,168]],
  7: [[346, 190,-141], [493,197,-45], [515,315,14]],
  6: [[430, 341,-12], [386,175,-90], [227,233,-166]],
};

await bake({ id: "rose", folder, rigs, layers, arm, strikes, height: 566 });
const hood = await loadImage("public/sprites/body.png");
for (const [id, photo, x, y, size] of [
  ["rose", front, 315, 127, 403], ["hood", hood, 28, 186, 32],
]) {
  const icon = createCanvas(96, 96), brush = icon.getContext("2d");
  brush.imageSmoothingEnabled = id === "rose";
  brush.drawImage(photo, x, y, size, size, 0, 0, 96, 96);
  await writeFile("public/sprites/" + id + "-portrait.png", icon.toBuffer("image/png"));
}
