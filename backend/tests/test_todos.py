from fastapi.testclient import TestClient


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


def test_todo_crud_is_scoped_to_current_user(client: TestClient) -> None:
    alice = register_headers(client, "todo-alice", "Todo Alice")
    bob = register_headers(client, "todo-bob", "Todo Bob")

    created = client.post(
        "/api/todos",
        headers=alice,
        json={"title": "准备周报", "due_date": "2026-07-09"},
    )
    bob_created = client.post(
        "/api/todos",
        headers=bob,
        json={"title": "整理资料", "due_date": None},
    )

    assert created.status_code == 200
    assert bob_created.status_code == 200
    todo = created.json()
    assert todo["title"] == "准备周报"
    assert todo["is_completed"] is False

    updated = client.patch(
        f"/api/todos/{todo['id']}",
        headers=alice,
        json={"title": "准备周报 v2", "is_completed": True, "due_date": "2026-07-10"},
    )
    bob_cannot_update = client.patch(
        f"/api/todos/{todo['id']}",
        headers=bob,
        json={"title": "越权修改"},
    )
    alice_list = client.get("/api/todos", headers=alice)
    bob_list = client.get("/api/todos", headers=bob)
    deleted = client.delete(f"/api/todos/{todo['id']}", headers=alice)
    after_delete = client.get("/api/todos", headers=alice)

    assert updated.status_code == 200
    assert updated.json()["title"] == "准备周报 v2"
    assert updated.json()["is_completed"] is True
    assert updated.json()["due_date"] == "2026-07-10"
    assert bob_cannot_update.status_code == 404
    assert [item["id"] for item in alice_list.json()] == [todo["id"]]
    assert [item["id"] for item in bob_list.json()] == [bob_created.json()["id"]]
    assert deleted.status_code == 204
    assert after_delete.json() == []


def test_todos_require_login(client: TestClient) -> None:
    response = client.get("/api/todos")

    assert response.status_code == 401
