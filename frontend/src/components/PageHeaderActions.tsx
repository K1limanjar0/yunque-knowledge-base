import { Archive, MoveRight, RefreshCw, Save } from "lucide-react";

import type { Page } from "../api/types";
import SaveStatus, { type SaveState } from "./SaveStatus";

interface PageHeaderActionsProps {
  page: Page | null;
  draftVersion: number | null;
  saveState: SaveState;
  saveMessage: string | null;
  lastSavedAt: string | null;
  hasUnsavedChanges: boolean;
  onSave: () => void;
  onReload: () => void;
  onMove: () => void;
  onArchive: () => void;
}

export default function PageHeaderActions({
  page,
  draftVersion,
  saveState,
  saveMessage,
  lastSavedAt,
  hasUnsavedChanges,
  onSave,
  onReload,
  onMove,
  onArchive,
}: PageHeaderActionsProps) {
  const disabled = page === null || draftVersion === null;

  return (
    <div className="page-header-actions">
      <SaveStatus state={saveState} lastSavedAt={lastSavedAt} message={saveMessage} />
      <button
        className="primary-button"
        type="button"
        onClick={onSave}
        disabled={disabled || saveState === "saving" || saveState === "conflict" || !hasUnsavedChanges}
        title="Ctrl+S"
      >
        <Save size={16} />
        <span>{saveState === "saving" ? "保存中..." : "保存"}</span>
      </button>
      <button className="tertiary-button" type="button" onClick={onReload} disabled={disabled}>
        <RefreshCw size={16} />
        <span>重新加载</span>
      </button>
      <button className="tertiary-button" type="button" onClick={onMove} disabled={disabled}>
        <MoveRight size={16} />
        <span>移动</span>
      </button>
      <button className="tertiary-button workspace-button--danger" type="button" onClick={onArchive} disabled={disabled}>
        <Archive size={16} />
        <span>归档</span>
      </button>
    </div>
  );
}
