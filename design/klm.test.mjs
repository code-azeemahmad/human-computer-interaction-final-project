// Run with: node --test design/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { calculate, keyPresses } from "./klm.mjs";

const real = JSON.parse(
  readFileSync(new URL("./klm.json", import.meta.url), "utf8"),
);
const small = {
  operators: real.operators,
  responses: { page: { seconds: 0.5 } },
  typed: { word: "Ab" },
  blocks: {
    one: [{ step: "a", ops: "M P B" }],
    two: [{ step: "b", ops: "H K:word R:page" }],
  },
  methods: [{ id: "x", blocks: ["one", "two"] }],
};

test("operator times are the ones in the brief", () => {
  const seconds = Object.fromEntries(
    Object.entries(real.operators).map(([key, value]) => [key, value.seconds]),
  );
  assert.deepEqual(seconds, { K: 0.28, P: 1.1, B: 0.2, H: 0.4, M: 1.35 });
});

test("capital letters need two key presses", () => {
  assert.equal(keyPresses("Model Town"), 12);
  assert.equal(keyPresses("para"), 4);
});

test("a method adds up its steps", () => {
  const [method] = calculate(small);
  // M 1.35 + P 1.10 + B 0.20 + H 0.40 + 3 K 0.84 + R 0.50
  assert.equal(method.total, 4.39);
  assert.deepEqual(
    method.steps.map((step) => step.seconds),
    [2.65, 1.74],
  );
  assert.deepEqual(
    method.steps.map((step) => step.label),
    ["M + P + B", "H + 3K + R"],
  );
});

test("an unknown operator or missing response time is an error", () => {
  const broken = (ops) => ({
    ...small,
    blocks: { ...small.blocks, one: [{ step: "a", ops }] },
  });
  assert.throws(() => calculate(broken("Z")), /Z/);
  assert.throws(() => calculate(broken("R:none")), /none/);
});

test("the improved design meets the goal with both methods", () => {
  const totals = Object.fromEntries(
    calculate(real).map(({ id, total }) => [id, total]),
  );
  assert.ok(totals["M1-before"] > real.goalSeconds);
  assert.ok(totals["M1-after"] <= real.goalSeconds);
  assert.ok(totals["M2-after"] < totals["M1-after"]);
});
