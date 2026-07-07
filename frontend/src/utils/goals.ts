import type { Goal, GoalStatusFilter } from "../api/types";

export function filterGoalsByStatus(goals: Goal[], status: GoalStatusFilter): Goal[] {
  if (status === "all") {
    return goals;
  }

  return goals.filter((goal) => goal.status === status);
}
