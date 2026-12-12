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
  0: { slot: 1, root: [299, 580], shoulder: [307, 273],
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
  1: { slot: 0, root: [355, 583], shoulder: [331, 272],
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
  2: { root: [318, 583], shoulder: [368, 284],
    hem: "M0 0H627V464H400L367 478L322 481L278 478L238 465H0Z",
    shoes: [[284, 539, 259, 531, 49, 53], [348, 539, 325, 531, 49, 53]],
    hips: [-25, 24], stance: [-34, 31],
    fill: [
      ["M367 276L385 310L405 348L395 390L365 362Z", "#ac505e"],
      ["M360 289L372 290L380 342L363 341Z", "#fce5d8"],
      ["M359 338L368 335L398 416L382 426Z", "#433449", 3],
    ],
    eyes: [[276, 190, 31, 23], [360, 182, 30, 24]] },
  7: { slot: 2, root: [351, 585], shoulder: [403, 271],
    hem: "M0 0H627V444H437L409 455L363 461L321 458L277 451H0Z",
    shoes: [[325, 539, 295, 531, 55, 45], [372, 546, 349, 536, 79, 51]],
    hips: [-20, 19], stance: [-27, 22],
    fill: [
      ["M390 256L412 257L434 345L426 373L397 367L384 314Z", "#a45962"],
      ["M387 340L411 333L434 406L415 416Z", "#37283e", 3],
      ["M388 289Q409 333 377 363L363 369Z", "#d87780"],
    ] },
  6: { slot: 3, root: [279, 585], shoulder: [341, 270],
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

const armStyle = {
  width: 40, line: "#331829", cloth: "#fff0e5", shadow: "#dfaaa6",
  decorate(c,upper,len) {
    if (upper) return;
    c.translate(0,len-27);
    path(c,"M-19 -22Q-31 -12 -17 1L17 1Q30 -14 18 -23", "#ffe4d5",3);
    path(c,"M-20 -7L20 -7L18 11L-18 11Z", "#40344a", 3);
    path(c,"M-17 -3H17M-16 6H16",null,2.7,"#fff1e1");
  },
};

const strikes = {
  0: [[68,107,-34],[112,-36,-82],[130,51,0],[88,102,32]],
  1: [[55,111,-14],[103,36,-47],[125,54,45],[76,104,75]],
  2: [[54,116,15],[108,78,-13],[-40,110,90],[-98,72,155]],
  7: [[86,97,-38],[126,32,7],[122,-55,-45],[84,-99,-86]],
  6: [[104,76,-47],[130,29,-17],[92,-102,-90],[10,-120,-145]],
};
await bake({ id: "rose", folder, rigs, layers, armStyle, span: 141, strikes, height: 566 });
const icon = createCanvas(96, 96);
icon.getContext("2d").drawImage(front, 315, 127, 403, 403, 0, 0, 96, 96);
await writeFile("public/sprites/rose-portrait.png", icon.toBuffer("image/png"));
