import type { PartyInvitation, PartyInvitationStatusFilter } from "../api/types";

export function filterPartyInvitationsByStatus(
  records: PartyInvitation[],
  status: PartyInvitationStatusFilter,
): PartyInvitation[] {
  if (status === "all") {
    return records;
  }

  return records.filter((record) => record.status === status);
}
