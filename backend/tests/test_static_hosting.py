from fastapi.testclient import TestClient


def test_root_serves_frontend_index_when_dist_exists(client: TestClient) -> None:
    response = client.get("/")

    assert response.status_code == 200
    assert "text/html" in response.headers["content-type"]
    assert '<div id="root"></div>' in response.text


def test_spa_route_falls_back_to_frontend_index(client: TestClient) -> None:
    response = client.get("/workspace/notes")

    assert response.status_code == 200
    assert "text/html" in response.headers["content-type"]
    assert '<div id="root"></div>' in response.text


def test_api_routes_remain_available_with_static_hosting(client: TestClient) -> None:
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
