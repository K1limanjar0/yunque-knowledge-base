import type { SportsCheckin, SportTypeFilter } from "../api/types";

export function filterSportsCheckinsByType(
  records: SportsCheckin[],
  sportType: SportTypeFilter,
): SportsCheckin[] {
  if (sportType === "all") {
    return records;
  }

  return records.filter((record) => record.sport_type === sportType);
}
