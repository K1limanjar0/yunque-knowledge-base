import { CheckCheck, Clock3, LoaderCircle, TriangleAlert } from "lucide-react";

import { formatApiTime } from "../utils/date";

export type SaveState = "idle" | "dirty" | "saving" | "saved" | "error" | "conflict";

interface SaveStatusProps {
  state: SaveState;
  lastSavedAt?: string | null;
  message?: string | null;
}

function formatSavedTime(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  return formatApiTime(value);
}

export default function SaveStatus({ state, lastSavedAt, message }: SaveStatusProps) {
  const savedTime = formatSavedTime(lastSavedAt);

  if (state === "saving") {
    return (
      <div className="save-status" aria-live="polite">
        <LoaderCircle size={14} className="is-spinning" />
        <span>保存中...</span>
      </div>
    );
  }

  if (state === "saved") {
    return (
      <div className="save-status save-status--saved" aria-live="polite">
        <CheckCheck size={14} />
        <span>{savedTime ? `已保存 ${savedTime}` : "已保存"}</span>
      </div>
    );
  }

  if (state === "dirty") {
    return (
      <div className="save-status save-status--pending" aria-live="polite">
        <Clock3 size={14} />
        <span>有未保存修改</span>
      </div>
    );
  }

  if (state === "error" || state === "conflict") {
    return (
      <div
        className={`save-status save-status--error${state === "conflict" ? " save-status--conflict" : ""}`}
        aria-live="assertive"
      >
        <TriangleAlert size={14} />
        <span>{message ?? (state === "conflict" ? "版本冲突。" : "保存失败。")}</span>
      </div>
    );
  }

  return (
    <div className="save-status save-status--idle" aria-live="polite">
      <Clock3 size={14} />
      <span>{savedTime ? `上次保存 ${savedTime}` : "未修改"}</span>
    </div>
  );
}
