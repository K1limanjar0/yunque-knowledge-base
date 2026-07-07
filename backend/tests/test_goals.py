from fastapi.testclient import TestClient


def auth_headers(client: TestClient) -> dict[str, str]:
    response = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "admin123"},
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_goal_crud_lifecycle(client: TestClient) -> None:
    headers = auth_headers(client)

    assert client.get("/api/goals", headers=headers).json() == []

    created = client.post(
        "/api/goals",
        headers=headers,
        json={
            "title": "完成知识库升级",
            "owner_name": "产品组",
            "item_type": "goal",
            "status": "not_started",
            "start_date": "2026-07-06",
            "due_date": "2026-07-31",
            "description": "补齐归档、附件和目标规划",
        },
    )

    assert created.status_code == 200
    goal = created.json()
    assert goal["title"] == "完成知识库升级"
    assert goal["status"] == "not_started"

    listed = client.get("/api/goals", headers=headers)

    assert listed.status_code == 200
    assert [item["id"] for item in listed.json()] == [goal["id"]]

    updated = client.patch(
        f"/api/goals/{goal['id']}",
        headers=headers,
        json={
            "status": "in_progress",
            "description": "已经开始开发",
        },
    )

    assert updated.status_code == 200
    assert updated.json()["status"] == "in_progress"
    assert updated.json()["description"] == "已经开始开发"

    deleted = client.delete(f"/api/goals/{goal['id']}", headers=headers)
    listed_after_delete = client.get("/api/goals", headers=headers)

    assert deleted.status_code == 204
    assert listed_after_delete.json() == []


def test_goals_require_login(client: TestClient) -> None:
    response = client.get("/api/goals")

    assert response.status_code == 401
