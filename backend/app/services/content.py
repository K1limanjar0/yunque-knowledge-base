from typing import Any


def extract_text(content_json: dict[str, Any]) -> str:
    chunks: list[str] = []

    def walk(node: Any) -> None:
        if isinstance(node, dict):
            text = node.get("text")
            if isinstance(text, str):
                chunks.append(text)

            content = node.get("content")
            if isinstance(content, list):
                for child in content:
                    walk(child)
            return

        if isinstance(node, list):
            for child in node:
                walk(child)

    walk(content_json)
    return " ".join(part.strip() for part in chunks if part.strip())
