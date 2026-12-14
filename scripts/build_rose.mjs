import { createCanvas, loadImage, Path2D } from "@napi-rs/canvas";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { bake, layer } from "./hd_rig.mjs";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const folder = "art/rose-motion";
const turn = await loadImage(folder + "/views.png");
const front = await loadImage("art/rose-chibi-hd/sprite/master_rgba.png");
// Local pivots, hemline occlusion masks, shoe crops (ankle, bounding box,
// rotation), sleeve backfills and eye curves.
const rigs = {
  0: { slot: 1, root: [299, 580], shoulders: [[307,273]],
    armMasks: ["M289 275Q301 247 326 280L336 335L326 349L328 375L324 375Q337 407 310 414Q289 407 295 373L291 348L281 339Z"],
    hem: "M0 0H627V460H326L291 457L267 454L244 446L222 446H0Z",
    shoes: [[288, 537, 264, 529, 90, 53], [288, 537, 264, 529, 90, 53]],
    hips: [-12, 10], stance: [-17, 18],
    fill: [
      ["M277 250H340V420H277Z","#43354c"],
      ["M277 250H340V321H277Z","#f8dfd3"],
      ["M298 321L302 420H311L310 321Z","#32283d"],
    ],
    eyes: [[350, 174, 23, 23]] },
  2: { root: [318, 583], shoulders: [[277,281],[369,281]],
    armMasks: [
      "M274 278L289 291L293 335L282 365L272 388L264 414L246 427L238 404L244 383L240 382L249 359L242 345Z",
      "M354 291L371 278L403 345L397 355L403 382L398 385L407 407L395 425L379 415L370 389L361 364L352 335Z",
    ],
    hem: "M0 0H627V464H400L367 478L322 481L278 478L238 465H0Z",
    shoes: [[284, 539, 259, 531, 49, 53], [348, 539, 325, 531, 49, 53]],
    hips: [-25, 24], stance: [-34, 31],
    fill: [
      ["M230 270H415V435H230Z","#ac505e"],
      ["M285 316L355 320L394 427H253Z","#433449"],
    ],
    eyes: [[276, 190, 31, 23], [360, 182, 30, 24]] },
  6: { slot: 3, root: [279, 585],
    hem: "M0 0H627V446H366L327 455L276 460L230 456L191 445H0Z",
    shoes: [[244, 542, 217, 535, 53, 52], [315, 542, 289, 535, 52, 52]],
    hips: [-25, 26], stance: [-35, 36],
  },
};

function layers(rig) {
  const ref = layer(), c = ref.getContext("2d");
  if (rig.slot == null) c.drawImage(front, -54, -81, 735, 735);
  else c.drawImage(turn, rig.slot % 2 * 627, Math.floor(rig.slot / 2) * 627, 627, 627, 0, 0, 627, 627);
  const body = layer(), b = body.getContext("2d");
  b.clip(new Path2D(rig.hem));
  b.drawImage(ref, 0, 0);
  return { ...rig, ref, body };
}

await bake({ id:"rose", rigs, layers, height:566 });
const icon = createCanvas(96, 96);
icon.getContext("2d").drawImage(front, 315, 127, 403, 403, 0, 0, 96, 96);
await writeFile("public/sprites/rose-portrait.png", icon.toBuffer("image/png"));
