import assert from "node:assert/strict";
import test from "node:test";

import { parseApiDate } from "../src/utils/date.ts";

test("parseApiDate treats timezone-less API timestamps as UTC", () => {
  assert.equal(parseApiDate("2026-07-05T09:30:00").toISOString(), "2026-07-05T09:30:00.000Z");
});

test("parseApiDate preserves timestamps that already include a timezone", () => {
  assert.equal(parseApiDate("2026-07-05T17:30:00+08:00").toISOString(), "2026-07-05T09:30:00.000Z");
});
