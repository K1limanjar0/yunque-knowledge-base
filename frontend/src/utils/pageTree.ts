import type { Page, PageTreeNode } from "../api/types";

export function buildPageTree(pages: Page[]): PageTreeNode[] {
  const nodes = new Map<number, PageTreeNode>();
  for (const page of pages) {
    nodes.set(page.id, { ...page, children: [] });
  }

  const roots: PageTreeNode[] = [];
  const sortedPages = [...pages].sort((left, right) => left.sort_order - right.sort_order || left.id - right.id);
  for (const page of sortedPages) {
    const node = nodes.get(page.id);
    if (!node) {
      continue;
    }

    if (page.parent_note_id !== null && nodes.has(page.parent_note_id)) {
      nodes.get(page.parent_note_id)?.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

export function flattenPageTree(tree: PageTreeNode[]): PageTreeNode[] {
  const pages: PageTreeNode[] = [];
  for (const page of tree) {
    pages.push(page, ...flattenPageTree(page.children));
  }
  return pages;
}

export function findPagePath(tree: PageTreeNode[], pageId: number): PageTreeNode[] {
  for (const page of tree) {
    if (page.id === pageId) {
      return [page];
    }

    const childPath = findPagePath(page.children, pageId);
    if (childPath.length > 0) {
      return [page, ...childPath];
    }
  }

  return [];
}

export function isDescendantPage(
  tree: PageTreeNode[],
  pageId: number,
  possibleDescendantId: number,
): boolean {
  if (pageId === possibleDescendantId) {
    return false;
  }

  const path = findPagePath(tree, possibleDescendantId);
  return path.some((page) => page.id === pageId);
}
