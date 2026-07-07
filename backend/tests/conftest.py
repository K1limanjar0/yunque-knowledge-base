import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("YUNQUE_DATA_DIR", str(tmp_path / "data"))
    monkeypatch.setenv("YUNQUE_SECRET_KEY", "test-secret")
    from app.main import create_app

    app = create_app()
    with TestClient(app) as test_client:
        yield test_client
