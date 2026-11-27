import { test } from "node:test";
import assert from "node:assert/strict";
import { TASKS } from "../scripts/eval.mjs";

const t = (id) => TASKS.find((x) => x.id === id).check;

test("eval checks score the final answer, not the format", () => {
  assert.ok(t("arith")("402"));
  assert.ok(!t("arith")("4020"));
  assert.ok(t("letters")("strawberry → 3. raspberry → 3.\n\n6"));
  assert.ok(!t("letters")("3"));
  assert.ok(t("bug-line")("Line 3"));
  assert.ok(!t("bug-line")("3 or 4"));
  assert.ok(t("json-path")('"x7"'));
  assert.ok(t("weekday")("Saturday."));
  assert.ok(t("py-slice")("[3, 2, 1]"));
});
