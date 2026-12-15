import { readFileSync } from "node:fs";
import { parseCatalog } from "../src/catalog/parseCatalog.ts";

const file = new URL("../src/catalog/garden.json", import.meta.url);
const rules = parseCatalog(JSON.parse(readFileSync(file, "utf8")));
console.log(`${rules.rulesVersion}: ${rules.waves.length} waves, ${rules.enemies.length} enemies`);
