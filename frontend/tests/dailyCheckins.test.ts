import assert from "node:assert/strict";
import test from "node:test";

import { getCheckinActionLabel, getStreakLabel } from "../src/utils/dailyCheckins.ts";

test("getCheckinActionLabel reflects today's status", () => {
  assert.equal(getCheckinActionLabel(false), "立即签到");
  assert.equal(getCheckinActionLabel(true), "今日已签到");
});

test("getStreakLabel formats streak count", () => {
  assert.equal(getStreakLabel(0), "暂无连续签到");
  assert.equal(getStreakLabel(3), "已连续签到 3 天");
});
