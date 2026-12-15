import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { build } from "vite";

test("生产构建拒绝包含开发者模块", async () => {
  const input = fileURLToPath(new URL("../../src/developer/contract.ts", import.meta.url));
  await assert.rejects(build({
    logLevel: "silent",
    build: { write: false, rolldownOptions: { input, preserveEntrySignatures: "strict" } },
  }), /Developer module included in production/);
});
