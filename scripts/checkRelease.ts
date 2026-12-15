import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL("../dist/", import.meta.url));
if (!statSync(join(dir, "index.html")).isFile()) throw Error("缺少生产入口");
let scripts = 0;
for (const file of readdirSync(dir, { recursive: true, encoding: "utf8" })) {
  const type = extname(file);
  if (![".js", ".mjs", ".map", ".html", ".json"].includes(type)) continue;
  if (type === ".js" || type === ".mjs") scripts++;
  const contents = readFileSync(join(dir, file), "utf8");
  if (/darkness\.debug\.v1|DARKNESS_DEV_PANEL|src[\\/]+developer[\\/]/.test(contents)) {
    throw Error("发布包包含调试标记 " + file);
  }
}
if (scripts === 0) throw Error("缺少生产脚本");
console.log("Release guard passed:", scripts, "scripts");
