from functools import lru_cache
import secrets
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    data_dir: Path = BACKEND_DIR / "data"
    secret_key: str = "change-me-in-production"
    access_token_expire_minutes: int = 60 * 24
    upload_max_bytes: int = 10 * 1024 * 1024

    model_config = SettingsConfigDict(env_prefix="YUNQUE_", env_file=BACKEND_DIR / ".env")

    @property
    def database_url(self) -> str:
        return f"sqlite:///{self.data_dir / 'app.db'}"

    @property
    def upload_dir(self) -> Path:
        return self.data_dir / "uploads" / "images"

    @property
    def file_upload_dir(self) -> Path:
        return self.data_dir / "uploads" / "files"


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    if settings.secret_key == "change-me-in-production":
        settings.secret_key = secrets.token_urlsafe(32)
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    settings.file_upload_dir.mkdir(parents=True, exist_ok=True)
    return settings
