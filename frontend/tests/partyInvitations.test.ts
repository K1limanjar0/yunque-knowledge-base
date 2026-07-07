import assert from "node:assert/strict";
import test from "node:test";

import type { PartyInvitation } from "../src/api/types.ts";
import { filterPartyInvitationsByStatus } from "../src/utils/partyInvitations.ts";

const baseInvitation = {
  title: "周五聚会",
  location: "会议室",
  party_time: "2026-07-10T19:30:00Z",
  host_name: "小雀",
  description: "",
  created_by: 1,
  updated_by: 1,
  created_at: "2026-07-06T00:00:00Z",
  updated_at: "2026-07-06T00:00:00Z",
} satisfies Omit<PartyInvitation, "id" | "status">;

test("filterPartyInvitationsByStatus returns all records for all", () => {
  const records: PartyInvitation[] = [
    { ...baseInvitation, id: 1, status: "planning" },
    { ...baseInvitation, id: 2, status: "confirmed" },
  ];

  assert.deepEqual(filterPartyInvitationsByStatus(records, "all").map((record) => record.id), [1, 2]);
});

test("filterPartyInvitationsByStatus returns matching status", () => {
  const records: PartyInvitation[] = [
    { ...baseInvitation, id: 1, status: "planning" },
    { ...baseInvitation, id: 2, status: "finished" },
    { ...baseInvitation, id: 3, status: "planning" },
  ];

  assert.deepEqual(filterPartyInvitationsByStatus(records, "planning").map((record) => record.id), [1, 3]);
});
