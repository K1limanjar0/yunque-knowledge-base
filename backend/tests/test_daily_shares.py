from fastapi.testclient import TestClient


def auth_headers(client: TestClient, username: str = "admin", password: str = "admin123") -> dict[str, str]:
    response = client.post("/api/auth/login", json={"username": username, "password": password})
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def register_headers(client: TestClient, username: str, display_name: str) -> dict[str, str]:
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


def test_daily_share_crud_and_interaction_counts(client: TestClient) -> None:
    author = register_headers(client, "share-author", "分享作者")
    reader = register_headers(client, "share-reader", "分享读者")

    created = client.post(
        "/api/daily-shares",
        headers=author,
        json={"content": "今天完成了一次复盘", "mood": "专注"},
    )
    assert created.status_code == 200
    share = created.json()
    assert share["content"] == "今天完成了一次复盘"
    assert share["mood"] == "专注"
    assert share["author_name"] == "分享作者"
    assert share["like_count"] == 0
    assert share["comment_count"] == 0
    assert share["liked_by_me"] is False

    like = client.put(
        f"/api/interactions/daily_share/{share['id']}/like",
        headers=reader,
        json={"liked": True},
    )
    comment = client.post(
        f"/api/interactions/daily_share/{share['id']}/comments",
        headers=reader,
        json={"body": "继续保持"},
    )
    listed = client.get("/api/daily-shares", headers=reader)
    updated = client.patch(
        f"/api/daily-shares/{share['id']}",
        headers=author,
        json={"content": "今天完成了一次复盘和整理", "mood": "稳定"},
    )
    reader_cannot_update = client.patch(
        f"/api/daily-shares/{share['id']}",
        headers=reader,
        json={"content": "越权修改"},
    )
    deleted = client.delete(f"/api/daily-shares/{share['id']}", headers=author)
    after_delete = client.get("/api/daily-shares", headers=reader)

    assert like.status_code == 200
    assert comment.status_code == 200
    assert listed.status_code == 200
    assert listed.json()[0]["id"] == share["id"]
    assert listed.json()[0]["like_count"] == 1
    assert listed.json()[0]["comment_count"] == 1
    assert listed.json()[0]["liked_by_me"] is True
    assert updated.status_code == 200
    assert updated.json()["content"] == "今天完成了一次复盘和整理"
    assert updated.json()["mood"] == "稳定"
    assert reader_cannot_update.status_code == 403
    assert deleted.status_code == 204
    assert after_delete.json() == []


def test_admin_can_delete_any_daily_share(client: TestClient) -> None:
    author = register_headers(client, "admin-delete-author", "被删作者")
    admin = auth_headers(client)
    share = client.post(
        "/api/daily-shares",
        headers=author,
        json={"content": "需要管理员处理", "mood": "记录"},
    ).json()

    deleted = client.delete(f"/api/daily-shares/{share['id']}", headers=admin)
    listed = client.get("/api/daily-shares", headers=author)

    assert deleted.status_code == 204
    assert listed.json() == []


def test_daily_shares_require_login(client: TestClient) -> None:
    response = client.get("/api/daily-shares")

    assert response.status_code == 401
