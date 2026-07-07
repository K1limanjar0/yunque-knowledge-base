import { mergeAttributes, Node } from "@tiptap/core";
import type { Extensions } from "@tiptap/react";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Table from "@tiptap/extension-table";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import TableRow from "@tiptap/extension-table-row";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import StarterKit from "@tiptap/starter-kit";

const DetailsBlock = Node.create({
  name: "detailsBlock",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      summary: {
        default: "折叠内容",
      },
      open: {
        default: false,
        parseHTML: (element) => element.hasAttribute("open"),
        renderHTML: (attributes) => (attributes.open ? { open: "" } : {}),
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "details[data-yunque-details]",
      },
    ];
  },

  renderHTML({ HTMLAttributes, node }) {
    return [
      "details",
      mergeAttributes(HTMLAttributes, { "data-yunque-details": "true" }),
      ["summary", node.attrs.summary || "折叠内容"],
      ["div", { class: "details-block__content" }, 0],
    ];
  },
});

export function createEditorExtensions(placeholder: string): Extensions {
  return [
    StarterKit.configure({
      bulletList: {
        keepMarks: true,
      },
      orderedList: {
        keepMarks: true,
      },
    }),
    Link.configure({
      autolink: true,
      openOnClick: false,
      protocols: ["http", "https", "mailto"],
    }),
    Image.configure({
      allowBase64: false,
      inline: false,
    }),
    TaskList,
    TaskItem.configure({
      nested: true,
    }),
    Table.configure({
      resizable: true,
    }),
    TableRow,
    TableHeader,
    TableCell,
    DetailsBlock,
    Placeholder.configure({
      placeholder,
    }),
  ];
}
