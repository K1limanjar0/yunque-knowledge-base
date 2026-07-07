from pathlib import Path


def test_bcrypt_is_pinned_to_passlib_compatible_version() -> None:
    requirements = (Path(__file__).resolve().parents[1] / "requirements.txt").read_text(
        encoding="utf-8"
    )

    assert "bcrypt==4.0.1" in requirements
