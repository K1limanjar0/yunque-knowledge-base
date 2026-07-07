from fastapi.testclient import TestClient


def auth_headers(client: TestClient) -> dict[str, str]:
    response = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "admin123"},
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_upload_png_returns_browser_url(client: TestClient) -> None:
    response = client.post(
        "/api/uploads/images",
        headers=auth_headers(client),
        files={"file": ("image.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["filename"].endswith(".png")
    assert data["url"].startswith("/uploads/images/")
    assert "stored_path" not in data


def test_upload_requires_login(client: TestClient) -> None:
    response = client.post(
        "/api/uploads/images",
        files={"file": ("image.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
    )

    assert response.status_code == 401


def test_uploaded_image_url_serves_bytes(client: TestClient) -> None:
    upload = client.post(
        "/api/uploads/images",
        headers=auth_headers(client),
        files={"file": ("image.webp", b"RIFFfakeWEBP", "image/webp")},
    )

    assert upload.status_code == 200
    response = client.get(upload.json()["url"])

    assert response.status_code == 200
    assert response.content == b"RIFFfakeWEBP"


def test_reject_non_image_upload(client: TestClient) -> None:
    response = client.post(
        "/api/uploads/images",
        headers=auth_headers(client),
        files={"file": ("note.txt", b"hello", "text/plain")},
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Unsupported image type"


def test_reject_image_larger_than_limit(
    client: TestClient,
    monkeypatch,
) -> None:
    from app.config import get_settings

    monkeypatch.setenv("YUNQUE_UPLOAD_MAX_BYTES", "4")
    get_settings.cache_clear()

    response = client.post(
        "/api/uploads/images",
        headers=auth_headers(client),
        files={"file": ("big.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
    )

    assert response.status_code == 413
    assert response.json()["detail"] == "Image too large"
    get_settings.cache_clear()


def test_upload_file_returns_download_url_and_serves_bytes(client: TestClient) -> None:
    headers = auth_headers(client)
    upload = client.post(
        "/api/uploads/files",
        headers=headers,
        files={"file": ("readme.txt", b"hello file", "text/plain")},
    )

    assert upload.status_code == 200
    data = upload.json()
    assert data["filename"].endswith(".txt")
    assert data["original_filename"] == "readme.txt"
    assert data["url"].startswith("/uploads/files/")
    assert data["download_url"] == f"/api/uploads/files/{data['filename']}/download"
    assert data["mime_type"] == "text/plain"
    assert "stored_path" not in data

    response = client.get(data["url"])

    assert response.status_code == 200
    assert response.content == b"hello file"

    download = client.get(data["download_url"], headers=headers)

    assert download.status_code == 200
    assert download.content == b"hello file"
    assert "attachment" in download.headers["content-disposition"]
    assert "readme.txt" in download.headers["content-disposition"]


def test_download_file_requires_login(client: TestClient) -> None:
    upload = client.post(
        "/api/uploads/files",
        headers=auth_headers(client),
        files={"file": ("readme.txt", b"hello file", "text/plain")},
    )

    assert upload.status_code == 200
    response = client.get(upload.json()["download_url"])

    assert response.status_code == 401


def test_upload_file_requires_login(client: TestClient) -> None:
    response = client.post(
        "/api/uploads/files",
        files={"file": ("readme.txt", b"hello file", "text/plain")},
    )

    assert response.status_code == 401


def test_reject_file_larger_than_limit(client: TestClient, monkeypatch) -> None:
    from app.config import get_settings

    monkeypatch.setenv("YUNQUE_UPLOAD_MAX_BYTES", "4")
    get_settings.cache_clear()

    response = client.post(
        "/api/uploads/files",
        headers=auth_headers(client),
        files={"file": ("big.txt", b"hello file", "text/plain")},
    )

    assert response.status_code == 413
    assert response.json()["detail"] == "File too large"
    get_settings.cache_clear()
