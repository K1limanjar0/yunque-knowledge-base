import type { JSONContent } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import {
  Bold,
  Code2,
  Columns3,
  FileCode2,
  Heading1,
  Heading2,
  Heading3,
  ImageUp,
  Italic,
  Link2,
  Link2Off,
  List,
  ListOrdered,
  ListTodo,
  Minus,
  Paperclip,
  Pilcrow,
  Quote,
  Redo2,
  Rows3,
  Table2,
  UnfoldVertical,
  Undo2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";

import { api, getAuthToken } from "../api/client";
import type { RichTextContent, UploadResult } from "../api/types";
import { createEditorExtensions } from "./editorExtensions";
import { shouldSyncEditorContent } from "./editorSync";

interface RichTextEditorProps {
  noteId: number;
  title: string;
  content: RichTextContent;
  disabled?: boolean;
  onTitleChange: (title: string) => void;
  onContentChange: (content: RichTextContent) => void;
}

interface ToolbarButtonProps {
  active?: boolean;
  disabled?: boolean;
  label: string;
  onClick: () => void;
  children: ReactNode;
}

const EMPTY_DOCUMENT: JSONContent = {
  type: "doc",
  content: [],
};

function ToolbarButton({ active = false, disabled = false, label, onClick, children }: ToolbarButtonProps) {
  return (
    <button
      className={`editor-toolbar__button${active ? " is-active" : ""}`}
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
    >
      {children}
    </button>
  );
}


const STATIC_ATTACHMENT_PREFIX = "/uploads/files/";
const API_ATTACHMENT_DOWNLOAD_PREFIX = "/api/uploads/files/";
const ATTACHMENT_DOWNLOAD_CLASS = "attachment-download-button";
const ATTACHMENT_FILENAME_CLASS = "attachment-filename-link";

function getPathnameFromHref(href: string): string {
  if (typeof window === "undefined") {
    return href;
  }

  try {
    return new URL(href, window.location.origin).pathname;
  } catch {
    return href;
  }
}

export function toAttachmentDownloadUrl(href: string): string | null {
  const pathname = getPathnameFromHref(href);

  if (pathname.startsWith(STATIC_ATTACHMENT_PREFIX)) {
    const encodedFilename = pathname.slice(STATIC_ATTACHMENT_PREFIX.length);
    const filename = decodeURIComponent(encodedFilename);
    return `${API_ATTACHMENT_DOWNLOAD_PREFIX}${encodeURIComponent(filename)}/download`;
  }

  if (pathname.startsWith(API_ATTACHMENT_DOWNLOAD_PREFIX) && pathname.endsWith("/download")) {
    return pathname;
  }

  return null;
}

function getFilenameFromContentDisposition(contentDisposition: string | null): string | null {
  if (!contentDisposition) {
    return null;
  }

  const encodedMatch = contentDisposition.match(/filename\*=utf-8''([^;]+)/i);
  if (encodedMatch?.[1]) {
    try {
      return decodeURIComponent(encodedMatch[1]);
    } catch {
      return encodedMatch[1];
    }
  }

  const quotedMatch = contentDisposition.match(/filename="([^\"]+)"/i);
  if (quotedMatch?.[1]) {
    return quotedMatch[1];
  }

  return null;
}

function findAnchorFromEventTarget(target: EventTarget | null): HTMLAnchorElement | null {
  if (!target) {
    return null;
  }

  const element =
    target instanceof Element
      ? target
      : typeof Node !== "undefined" && target instanceof Node
        ? target.parentElement
        : null;

  const link = element?.closest("a");
  return link instanceof HTMLAnchorElement ? link : null;
}


function isAttachmentDownloadLink(link: HTMLAnchorElement): boolean {
  return link.classList.contains(ATTACHMENT_DOWNLOAD_CLASS);
}

function isAttachmentLink(link: HTMLAnchorElement): boolean {
  const href = link.getAttribute("href") ?? link.href;
  return toAttachmentDownloadUrl(href) !== null;
}

function getAttachmentDisplayName(link: HTMLAnchorElement): string {
  if (!isAttachmentDownloadLink(link)) {
    return link.textContent?.trim() || "附件";
  }

  const filenameLink = link.previousElementSibling;
  if (
    filenameLink instanceof HTMLAnchorElement &&
    isAttachmentLink(filenameLink) &&
    !isAttachmentDownloadLink(filenameLink)
  ) {
    const filename = filenameLink.textContent?.trim();
    if (filename) {
      return filename;
    }
  }

  const linkText = link.textContent?.trim();
  return linkText && linkText !== "下载" ? linkText : "附件";
}

function getLinkMarkDownloadUrl(mark: NonNullable<JSONContent["marks"]>[number]): string | null {
  if (mark.type !== "link" || !mark.attrs || typeof mark.attrs.href !== "string") {
    return null;
  }

  return toAttachmentDownloadUrl(mark.attrs.href);
}

function getTextNodeAttachmentLinkMark(content: JSONContent): NonNullable<JSONContent["marks"]>[number] | null {
  if (content.type !== "text" || !Array.isArray(content.marks)) {
    return null;
  }

  return content.marks.find((mark) => mark.type === "link" && getLinkMarkDownloadUrl(mark)) ?? null;
}

function hasAttachmentLinkClass(mark: NonNullable<JSONContent["marks"]>[number], className: string): boolean {
  const linkClass = typeof mark.attrs?.class === "string" ? mark.attrs.class : "";
  return linkClass.split(/\s+/).includes(className);
}

function isAttachmentDownloadButtonNode(content: JSONContent): boolean {
  const linkMark = getTextNodeAttachmentLinkMark(content);
  return linkMark ? hasAttachmentLinkClass(linkMark, ATTACHMENT_DOWNLOAD_CLASS) : false;
}

function isBlankTextNode(content: JSONContent): boolean {
  return content.type === "text" && typeof content.text === "string" && content.text.trim() === "";
}

function removeDuplicateAttachmentDownloadButtons(children: JSONContent[]): JSONContent[] {
  const dedupedChildren: JSONContent[] = [];

  for (const child of children) {
    if (isAttachmentDownloadButtonNode(child)) {
      const childUrl = getTextNodeAttachmentLinkMark(child);
      const childDownloadUrl = childUrl ? getLinkMarkDownloadUrl(childUrl) : null;
      const previousDownloadButton = [...dedupedChildren]
        .reverse()
        .find((candidate) => !isBlankTextNode(candidate));
      const previousLinkMark = previousDownloadButton ? getTextNodeAttachmentLinkMark(previousDownloadButton) : null;
      const previousDownloadUrl = previousLinkMark ? getLinkMarkDownloadUrl(previousLinkMark) : null;

      if (
        previousDownloadButton &&
        previousLinkMark &&
        previousDownloadUrl === childDownloadUrl &&
        isAttachmentDownloadButtonNode(previousDownloadButton)
      ) {
        if (isBlankTextNode(dedupedChildren[dedupedChildren.length - 1])) {
          dedupedChildren.pop();
        }
        continue;
      }
    }

    dedupedChildren.push(child);
  }

  return dedupedChildren;
}

function withAttachmentDownloadClass(attrs: Record<string, unknown> | undefined, href: string): Record<string, unknown> {
  const existingClass = typeof attrs?.class === "string" ? attrs.class : "";
  const classes = new Set(existingClass.split(/\s+/).filter(Boolean));
  classes.add(ATTACHMENT_DOWNLOAD_CLASS);

  return {
    ...attrs,
    href,
    class: Array.from(classes).join(" "),
  };
}

function withAttachmentFilenameClass(attrs: Record<string, unknown> | undefined, href: string): Record<string, unknown> {
  const existingClass = typeof attrs?.class === "string" ? attrs.class : "";
  const classes = new Set(existingClass.split(/\s+/).filter(Boolean));
  classes.delete(ATTACHMENT_DOWNLOAD_CLASS);
  classes.add(ATTACHMENT_FILENAME_CLASS);

  return {
    ...attrs,
    href,
    class: Array.from(classes).join(" "),
  };
}

function upgradeAttachmentDownloadLinks(content: JSONContent): JSONContent {
  if (content.type === "text" && typeof content.text === "string" && Array.isArray(content.marks)) {
    const linkMark = content.marks.find((mark) => mark.type === "link" && getLinkMarkDownloadUrl(mark));
    if (linkMark) {
      const downloadUrl = getLinkMarkDownloadUrl(linkMark);
      const isDownloadButton = hasAttachmentLinkClass(linkMark, ATTACHMENT_DOWNLOAD_CLASS);
      const isFilenameLink = hasAttachmentLinkClass(linkMark, ATTACHMENT_FILENAME_CLASS);

      if (!isDownloadButton && !isFilenameLink && downloadUrl) {
        const otherMarks = content.marks.filter((mark) => mark !== linkMark);
        const filenameLinkAttrs = withAttachmentFilenameClass(linkMark.attrs, downloadUrl);
        return {
          type: "text",
          text: content.text,
          marks: [
            ...otherMarks,
            {
              type: "link",
              attrs: filenameLinkAttrs,
            },
          ],
          // This private marker is consumed by upgradeContainerAttachmentLinks.
          attrs: {
            __attachmentDownloadButton: {
              href: downloadUrl,
              marks: otherMarks,
              linkAttrs: withAttachmentDownloadClass(linkMark.attrs, downloadUrl),
            },
          },
        } as JSONContent;
      }
    }
  }

  if (!Array.isArray(content.content)) {
    return content;
  }

  return {
    ...content,
    content: upgradeContainerAttachmentLinks(content.content),
  };
}

function upgradeContainerAttachmentLinks(children: JSONContent[]): JSONContent[] {
  const upgradedChildren: JSONContent[] = [];

  for (const child of children) {
    const upgradedChild = upgradeAttachmentDownloadLinks(child);
    const marker = upgradedChild.attrs?.__attachmentDownloadButton as
      | { href: string; marks: NonNullable<JSONContent["marks"]>; linkAttrs: Record<string, unknown> }
      | undefined;

    if (!marker) {
      upgradedChildren.push(upgradedChild);
      continue;
    }

    const { attrs: _attrs, ...plainTextNode } = upgradedChild;
    upgradedChildren.push(plainTextNode);
    upgradedChildren.push({ type: "text", text: " " });
    upgradedChildren.push({
      type: "text",
      text: "下载",
      marks: [
        ...marker.marks,
        {
          type: "link",
          attrs: marker.linkAttrs,
        },
      ],
    });
  }

  return removeDuplicateAttachmentDownloadButtons(upgradedChildren);
}

function normalizeContent(content: RichTextContent): JSONContent {
  if (
    content &&
    typeof content === "object" &&
    "type" in content &&
    typeof content.type === "string"
  ) {
    return upgradeAttachmentDownloadLinks(content as JSONContent);
  }

  return EMPTY_DOCUMENT;
}

export default function RichTextEditor({
  noteId,
  title,
  content,
  disabled = false,
  onTitleChange,
  onContentChange,
}: RichTextEditorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const attachmentInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const normalizedContent = useMemo(() => normalizeContent(content), [content]);

  const downloadAttachment = useCallback(async (downloadUrl: string, displayName: string) => {
    setUploadMessage(null);

    try {
      const headers = new Headers();
      const token = getAuthToken();
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }

      const response = await fetch(downloadUrl, { headers });
      if (!response.ok) {
        throw new Error(`附件下载失败：HTTP ${response.status}`);
      }

      const blob = await response.blob();
      const filename = getFilenameFromContentDisposition(response.headers.get("content-disposition")) || displayName;
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
    } catch (error) {
      const message = error instanceof Error && error.message ? error.message : "附件下载失败。";
      setUploadMessage(message);
    }
  }, []);

  const confirmAndDownloadAttachment = useCallback(
    (link: HTMLAnchorElement) => {
      if (!isAttachmentDownloadLink(link)) {
        return false;
      }

      const href = link.getAttribute("href") ?? link.href;
      const downloadUrl = toAttachmentDownloadUrl(href);
      if (!downloadUrl) {
        return false;
      }

      const displayName = getAttachmentDisplayName(link);
      const confirmed = window.confirm(`是否下载附件“${displayName}”？`);
      if (confirmed) {
        void downloadAttachment(downloadUrl, displayName);
      }
      return true;
    },
    [downloadAttachment],
  );

  const editor = useEditor(
    {
      editable: !disabled,
      extensions: createEditorExtensions("开始记录内容..."),
      content: normalizedContent,
      editorProps: {
        attributes: {
          class: "editor-content__prosemirror",
        },
        handlePaste: (_view, event) => {
          if (disabled || !event.clipboardData) {
            return false;
          }

          const imageFiles = Array.from(event.clipboardData.files).filter((file) =>
            file.type.startsWith("image/"),
          );
          if (imageFiles.length === 0) {
            return false;
          }

          event.preventDefault();
          void uploadAndInsertImages(imageFiles);
          return true;
        },
      },
      onUpdate: ({ editor: currentEditor }) => {
        onContentChange(currentEditor.getJSON() as RichTextContent);
      },
    },
    [disabled, noteId],
  );

  const uploadAndInsertImages = async (files: FileList | File[]) => {
    const imageFiles = Array.from(files).filter((file) => file.type.startsWith("image/"));
    if (imageFiles.length === 0) {
      return false;
    }

    setIsUploadingImage(true);
    setUploadMessage(null);

    try {
      for (const file of imageFiles) {
        const formData = new FormData();
        formData.append("file", file);
        const uploaded = await api<UploadResult>("/api/uploads/images", {
          method: "POST",
          body: formData,
        });
        editor?.chain().focus().setImage({ src: uploaded.url, alt: file.name }).run();
      }
      return true;
    } catch (error) {
      const message = error instanceof Error && error.message ? error.message : "图片上传失败。";
      setUploadMessage(message);
      return false;
    } finally {
      setIsUploadingImage(false);
    }
  };

  const uploadAndInsertFiles = async (files: FileList | File[]) => {
    const selectedFiles = Array.from(files).filter((file) => !file.type.startsWith("image/"));
    if (selectedFiles.length === 0) {
      return false;
    }

    setIsUploadingFile(true);
    setUploadMessage(null);

    try {
      for (const file of selectedFiles) {
        const formData = new FormData();
        formData.append("file", file);
        const uploaded = await api<UploadResult>("/api/uploads/files", {
          method: "POST",
          body: formData,
        });
        const displayName = uploaded.original_filename || file.name;
        const href = uploaded.download_url || uploaded.url;
        editor
          ?.chain()
          .focus()
          .insertContent({
            type: "paragraph",
            content: [
              {
                type: "text",
                text: displayName,
                marks: [
                  {
                    type: "link",
                    attrs: withAttachmentFilenameClass(undefined, href),
                  },
                ],
              },
              {
                type: "text",
                text: " ",
              },
              {
                type: "text",
                text: "下载",
                marks: [
                  {
                    type: "link",
                    attrs: withAttachmentDownloadClass(undefined, href),
                  },
                ],
              },
            ],
          })
          .run();
      }
      return true;
    } catch (error) {
      const message = error instanceof Error && error.message ? error.message : "附件上传失败。";
      setUploadMessage(message);
      return false;
    } finally {
      setIsUploadingFile(false);
    }
  };

  useEffect(() => {
    if (!editor) {
      return;
    }

    editor.setEditable(!disabled);
  }, [disabled, editor]);

  useEffect(() => {
    if (!editor) {
      return;
    }

    if (shouldSyncEditorContent(editor.getJSON() as RichTextContent, normalizedContent)) {
      editor.commands.setContent(normalizedContent, false);
    }
  }, [noteId, normalizedContent, editor]);

  const handleImageSelection = async (event: ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files) {
      return;
    }

    await uploadAndInsertImages(event.target.files);
    event.target.value = "";
  };

  const handleAttachmentSelection = async (event: ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files) {
      return;
    }

    await uploadAndInsertFiles(event.target.files);
    event.target.value = "";
  };

  const handleInsertDetails = () => {
    if (!editor) {
      return;
    }

    const summary = window.prompt("折叠块标题", "折叠内容")?.trim() || "折叠内容";
    editor
      .chain()
      .focus()
      .insertContent({
        type: "detailsBlock",
        attrs: { summary, open: true },
        content: [{ type: "paragraph" }],
      })
      .run();
  };

  const handleSetLink = () => {
    if (!editor) {
      return;
    }

    const previousUrl = editor.getAttributes("link").href as string | undefined;
    const nextUrl = window.prompt("输入链接地址", previousUrl ?? "https://");
    if (nextUrl === null) {
      return;
    }

    if (!nextUrl.trim()) {
      editor.chain().focus().unsetLink().run();
      return;
    }

    editor.chain().focus().extendMarkRange("link").setLink({ href: nextUrl.trim() }).run();
  };

  if (!editor) {
    return null;
  }

  return (
    <div className="editor-shell">
      <div className="editor-shell__topline">
        <label className="editor-title-field">
          <span className="eyebrow">标题</span>
          <input
            type="text"
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            placeholder="页面标题"
            maxLength={160}
            disabled={disabled}
          />
        </label>
        <div className="editor-shell__meta">
          <span className="editor-shell__meta-item">页面 #{noteId}</span>
          {isUploadingImage ? <span className="editor-shell__meta-item">正在上传图片...</span> : null}
          {isUploadingFile ? <span className="editor-shell__meta-item">正在上传附件...</span> : null}
        </div>
      </div>

      <div className="editor-toolbar" role="toolbar" aria-label="富文本编辑器工具栏">
        <div className="editor-toolbar__group">
          <ToolbarButton
            label="撤销"
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().chain().focus().undo().run() || disabled}
          >
            <Undo2 size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="重做"
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().chain().focus().redo().run() || disabled}
          >
            <Redo2 size={16} />
          </ToolbarButton>
        </div>

        <div className="editor-toolbar__group">
          <ToolbarButton
            label="正文"
            active={editor.isActive("paragraph")}
            onClick={() => editor.chain().focus().setParagraph().run()}
            disabled={disabled}
          >
            <Pilcrow size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="一级标题"
            active={editor.isActive("heading", { level: 1 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            disabled={disabled}
          >
            <Heading1 size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="二级标题"
            active={editor.isActive("heading", { level: 2 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            disabled={disabled}
          >
            <Heading2 size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="三级标题"
            active={editor.isActive("heading", { level: 3 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            disabled={disabled}
          >
            <Heading3 size={16} />
          </ToolbarButton>
        </div>

        <div className="editor-toolbar__group">
          <ToolbarButton
            label="加粗"
            active={editor.isActive("bold")}
            onClick={() => editor.chain().focus().toggleBold().run()}
            disabled={disabled}
          >
            <Bold size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="斜体"
            active={editor.isActive("italic")}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            disabled={disabled}
          >
            <Italic size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="行内代码"
            active={editor.isActive("code")}
            onClick={() => editor.chain().focus().toggleCode().run()}
            disabled={disabled}
          >
            <Code2 size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="代码块"
            active={editor.isActive("codeBlock")}
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
            disabled={disabled}
          >
            <FileCode2 size={16} />
          </ToolbarButton>
        </div>

        <div className="editor-toolbar__group">
          <ToolbarButton
            label="无序列表"
            active={editor.isActive("bulletList")}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            disabled={disabled}
          >
            <List size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="有序列表"
            active={editor.isActive("orderedList")}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            disabled={disabled}
          >
            <ListOrdered size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="任务列表"
            active={editor.isActive("taskList")}
            onClick={() => editor.chain().focus().toggleTaskList().run()}
            disabled={disabled}
          >
            <ListTodo size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="引用"
            active={editor.isActive("blockquote")}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            disabled={disabled}
          >
            <Quote size={16} />
          </ToolbarButton>
        </div>

        <div className="editor-toolbar__group">
          <ToolbarButton
            label="插入链接"
            active={editor.isActive("link")}
            onClick={handleSetLink}
            disabled={disabled}
          >
            <Link2 size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="移除链接"
            onClick={() => editor.chain().focus().unsetLink().run()}
            disabled={disabled || !editor.isActive("link")}
          >
            <Link2Off size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="分割线"
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
            disabled={disabled}
          >
            <Minus size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="上传图片"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || isUploadingImage}
          >
            <ImageUp size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="上传附件"
            onClick={() => attachmentInputRef.current?.click()}
            disabled={disabled || isUploadingFile}
          >
            <Paperclip size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="折叠块"
            onClick={handleInsertDetails}
            disabled={disabled}
          >
            <UnfoldVertical size={16} />
          </ToolbarButton>
        </div>

        <div className="editor-toolbar__group">
          <ToolbarButton
            label="插入表格"
            active={editor.isActive("table")}
            onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
            disabled={disabled}
          >
            <Table2 size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="新增行"
            onClick={() => editor.chain().focus().addRowAfter().run()}
            disabled={disabled || !editor.can().chain().focus().addRowAfter().run()}
          >
            <Rows3 size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="新增列"
            onClick={() => editor.chain().focus().addColumnAfter().run()}
            disabled={disabled || !editor.can().chain().focus().addColumnAfter().run()}
          >
            <Columns3 size={16} />
          </ToolbarButton>
          <ToolbarButton
            label="删除表格"
            onClick={() => editor.chain().focus().deleteTable().run()}
            disabled={disabled || !editor.isActive("table")}
          >
            <Table2 size={16} />
          </ToolbarButton>
        </div>
      </div>

      {uploadMessage ? (
        <div className="form-message form-message--error" role="alert">
          {uploadMessage}
        </div>
      ) : null}

      <input
        ref={fileInputRef}
        className="editor-file-input"
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        onChange={(event) => void handleImageSelection(event)}
      />
      <input
        ref={attachmentInputRef}
        className="editor-file-input"
        type="file"
        accept=".txt,.md,.csv,.json,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip"
        multiple
        onChange={(event) => void handleAttachmentSelection(event)}
      />

      <div
        className="editor-content"
        onClickCapture={(event) => {
          const link = findAnchorFromEventTarget(event.target);
          if (!link) {
            return;
          }

          if (confirmAndDownloadAttachment(link) || isAttachmentLink(link)) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
