import assert from "node:assert/strict";
import test from "node:test";

import { hasDraftChanges, didDraftStayUnchangedDuringSave } from "../src/utils/noteDraft.ts";

test("hasDraftChanges returns false immediately after snapshot is updated to the saved draft", () => {
  const snapshot = {
    noteId: 7,
    title: "保存后的标题",
    content: "{\"type\":\"doc\",\"content\":[]}",
  };

  assert.equal(
    hasDraftChanges({
      selectedNoteId: 7,
      snapshot,
      draftTitle: "保存后的标题",
      serializedDraftContent: "{\"type\":\"doc\",\"content\":[]}",
    }),
    false,
  );
});

test("hasDraftChanges returns true when selected draft differs from its snapshot", () => {
  const snapshot = {
    noteId: 7,
    title: "原标题",
    content: "{\"type\":\"doc\",\"content\":[]}",
  };

  assert.equal(
    hasDraftChanges({
      selectedNoteId: 7,
      snapshot,
      draftTitle: "新标题",
      serializedDraftContent: "{\"type\":\"doc\",\"content\":[]}",
    }),
    true,
  );
});

test("didDraftStayUnchangedDuringSave returns true when the current draft still matches the saved payload", () => {
  assert.equal(
    didDraftStayUnchangedDuringSave({
      savedDraftTitle: "Manual save",
      savedSerializedContent: "{\"type\":\"doc\",\"content\":[]}",
      currentDraftTitle: "Manual save",
      currentSerializedContent: "{\"type\":\"doc\",\"content\":[]}",
    }),
    true,
  );
});

test("didDraftStayUnchangedDuringSave returns false when the user edits during an in-flight save", () => {
  assert.equal(
    didDraftStayUnchangedDuringSave({
      savedDraftTitle: "Manual save",
      savedSerializedContent: "{\"type\":\"doc\",\"content\":[]}",
      currentDraftTitle: "Manual save",
      currentSerializedContent: "{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\"}]}",
    }),
    false,
  );
});
