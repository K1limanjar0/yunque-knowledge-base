import { FilePlus2, Search, X } from "lucide-react";
import { useEffect, useState } from "react";

import { api } from "../api/client";
import type { Page } from "../api/types";
import { formatApiDateTime } from "../utils/date";

interface CommandPaletteProps {
  isOpen: boolean;
  knowledgeBaseId: number | null;
  onClose: () => void;
  onSelectPage: (page: Page) => void;
  onCreatePage: (title: string) => Promise<Page>;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "搜索失败。";
}

export default function CommandPalette({
  isOpen,
  knowledgeBaseId,
  onClose,
  onSelectPage,
  onCreatePage,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Page[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || knowledgeBaseId === null) {
      return;
    }

    let isCurrent = true;
    const search = async () => {
      setIsSearching(true);
      setErrorMessage(null);
      try {
        const params = new URLSearchParams({
          knowledge_base_id: String(knowledgeBaseId),
          keyword: query.trim(),
        });
        const response = await api<Page[]>(`/api/pages/search?${params.toString()}`);
        if (isCurrent) {
          setResults(response);
        }
      } catch (error) {
        if (isCurrent) {
          setErrorMessage(getErrorMessage(error));
        }
      } finally {
        if (isCurrent) {
          setIsSearching(false);
        }
      }
    };

    const timeoutId = window.setTimeout(() => {
      void search();
    }, 160);

    return () => {
      isCurrent = false;
      window.clearTimeout(timeoutId);
    };
  }, [isOpen, knowledgeBaseId, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setResults([]);
      setErrorMessage(null);
    }
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const canCreate = query.trim().length > 0;

  return (
    <div className="command-palette-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="command-palette" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
        <div className="command-palette__search">
          <Search size={18} />
          <input
            autoFocus
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                onClose();
              }
              if (event.key === "Enter" && results[0]) {
                onSelectPage(results[0]);
                onClose();
              }
            }}
            placeholder="搜索页面或输入新页面标题"
          />
          <button className="icon-button" type="button" onClick={onClose} title="关闭">
            <X size={16} />
          </button>
        </div>

        {errorMessage ? <div className="form-message form-message--error">{errorMessage}</div> : null}

        <div className="command-palette__results">
          {isSearching ? <p className="workspace-empty">正在搜索...</p> : null}
          {!isSearching && results.length === 0 ? (
            <div className="command-palette__empty">
              <p>{query.trim() ? "没有找到匹配页面。" : "输入关键词开始搜索。"}</p>
              {canCreate ? (
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => {
                    void onCreatePage(query.trim()).then((page) => {
                      onSelectPage(page);
                      onClose();
                    });
                  }}
                >
                  <FilePlus2 size={16} />
                  <span>创建“{query.trim()}”</span>
                </button>
              ) : null}
            </div>
          ) : null}
          {results.map((page) => (
            <button
              className="command-palette__result"
              key={page.id}
              type="button"
              onClick={() => {
                onSelectPage(page);
                onClose();
              }}
            >
              <strong>{page.title}</strong>
              <span>{formatApiDateTime(page.updated_at)}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
