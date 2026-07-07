import assert from "node:assert/strict";
import test from "node:test";

import { sortTodosForDisplay } from "../src/utils/todos.ts";
import type { Todo } from "../src/api/types.ts";

function todo(overrides: Partial<Todo>): Todo {
  return {
    id: 1,
    title: "todo",
    is_completed: false,
    due_date: null,
    created_by: 1,
    created_at: "2026-07-07T00:00:00Z",
    updated_at: "2026-07-07T00:00:00Z",
    ...overrides,
  };
}

test("sortTodosForDisplay keeps incomplete dated todos first", () => {
  const sorted = sortTodosForDisplay([
    todo({ id: 1, title: "done", is_completed: true, due_date: "2026-07-07" }),
    todo({ id: 2, title: "later", due_date: "2026-07-10" }),
    todo({ id: 3, title: "undated", due_date: null }),
    todo({ id: 4, title: "soon", due_date: "2026-07-08" }),
  ]);

  assert.deepEqual(
    sorted.map((item) => item.id),
    [4, 2, 3, 1],
  );
});

test("sortTodosForDisplay does not mutate the input array", () => {
  const input = [todo({ id: 2 }), todo({ id: 1, due_date: "2026-07-07" })];
  const sorted = sortTodosForDisplay(input);

  assert.deepEqual(input.map((item) => item.id), [2, 1]);
  assert.deepEqual(sorted.map((item) => item.id), [1, 2]);
});
