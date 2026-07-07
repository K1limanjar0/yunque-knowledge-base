from fastapi.testclient import TestClient


def auth_headers(client: TestClient, username: str = "admin", password: str = "admin123") -> dict[str, str]:
    response = client.post("/api/auth/login", json={"username": username, "password": password})
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def create_member(client: TestClient, username: str, display_name: str) -> dict[str, str]:
    response = client.post(
        "/api/auth/register",
        json={
            "username": username,
            "display_name": display_name,
            "password": "secret123",
        },
    )
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def create_page(client: TestClient, headers: dict[str, str], title: str = "互动页面") -> dict[str, object]:
    kb = client.post("/api/knowledge-bases", headers=headers, json={"name": f"{title}知识库"}).json()
    response = client.post(
        "/api/pages",
        headers=headers,
        json={"knowledge_base_id": kb["id"], "title": title},
    )
    assert response.status_code == 200
    return response.json()


def test_like_toggle_is_idempotent_per_user(client: TestClient) -> None:
    headers = auth_headers(client)
    page = create_page(client, headers)

    first = client.put(
        f"/api/interactions/page/{page['id']}/like",
        headers=headers,
        json={"liked": True},
    )
    second = client.put(
        f"/api/interactions/page/{page['id']}/like",
        headers=headers,
        json={"liked": True},
    )
    summary = client.get(f"/api/interactions/page/{page['id']}", headers=headers)
    removed = client.put(
        f"/api/interactions/page/{page['id']}/like",
        headers=headers,
        json={"liked": False},
    )

    assert first.status_code == 200
    assert second.status_code == 200
    assert summary.status_code == 200
    assert summary.json()["like_count"] == 1
    assert summary.json()["liked_by_me"] is True
    assert removed.status_code == 200
    assert removed.json()["like_count"] == 0
    assert removed.json()["liked_by_me"] is False


def test_comments_include_author_profile(client: TestClient) -> None:
    admin = auth_headers(client)
    member = create_member(client, "comment-member", "评论成员")
    page = create_page(client, admin, "评论页面")

    response = client.post(
        f"/api/interactions/page/{page['id']}/comments",
        headers=member,
        json={"body": "写得很好"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["comment_count"] == 1
    assert data["like_count"] == 0
    assert data["comments"][0]["body"] == "写得很好"
    assert data["comments"][0]["author_name"] == "评论成员"
    assert data["comments"][0]["author_avatar_url"] is None


def test_interactions_reject_missing_and_archived_targets(client: TestClient) -> None:
    headers = auth_headers(client)
    page = create_page(client, headers, "归档互动页面")

    missing = client.get("/api/interactions/page/999999", headers=headers)
    archived = client.post(
        f"/api/pages/{page['id']}/archive",
        headers=headers,
        json={"version": page["version"]},
    )
    archived_like = client.put(
        f"/api/interactions/page/{page['id']}/like",
        headers=headers,
        json={"liked": True},
    )

    assert missing.status_code == 404
    assert archived.status_code == 200
    assert archived_like.status_code == 404


def test_sports_checkin_target_can_receive_interactions(client: TestClient) -> None:
    headers = auth_headers(client)
    created = client.post(
        "/api/sports-checkins",
        headers=headers,
        json={
            "member_name": "运动成员",
            "sport_type": "running",
            "checkin_date": "2026-07-07",
            "duration_minutes": 30,
            "distance_km": 5,
            "note": "晨跑",
        },
    ).json()

    liked = client.put(
        f"/api/interactions/sports_checkin/{created['id']}/like",
        headers=headers,
        json={"liked": True},
    )

    assert liked.status_code == 200
    assert liked.json()["target_type"] == "sports_checkin"
    assert liked.json()["like_count"] == 1

    cleanup = client.delete(f"/api/sports-checkins/{created['id']}", headers=headers)
    assert cleanup.status_code == 204
