import assert from "node:assert/strict";
import test from "node:test";

import type { SportsCheckin } from "../src/api/types.ts";
import { filterSportsCheckinsByType } from "../src/utils/sportsCheckins.ts";

const baseCheckin = {
  member_name: "小云",
  checkin_date: "2026-07-06",
  duration_minutes: 30,
  distance_km: null,
  note: "",
  created_by: 1,
  updated_by: 1,
  created_at: "2026-07-06T00:00:00Z",
  updated_at: "2026-07-06T00:00:00Z",
} satisfies Omit<SportsCheckin, "id" | "sport_type">;

test("filterSportsCheckinsByType returns all records for all", () => {
  const records: SportsCheckin[] = [
    { ...baseCheckin, id: 1, sport_type: "running" },
    { ...baseCheckin, id: 2, sport_type: "cycling" },
  ];

  assert.deepEqual(filterSportsCheckinsByType(records, "all").map((record) => record.id), [1, 2]);
});

test("filterSportsCheckinsByType returns matching sport type", () => {
  const records: SportsCheckin[] = [
    { ...baseCheckin, id: 1, sport_type: "running" },
    { ...baseCheckin, id: 2, sport_type: "cycling" },
    { ...baseCheckin, id: 3, sport_type: "running" },
  ];

  assert.deepEqual(filterSportsCheckinsByType(records, "running").map((record) => record.id), [1, 3]);
});
