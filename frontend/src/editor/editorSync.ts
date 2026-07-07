import type { RichTextContent } from "../api/types";

function normalizeDocument(content: RichTextContent): RichTextContent {
  if (
    content &&
    typeof content === "object" &&
    "type" in content &&
    typeof content.type === "string"
  ) {
    return content;
  }

  return { type: "doc", content: [] };
}

function serializeDocument(content: RichTextContent): string {
  return JSON.stringify(normalizeDocument(content));
}

export function shouldSyncEditorContent(
  currentEditorContent: RichTextContent,
  incomingContent: RichTextContent,
): boolean {
  return serializeDocument(currentEditorContent) !== serializeDocument(incomingContent);
}
