import assert from "node:assert/strict";
import test from "node:test";

import type { Page } from "../src/api/types.ts";
import { buildPageTree, findPagePath, isDescendantPage } from "../src/utils/pageTree.ts";

const basePage = {
  knowledge_base_id: 1,
  group_id: 1,
  sort_order: 0,
  is_pinned: false,
  icon: null,
  cover_url: null,
  source_group_id: null,
  content_json: { type: "doc" },
  content_text: "",
  version: 1,
  created_by: 1,
  updated_by: 1,
  created_at: "2026-07-05T00:00:00Z",
  updated_at: "2026-07-05T00:00:00Z",
  archived_at: null,
} satisfies Omit<Page, "id" | "parent_note_id" | "title">;

test("buildPageTree nests child pages under their parent", () => {
  const tree = buildPageTree([
    { ...basePage, id: 2, parent_note_id: 1, title: "Child" },
    { ...basePage, id: 1, parent_note_id: null, title: "Root" },
  ]);

  assert.equal(tree.length, 1);
  assert.equal(tree[0].title, "Root");
  assert.equal(tree[0].children[0].title, "Child");
});

test("findPagePath returns ancestors and selected page", () => {
  const tree = buildPageTree([
    { ...basePage, id: 1, parent_note_id: null, title: "Root" },
    { ...basePage, id: 2, parent_note_id: 1, title: "Child" },
  ]);

  assert.deepEqual(findPagePath(tree, 2).map((page) => page.title), ["Root", "Child"]);
});

test("isDescendantPage detects nested descendants", () => {
  const tree = buildPageTree([
    { ...basePage, id: 1, parent_note_id: null, title: "Root" },
    { ...basePage, id: 2, parent_note_id: 1, title: "Child" },
  ]);

  assert.equal(isDescendantPage(tree, 1, 2), true);
  assert.equal(isDescendantPage(tree, 2, 1), false);
});
