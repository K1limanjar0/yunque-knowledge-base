from sqlalchemy import inspect
from fastapi.testclient import TestClient


def auth_headers(client: TestClient) -> dict[str, str]:
    response = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "admin123"},
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_note_table_has_page_tree_columns(client: TestClient) -> None:
    from app.database import engine

    columns = {column["name"] for column in inspect(engine).get_columns("note")}

    assert {
        "parent_note_id",
        "sort_order",
        "is_pinned",
        "icon",
        "cover_url",
        "archived_at",
        "source_group_id",
    }.issubset(columns)


def test_page_tree_endpoint_returns_group_pages_and_child_notes(client: TestClient) -> None:
    headers = auth_headers(client)
    kb = client.post("/api/knowledge-bases", headers=headers, json={"name": "产品"}).json()
    group = client.post(
        "/api/groups",
        headers=headers,
        json={"knowledge_base_id": kb["id"], "name": "需求"},
    ).json()
    note = client.post(
        "/api/notes",
        headers=headers,
        json={
            "knowledge_base_id": kb["id"],
            "group_id": group["id"],
            "title": "PRD",
            "content_json": {"type": "doc"},
        },
    ).json()

    response = client.get(f"/api/pages/tree?knowledge_base_id={kb['id']}", headers=headers)

    assert response.status_code == 200
    tree = response.json()
    assert tree[0]["title"] == "需求"
    assert tree[0]["source_group_id"] == group["id"]
    assert tree[0]["children"][0]["id"] == note["id"]
    assert tree[0]["children"][0]["title"] == "PRD"


def test_create_root_page_and_child_page(client: TestClient) -> None:
    headers = auth_headers(client)
    kb = client.post("/api/knowledge-bases", headers=headers, json={"name": "研发"}).json()

    root = client.post(
        "/api/pages",
        headers=headers,
        json={"knowledge_base_id": kb["id"], "title": "后端"},
    )
    child = client.post(
        "/api/pages",
        headers=headers,
        json={
            "knowledge_base_id": kb["id"],
            "parent_note_id": root.json()["id"],
            "title": "FastAPI",
        },
    )

    assert root.status_code == 200
    assert root.json()["parent_note_id"] is None
    assert child.status_code == 200
    assert child.json()["parent_note_id"] == root.json()["id"]


def test_get_page_increments_view_count(client: TestClient) -> None:
    headers = auth_headers(client)
    kb = client.post("/api/knowledge-bases", headers=headers, json={"name": "浏览测试"}).json()
    page = client.post(
        "/api/pages",
        headers=headers,
        json={"knowledge_base_id": kb["id"], "title": "浏览计数页面"},
    ).json()

    first = client.get(f"/api/pages/{page['id']}", headers=headers)
    second = client.get(f"/api/pages/{page['id']}", headers=headers)

    assert first.status_code == 200
    assert first.json()["view_count"] == 1
    assert second.status_code == 200
    assert second.json()["view_count"] == 2


def test_move_page_rejects_descendant_target(client: TestClient) -> None:
    headers = auth_headers(client)
    kb = client.post("/api/knowledge-bases", headers=headers, json={"name": "研发"}).json()
    root = client.post(
        "/api/pages",
        headers=headers,
        json={"knowledge_base_id": kb["id"], "title": "A"},
    ).json()
    child = client.post(
        "/api/pages",
        headers=headers,
        json={"knowledge_base_id": kb["id"], "parent_note_id": root["id"], "title": "B"},
    ).json()

    response = client.post(
        f"/api/pages/{root['id']}/move",
        headers=headers,
        json={"parent_note_id": child["id"], "sort_order": 0, "version": root["version"]},
    )

    assert response.status_code == 400


def test_archive_page_hides_page_and_children_from_tree(client: TestClient) -> None:
    headers = auth_headers(client)
    kb = client.post("/api/knowledge-bases", headers=headers, json={"name": "研发"}).json()
    root = client.post(
        "/api/pages",
        headers=headers,
        json={"knowledge_base_id": kb["id"], "title": "A"},
    ).json()
    client.post(
        "/api/pages",
        headers=headers,
        json={"knowledge_base_id": kb["id"], "parent_note_id": root["id"], "title": "B"},
    )

    archived = client.post(
        f"/api/pages/{root['id']}/archive",
        headers=headers,
        json={"version": root["version"]},
    )
    tree = client.get(f"/api/pages/tree?knowledge_base_id={kb['id']}", headers=headers)

    assert archived.status_code == 200
    assert tree.status_code == 200
    assert tree.json() == []


def test_restore_archived_page_returns_page_and_children_to_tree(client: TestClient) -> None:
    headers = auth_headers(client)
    kb = client.post("/api/knowledge-bases", headers=headers, json={"name": "研发"}).json()
    root = client.post(
        "/api/pages",
        headers=headers,
        json={"knowledge_base_id": kb["id"], "title": "A"},
    ).json()
    child = client.post(
        "/api/pages",
        headers=headers,
        json={"knowledge_base_id": kb["id"], "parent_note_id": root["id"], "title": "B"},
    ).json()

    archived = client.post(
        f"/api/pages/{root['id']}/archive",
        headers=headers,
        json={"version": root["version"]},
    )
    archived_pages = client.get(f"/api/pages/archived?knowledge_base_id={kb['id']}", headers=headers)
    restored = client.post(f"/api/pages/{root['id']}/restore", headers=headers)
    tree = client.get(f"/api/pages/tree?knowledge_base_id={kb['id']}", headers=headers)

    assert archived.status_code == 200
    assert archived_pages.status_code == 200
    assert {page["id"] for page in archived_pages.json()} == {root["id"], child["id"]}
    assert restored.status_code == 200
    assert restored.json()["archived_at"] is None
    assert tree.status_code == 200
    assert tree.json()[0]["id"] == root["id"]
    assert tree.json()[0]["children"][0]["id"] == child["id"]
