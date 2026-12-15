import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../../", import.meta.url);
const read = (file: string) => readFileSync(new URL(file, root), "utf8");
const base = "docs/architecture/";
const adrFiles = readdirSync(new URL(base, root)).filter(name => /^adr-\d{4}-.+\.md$/.test(name));
const decisions = new Map(adrFiles.map(name => [name.slice(0, 8).toUpperCase(), name]));

test("决策版本一致，前置均存在且依赖无环", () => {
  assert.ok(decisions.size >= 3);
  assert.equal(decisions.size, adrFiles.length);
  const checked = new Set<string>();
  const visiting = new Set<string>();
  function check(id: string) {
    if (checked.has(id)) return;
    assert.ok(!visiting.has(id), "依赖环 " + id);
    visiting.add(id);
    const file = decisions.get(id);
    assert.ok(file, "缺少决策 " + id);
    const doc = read(base + file);
    assert.ok(doc.includes("## GDD Requirements Addressed"));
    assert.ok(doc.includes("| Engine | Canvas 2D / React Native Web 0.21.4 |"));
    const deps = doc.match(/^\| (None|\[ADR-\d{4}\].*?) \| /m)?.[1];
    assert.ok(deps, file);
    for (const upstream of deps.match(/ADR-\d{4}/g) ?? []) check(upstream);
    visiting.delete(id);
    checked.add(id);
  }
  decisions.forEach((_, id) => check(id));
});

test("追踪登记逐项覆盖十二份系统文档，场景无重复或遗漏", () => {
  // Each registry item uses a single JSON flow mapping in the YAML sequence.
  const entries = read(base + "tr-registry.yaml").split(/\r?\n/).filter(l => l.startsWith("  - "));
  const matrix = read(base + "architecture-traceability.md");
  const ids = new Set<string>();
  const covered = new Map<string, Set<number>>();
  for (const entry of entries) {
    const { id, source, cases, adrs, status } = JSON.parse(entry.slice(4));
    assert.ok(!ids.has(id), id);
    ids.add(id);
    if (status !== "active") continue;
    const row = matrix.split("\n").find(line => line.startsWith("| " + id + " |"));
    assert.ok(row && row.includes("H" + cases), id);
    assert.ok(adrs.length > 0);
    for (const adr of adrs) {
      const name = decisions.get(adr);
      assert.ok(name && row.includes(name), adr);
      assert.ok(read(base + name).includes("../../" + source), source);
    }
    const casesSeen = covered.get(source) ?? new Set<number>();
    for (const range of cases.split(",")) {
      const [a,b=a] = range.split("-").map(Number);
      assert.ok(Number.isInteger(a) && Number.isInteger(b) && a > 0 && b >= a);
      for (let i=a; i<=b; i++) {
        assert.ok(!casesSeen.has(i), id + " H" + i);
        casesSeen.add(i);
      }
    }
    covered.set(source, casesSeen);
  }
  assert.equal(covered.size, 12);
  for (const [file, cases] of covered) {
    const section = read(file).split("## H ")[1];
    assert.ok(section, file);
    const actual = [...section.matchAll(/^\| (\d+) \|/gm)].map(m => Number(m[1]));
    assert.deepEqual(actual, [...cases].sort((a,b) => a-b), file);
  }
});
