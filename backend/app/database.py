from collections.abc import Generator

from sqlalchemy import inspect, text
from sqlmodel import Session, SQLModel, create_engine

from app.config import get_settings


def get_engine():
    settings = get_settings()
    return create_engine(
        settings.database_url,
        connect_args={"check_same_thread": False},
    )


engine = get_engine()


def ensure_note_tree_columns() -> None:
    inspector = inspect(engine)
    if "note" not in inspector.get_table_names():
        return

    existing = {column["name"] for column in inspector.get_columns("note")}
    migrations = {
        "parent_note_id": "ALTER TABLE note ADD COLUMN parent_note_id INTEGER",
        "sort_order": "ALTER TABLE note ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0",
        "is_pinned": "ALTER TABLE note ADD COLUMN is_pinned BOOLEAN NOT NULL DEFAULT 0",
        "icon": "ALTER TABLE note ADD COLUMN icon VARCHAR(32)",
        "cover_url": "ALTER TABLE note ADD COLUMN cover_url VARCHAR(500)",
        "archived_at": "ALTER TABLE note ADD COLUMN archived_at DATETIME",
        "source_group_id": "ALTER TABLE note ADD COLUMN source_group_id INTEGER",
    }

    with engine.begin() as connection:
        for column_name, statement in migrations.items():
            if column_name not in existing:
                connection.execute(text(statement))


def ensure_knowledge_base_archive_column() -> None:
    inspector = inspect(engine)
    if "knowledgebase" not in inspector.get_table_names():
        return

    existing = {column["name"] for column in inspector.get_columns("knowledgebase")}
    if "archived_at" in existing:
        return

    with engine.begin() as connection:
        connection.execute(text("ALTER TABLE knowledgebase ADD COLUMN archived_at DATETIME"))


def ensure_attachment_original_filename_column() -> None:
    inspector = inspect(engine)
    if "attachment" not in inspector.get_table_names():
        return

    existing = {column["name"] for column in inspector.get_columns("attachment")}
    if "original_filename" in existing:
        return

    with engine.begin() as connection:
        connection.execute(text("ALTER TABLE attachment ADD COLUMN original_filename VARCHAR(255)"))


def ensure_user_profile_columns() -> None:
    inspector = inspect(engine)
    if "user" not in inspector.get_table_names():
        return

    existing = {column["name"] for column in inspector.get_columns("user")}
    if "avatar_url" in existing:
        return

    with engine.begin() as connection:
        connection.execute(text("ALTER TABLE user ADD COLUMN avatar_url VARCHAR(500)"))


def ensure_note_engagement_columns() -> None:
    inspector = inspect(engine)
    if "note" not in inspector.get_table_names():
        return

    existing = {column["name"] for column in inspector.get_columns("note")}
    if "view_count" in existing:
        return

    with engine.begin() as connection:
        connection.execute(text("ALTER TABLE note ADD COLUMN view_count INTEGER NOT NULL DEFAULT 0"))


def init_db() -> None:
    SQLModel.metadata.create_all(engine)
    ensure_user_profile_columns()
    ensure_knowledge_base_archive_column()
    ensure_note_tree_columns()
    ensure_note_engagement_columns()
    ensure_attachment_original_filename_column()


def get_session() -> Generator[Session, None, None]:
    with Session(engine) as session:
        yield session
