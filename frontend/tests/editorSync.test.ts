import assert from "node:assert/strict";
import test from "node:test";

import { shouldSyncEditorContent } from "../src/editor/editorSync.ts";

const oldDocument = {
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [{ type: "text", text: "旧内容" }],
    },
  ],
};

const typedDocument = {
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [{ type: "text", text: "新输入" }],
    },
  ],
};

test("shouldSyncEditorContent does not reset the editor when the incoming draft already matches it", () => {
  assert.equal(shouldSyncEditorContent(typedDocument, typedDocument), false);
});

test("shouldSyncEditorContent resets the editor when opening a page with different saved content", () => {
  assert.equal(shouldSyncEditorContent(oldDocument, typedDocument), true);
});
