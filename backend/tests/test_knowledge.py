from fastapi.testclient import TestClient


def headers(client: TestClient) -> dict[str, str]:
    response = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "admin123"},
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_create_kb_group_and_note(client: TestClient) -> None:
    auth = headers(client)
    kb = client.post(
        "/api/knowledge-bases",
        headers=auth,
        json={"name": "研发", "description": "研发知识"},
    ).json()
    group = client.post(
        "/api/groups",
        headers=auth,
        json={"knowledge_base_id": kb["id"], "name": "后端"},
    ).json()
    note = client.post(
        "/api/notes",
        headers=auth,
        json={
            "knowledge_base_id": kb["id"],
            "group_id": group["id"],
            "title": "FastAPI 入门",
            "content_json": {
                "type": "doc",
                "content": [
                    {
                        "type": "paragraph",
                        "content": [{"type": "text", "text": "hello"}],
                    }
                ],
            },
        },
    )
    assert note.status_code == 200
    assert note.json()["title"] == "FastAPI 入门"
    assert note.json()["content_text"] == "hello"
    assert note.json()["version"] == 1


def test_note_update_version_conflict(client: TestClient) -> None:
    auth = headers(client)
    kb = client.post("/api/knowledge-bases", headers=auth, json={"name": "产品"}).json()
    group = client.post(
        "/api/groups",
        headers=auth,
        json={"knowledge_base_id": kb["id"], "name": "需求"},
    ).json()
    note = client.post(
        "/api/notes",
        headers=auth,
        json={
            "knowledge_base_id": kb["id"],
            "group_id": group["id"],
            "title": "PRD",
            "content_json": {"type": "doc"},
        },
    ).json()
    first = client.patch(
        f"/api/notes/{note['id']}",
        headers=auth,
        json={"title": "PRD v2", "content_json": {"type": "doc"}, "version": 1},
    )
    stale = client.patch(
        f"/api/notes/{note['id']}",
        headers=auth,
        json={"title": "PRD v3", "content_json": {"type": "doc"}, "version": 1},
    )
    assert first.status_code == 200
    assert first.json()["version"] == 2
    assert stale.status_code == 409


def test_note_title_update_does_not_overwrite_content(client: TestClient) -> None:
    auth = headers(client)
    kb = client.post("/api/knowledge-bases", headers=auth, json={"name": "文档"}).json()
    group = client.post(
        "/api/groups",
        headers=auth,
        json={"knowledge_base_id": kb["id"], "name": "默认"},
    ).json()
    content = {
        "type": "doc",
        "content": [{"type": "paragraph", "content": [{"type": "text", "text": "draft body"}]}],
    }
    note = client.post(
        "/api/notes",
        headers=auth,
        json={
            "knowledge_base_id": kb["id"],
            "group_id": group["id"],
            "title": "旧标题",
            "content_json": content,
        },
    ).json()

    updated = client.patch(
        f"/api/notes/{note['id']}/title",
        headers=auth,
        json={"title": "新标题", "version": 1},
    )
    stale = client.patch(
        f"/api/notes/{note['id']}/title",
        headers=auth,
        json={"title": "过期标题", "version": 1},
    )

    assert updated.status_code == 200
    assert updated.json()["title"] == "新标题"
    assert updated.json()["content_json"] == content
    assert updated.json()["content_text"] == "draft body"
    assert updated.json()["version"] == 2
    assert stale.status_code == 409


def test_note_search_by_title(client: TestClient) -> None:
    auth = headers(client)
    kb = client.post("/api/knowledge-bases", headers=auth, json={"name": "运营"}).json()
    group = client.post(
        "/api/groups",
        headers=auth,
        json={"knowledge_base_id": kb["id"], "name": "活动"},
    ).json()
    client.post(
        "/api/notes",
        headers=auth,
        json={
            "knowledge_base_id": kb["id"],
            "group_id": group["id"],
            "title": "七月活动",
            "content_json": {"type": "doc"},
        },
    )
    response = client.get(
        f"/api/notes?knowledge_base_id={kb['id']}&keyword=七月",
        headers=auth,
    )
    assert response.status_code == 200
    assert response.json()[0]["title"] == "七月活动"


def test_move_and_soft_delete_note(client: TestClient) -> None:
    auth = headers(client)
    kb = client.post("/api/knowledge-bases", headers=auth, json={"name": "工程"}).json()
    source_group = client.post(
        "/api/groups",
        headers=auth,
        json={"knowledge_base_id": kb["id"], "name": "源分组"},
    ).json()
    target_group = client.post(
        "/api/groups",
        headers=auth,
        json={"knowledge_base_id": kb["id"], "name": "目标分组"},
    ).json()
    note = client.post(
        "/api/notes",
        headers=auth,
        json={
            "knowledge_base_id": kb["id"],
            "group_id": source_group["id"],
            "title": "待移动",
            "content_json": {"type": "doc"},
        },
    ).json()

    moved = client.post(
        f"/api/notes/{note['id']}/move",
        headers=auth,
        json={"group_id": target_group["id"], "version": 1},
    )
    deleted = client.delete(f"/api/notes/{note['id']}", headers=auth)
    listed = client.get(f"/api/notes?knowledge_base_id={kb['id']}", headers=auth)
    fetched = client.get(f"/api/notes/{note['id']}", headers=auth)

    assert moved.status_code == 200
    assert moved.json()["group_id"] == target_group["id"]
    assert deleted.status_code == 204
    assert listed.status_code == 200
    assert listed.json() == []
    assert fetched.status_code == 404


def test_note_move_version_conflict(client: TestClient) -> None:
    auth = headers(client)
    kb = client.post("/api/knowledge-bases", headers=auth, json={"name": "协作"}).json()
    source_group = client.post(
        "/api/groups",
        headers=auth,
        json={"knowledge_base_id": kb["id"], "name": "源分组"},
    ).json()
    target_group = client.post(
        "/api/groups",
        headers=auth,
        json={"knowledge_base_id": kb["id"], "name": "目标分组"},
    ).json()
    note = client.post(
        "/api/notes",
        headers=auth,
        json={
            "knowledge_base_id": kb["id"],
            "group_id": source_group["id"],
            "title": "版本测试",
            "content_json": {"type": "doc"},
        },
    ).json()

    moved = client.post(
        f"/api/notes/{note['id']}/move",
        headers=auth,
        json={"group_id": target_group["id"], "version": 1},
    )
    stale = client.post(
        f"/api/notes/{note['id']}/move",
        headers=auth,
        json={"group_id": source_group["id"], "version": 1},
    )

    assert moved.status_code == 200
    assert moved.json()["group_id"] == target_group["id"]
    assert moved.json()["version"] == 2
    assert stale.status_code == 409


def test_delete_group_keeps_parent_row_and_hides_notes(client: TestClient) -> None:
    from sqlmodel import Session

    from app.database import engine
    from app.models import Group, Note

    auth = headers(client)
    kb = client.post("/api/knowledge-bases", headers=auth, json={"name": "分组删除"}).json()
    group = client.post(
        "/api/groups",
        headers=auth,
        json={"knowledge_base_id": kb["id"], "name": "待删分组"},
    ).json()
    note = client.post(
        "/api/notes",
        headers=auth,
        json={
            "knowledge_base_id": kb["id"],
            "group_id": group["id"],
            "title": "随分组删除",
            "content_json": {"type": "doc"},
        },
    ).json()

    deleted = client.delete(f"/api/groups/{group['id']}", headers=auth)
    listed = client.get(f"/api/notes?knowledge_base_id={kb['id']}", headers=auth)

    with Session(engine) as session:
        group_row = session.get(Group, group["id"])
        note_row = session.get(Note, note["id"])

    assert deleted.status_code == 204
    assert listed.status_code == 200
    assert listed.json() == []
    assert group_row is not None
    assert note_row is not None
    assert note_row.deleted_at is not None
    assert note_row.group_id == group["id"]


def test_delete_knowledge_base_keeps_parent_rows_and_hides_notes(client: TestClient) -> None:
    from sqlmodel import Session

    from app.database import engine
    from app.models import Group, KnowledgeBase, Note

    auth = headers(client)
    kb = client.post("/api/knowledge-bases", headers=auth, json={"name": "知识库删除"}).json()
    group = client.post(
        "/api/groups",
        headers=auth,
        json={"knowledge_base_id": kb["id"], "name": "待删分组"},
    ).json()
    note = client.post(
        "/api/notes",
        headers=auth,
        json={
            "knowledge_base_id": kb["id"],
            "group_id": group["id"],
            "title": "随知识库删除",
            "content_json": {"type": "doc"},
        },
    ).json()

    deleted = client.delete(f"/api/knowledge-bases/{kb['id']}", headers=auth)
    listed = client.get(f"/api/notes?knowledge_base_id={kb['id']}", headers=auth)

    with Session(engine) as session:
        kb_row = session.get(KnowledgeBase, kb["id"])
        group_row = session.get(Group, group["id"])
        note_row = session.get(Note, note["id"])

    assert deleted.status_code == 204
    assert listed.status_code == 200
    assert listed.json() == []
    assert kb_row is not None
    assert group_row is not None
    assert note_row is not None
    assert note_row.deleted_at is not None
    assert note_row.knowledge_base_id == kb["id"]
    assert note_row.group_id == group["id"]


def test_archive_knowledge_base_hides_from_default_list_and_can_restore(client: TestClient) -> None:
    auth = headers(client)
    kb = client.post(
        "/api/knowledge-bases",
        headers=auth,
        json={"name": "待归档", "description": "阶段资料"},
    ).json()

    archived = client.post(f"/api/knowledge-bases/{kb['id']}/archive", headers=auth)
    visible = client.get("/api/knowledge-bases", headers=auth)
    archived_list = client.get("/api/knowledge-bases/archived", headers=auth)

    assert archived.status_code == 200
    assert archived.json()["archived_at"] is not None
    assert all(item["id"] != kb["id"] for item in visible.json())
    assert [item["id"] for item in archived_list.json()] == [kb["id"]]

    restored = client.post(f"/api/knowledge-bases/{kb['id']}/restore", headers=auth)
    visible_after_restore = client.get("/api/knowledge-bases", headers=auth)
    archived_after_restore = client.get("/api/knowledge-bases/archived", headers=auth)

    assert restored.status_code == 200
    assert restored.json()["archived_at"] is None
    assert kb["id"] in {item["id"] for item in visible_after_restore.json()}
    assert archived_after_restore.json() == []
