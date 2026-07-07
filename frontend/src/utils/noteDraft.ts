export interface SavedSnapshot {
  noteId: number | null;
  title: string;
  content: string;
}

export interface DraftChangeInput {
  selectedNoteId: number | null;
  snapshot: SavedSnapshot;
  draftTitle: string;
  serializedDraftContent: string;
}

export interface InFlightDraftInput {
  savedDraftTitle: string;
  savedSerializedContent: string;
  currentDraftTitle: string;
  currentSerializedContent: string;
}

export function hasDraftChanges({
  selectedNoteId,
  snapshot,
  draftTitle,
  serializedDraftContent,
}: DraftChangeInput): boolean {
  return (
    selectedNoteId !== null &&
    snapshot.noteId === selectedNoteId &&
    (snapshot.title !== draftTitle || snapshot.content !== serializedDraftContent)
  );
}

export function didDraftStayUnchangedDuringSave({
  savedDraftTitle,
  savedSerializedContent,
  currentDraftTitle,
  currentSerializedContent,
}: InFlightDraftInput): boolean {
  return (
    savedDraftTitle === currentDraftTitle &&
    savedSerializedContent === currentSerializedContent
  );
}
