import { createCanvas } from "@napi-rs/canvas";
import { writeFile } from "node:fs/promises";
import { path } from "./hd_rig.mjs";

const outline = "#1e182b", brass = "#ebb664", gleam = "#fff4bb", shade = "#915331";
// Icon used only on the equipment card.
const w = 48, h = 16, x = 9, y = 8;
const canvas = createCanvas(w*6,h*6), ctx = canvas.getContext("2d");
ctx.scale(6,6);
ctx.translate(x,y);
ctx.lineJoin = "round";
const paint = (d, fill, width=0, stroke=outline) => path(ctx,d,fill,width,stroke);
const jewel = "#48c8ff";
paint("M-7 -1.3H6V1.3H-7Z", "#624059",1);
paint("M-8 0L-6.2 -2L-4.7 0L-6.2 2Z",brass,.7);
paint("M-6.6 0L-6.1 -.9L-5.7 0L-6.1 .6Z",gleam);
paint("M4 -2.4L9 -3.2L29 -1.85L37 0L29 1.85L9 3.2L4 2.4Z","#9cb9e7",1.1);
paint("M6 0V-2.2L9 -2.9L29 -1.5L36 0Z","#fffbea");
paint("M8 0L10 -1.15L31 0L10 1.1Z","#4d72ae");
paint("M13 0L10 -.5L22 0L10 .5Z","#a6f7ff");
paint("M6 -1L3 -4.6L3 -6.6L6 -5L7 -2L9 0L7 2L6 5L3 6.6L3 4.6L6 1Z",brass,.9);
paint("M3.5 -5.9L6 -4.6L7 -1.5L6 -2.3Z",gleam);
paint("M3.4 5.8L6.6 2L5.5 4.7Z",shade);
ctx.translate(6,0);
paint("M-2.6 0L0 -2.6L3.2 0L0 2.6Z",brass,.8);
paint("M-1.4 0L0 -1.65L1.9 0L0 1.65Z",jewel,.55);
paint("M-1 0L0 -1L.4 0Z","white");
await writeFile(new URL("../public/sprites/sword.png",import.meta.url),canvas.toBuffer("image/png"));
