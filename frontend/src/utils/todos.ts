import type { Todo } from "../api/types";

function dueDateRank(todo: Todo): string {
  return todo.due_date ?? "9999-12-31";
}

export function sortTodosForDisplay(todos: Todo[]): Todo[] {
  return [...todos].sort((first, second) => {
    if (first.is_completed !== second.is_completed) {
      return first.is_completed ? 1 : -1;
    }

    const firstDue = dueDateRank(first);
    const secondDue = dueDateRank(second);
    if (firstDue !== secondDue) {
      return firstDue.localeCompare(secondDue);
    }

    return second.id - first.id;
  });
}
