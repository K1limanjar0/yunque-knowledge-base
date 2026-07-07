import assert from "node:assert/strict";
import test from "node:test";

import type { Goal } from "../src/api/types.ts";
import { filterGoalsByStatus } from "../src/utils/goals.ts";

const baseGoal = {
  owner_name: "产品组",
  item_type: "goal",
  start_date: null,
  due_date: null,
  description: "",
  created_by: 1,
  updated_by: 1,
  created_at: "2026-07-06T00:00:00Z",
  updated_at: "2026-07-06T00:00:00Z",
} satisfies Omit<Goal, "id" | "title" | "status">;

test("filterGoalsByStatus returns all goals for all status", () => {
  const goals: Goal[] = [
    { ...baseGoal, id: 1, title: "A", status: "not_started" },
    { ...baseGoal, id: 2, title: "B", status: "completed" },
  ];

  assert.deepEqual(filterGoalsByStatus(goals, "all").map((goal) => goal.id), [1, 2]);
});

test("filterGoalsByStatus returns only matching status", () => {
  const goals: Goal[] = [
    { ...baseGoal, id: 1, title: "A", status: "in_progress" },
    { ...baseGoal, id: 2, title: "B", status: "completed" },
    { ...baseGoal, id: 3, title: "C", status: "in_progress" },
  ];

  assert.deepEqual(filterGoalsByStatus(goals, "in_progress").map((goal) => goal.id), [1, 3]);
});
