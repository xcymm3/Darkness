// HD fantasy icons. Coordinates use game units, so the centre of both grips
// lives at the same local origin. The hand belongs to the actor, never the icon.
import { createCanvas } from "@napi-rs/canvas";
import { writeFile } from "node:fs/promises";
import { path } from "./hd_rig.mjs";
import { EQUIPMENT } from "../src/equipment.js";

const outline = "#1e182b", brass = "#ebb664", gleam = "#fff4bb", shade = "#915331";
for (const [id, { size: [w,h], pivot: [x,y] }] of Object.entries(EQUIPMENT)) {
  const canvas = createCanvas(w*6,h*6), ctx = canvas.getContext("2d");
  ctx.scale(6,6);
  ctx.translate(x,y);
  ctx.lineJoin = "round";
  const paint = (d, fill, width=0, stroke=outline) => path(ctx,d,fill,width,stroke);
  const sword = id === "sword";
  const jewel = sword ? "#48c8ff" : "#ff8042";
  paint(sword ? "M-7 -1.3H6V1.3H-7Z" : "M-7 -1.4L31 -1.9V1.9L-7 1.4Z", "#624059",1);
  paint("M-8 0L-6.2 -2L-4.7 0L-6.2 2Z",brass,.7);
  paint("M-6.6 0L-6.1 -.9L-5.7 0L-6.1 .6Z",gleam);
  if (sword) {
    paint("M4 -2.4L9 -3.2L29 -1.85L37 0L29 1.85L9 3.2L4 2.4Z","#9cb9e7",1.1);
    paint("M6 0V-2.2L9 -2.9L29 -1.5L36 0Z","#fffbea");
    paint("M8 0L10 -1.15L31 0L10 1.1Z","#4d72ae");
    paint("M13 0L10 -.5L22 0L10 .5Z","#a6f7ff");
    paint("M6 -1L3 -4.6L3 -6.6L6 -5L7 -2L9 0L7 2L6 5L3 6.6L3 4.6L6 1Z",brass,.9);
    paint("M3.5 -5.9L6 -4.6L7 -1.5L6 -2.3Z",gleam);
    paint("M3.4 5.8L6.6 2L5.5 4.7Z",shade);
  } else {
    paint("M5 -1H28V-.3H5Z","#dd9754");
    paint("M4 -2H6V2H4ZM17 -2H19V2H17Z",brass,.65);
    paint("M24 -2L20 -6L19 -10Q28 -8 36 -12Q30 -6 30 0Q30 6 36 12Q28 8 19 10L20 6L24 2Z","#54638b",1.2);
    paint("M33 -10Q27 -4 28 0Q27 4 33 10L36 12Q30 5 31 0Q30 -5 36 -12Z","#eefbff",.75);
    paint("M21 -8L29 -9L25 -5L23 -5ZM21 8L29 9L25 5L23 5Z","#91b1cd");
    paint("M24 0L21 -7L27 -2L31 0L27 2L21 7Z",brass,.7);
  }
  ctx.translate(sword ? 6 : 26,0);
  paint("M-2.6 0L0 -2.6L3.2 0L0 2.6Z",brass,.8);
  paint("M-1.4 0L0 -1.65L1.9 0L0 1.65Z",jewel,.55);
  paint("M-1 0L0 -1L.4 0Z","white");
  await writeFile(new URL("../public/sprites/"+id+".png",import.meta.url),canvas.toBuffer("image/png"));
}
