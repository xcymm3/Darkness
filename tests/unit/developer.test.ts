import { test } from "node:test";
import assert from "node:assert/strict";
import { SANDBOX_KEY, assertSandbox } from "../../src/developer/contract.ts";

test("调试入口只接受测试库的精确名称", () => {
  assertSandbox(SANDBOX_KEY);
  for (const name of ["", "darkness.campaign.v1", "darkness.garden", "darkness.debug.v1.production"]) {
    assert.throws(() => assertSandbox(name), /隔离测试库/);
  }
});
