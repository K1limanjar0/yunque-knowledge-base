from fastapi.testclient import TestClient


def auth_headers(client: TestClient) -> dict[str, str]:
    response = client.post("/api/auth/login", json={"username": "admin", "password": "admin123"})
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def create_page(client: TestClient, headers: dict[str, str], title: str) -> dict[str, object]:
    kb = client.post("/api/knowledge-bases", headers=headers, json={"name": f"{title}知识库"}).json()
    response = client.post(
        "/api/pages",
        headers=headers,
        json={"knowledge_base_id": kb["id"], "title": title},
    )
    assert response.status_code == 200
    return response.json()


def set_page_views(client: TestClient, headers: dict[str, str], page_id: int, times: int) -> None:
    for _ in range(times):
        response = client.get(f"/api/pages/{page_id}", headers=headers)
        assert response.status_code == 200


def test_dashboard_ranks_pages_by_views_and_likes(client: TestClient) -> None:
    headers = auth_headers(client)
    most_viewed = create_page(client, headers, "浏览冠军")
    most_liked = create_page(client, headers, "点赞冠军")
    quiet = create_page(client, headers, "普通页面")

    set_page_views(client, headers, most_viewed["id"], 3)
    set_page_views(client, headers, most_liked["id"], 1)
    client.put(
        f"/api/interactions/page/{most_liked['id']}/like",
        headers=headers,
        json={"liked": True},
    )

    response = client.get("/api/dashboard", headers=headers)

    assert response.status_code == 200
    data = response.json()
    assert data["top_by_views"][0]["page_id"] == most_viewed["id"]
    assert data["top_by_views"][0]["view_count"] == 3
    assert data["top_by_likes"][0]["page_id"] == most_liked["id"]
    assert data["top_by_likes"][0]["like_count"] == 1
    assert data["top_by_likes"][0]["comment_count"] == 0
    assert quiet["id"] in {item["page_id"] for item in data["top_by_views"]}


def test_dashboard_excludes_archived_pages(client: TestClient) -> None:
    headers = auth_headers(client)
    active = create_page(client, headers, "可见页面")
    archived = create_page(client, headers, "归档页面")
    client.get(f"/api/pages/{active['id']}", headers=headers)
    client.get(f"/api/pages/{archived['id']}", headers=headers)
    client.post(
        f"/api/pages/{archived['id']}/archive",
        headers=headers,
        json={"version": archived["version"]},
    )

    response = client.get("/api/dashboard", headers=headers)

    assert response.status_code == 200
    page_ids = {item["page_id"] for item in response.json()["top_by_views"]}
    assert active["id"] in page_ids
    assert archived["id"] not in page_ids
