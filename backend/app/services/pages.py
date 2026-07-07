from datetime import datetime, timezone

from sqlmodel import Session, select

from app.models import Group, Note, User
from app.schemas import PageTreeNode

EMPTY_DOCUMENT = {"type": "doc", "content": []}
COMPAT_GROUP_NAME = "未分组"


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def get_or_create_compat_group(
    session: Session,
    knowledge_base_id: int,
    current_user: User,
) -> Group:
    group = session.exec(
        select(Group).where(
            Group.knowledge_base_id == knowledge_base_id,
            Group.deleted_at.is_(None),
            Group.name == COMPAT_GROUP_NAME,
        )
    ).first()
    if group is not None:
        return group

    now = now_utc()
    group = Group(
        knowledge_base_id=knowledge_base_id,
        name=COMPAT_GROUP_NAME,
        sort_order=0,
        created_by=current_user.id,
        created_at=now,
        updated_at=now,
    )
    session.add(group)
    session.commit()
    session.refresh(group)
    return group


def ensure_page_migration(session: Session, current_user: User) -> None:
    groups = session.exec(
        select(Group).where(
            Group.deleted_at.is_(None),
            Group.name != COMPAT_GROUP_NAME,
        )
    ).all()
    changed = False

    for group in groups:
        existing = session.exec(
            select(Note).where(
                Note.source_group_id == group.id,
                Note.deleted_at.is_(None),
            )
        ).first()
        if existing is not None:
            continue

        now = now_utc()
        directory = Note(
            knowledge_base_id=group.knowledge_base_id,
            group_id=group.id,
            parent_note_id=None,
            source_group_id=group.id,
            sort_order=group.sort_order,
            title=group.name,
            content_json=EMPTY_DOCUMENT,
            content_text="",
            created_by=current_user.id,
            updated_by=current_user.id,
            created_at=group.created_at,
            updated_at=group.updated_at or now,
        )
        session.add(directory)
        session.flush()

        notes = session.exec(
            select(Note).where(
                Note.group_id == group.id,
                Note.source_group_id.is_(None),
                Note.parent_note_id.is_(None),
                Note.deleted_at.is_(None),
            )
        ).all()
        for index, note in enumerate(notes):
            if note.id == directory.id:
                continue
            note.parent_note_id = directory.id
            note.sort_order = index * 10
            session.add(note)
        changed = True

    if changed:
        session.commit()


def build_page_tree(notes: list[Note]) -> list[PageTreeNode]:
    nodes = {
        note.id: PageTreeNode.model_validate(note).model_copy(update={"children": []})
        for note in notes
        if note.id is not None
    }
    roots: list[PageTreeNode] = []

    for note in sorted(notes, key=lambda item: (item.sort_order, item.id or 0)):
        if note.id is None:
            continue
        node = nodes[note.id]
        if note.parent_note_id is not None and note.parent_note_id in nodes:
            nodes[note.parent_note_id].children.append(node)
        else:
            roots.append(node)

    return roots


def is_descendant(session: Session, note_id: int, possible_descendant_id: int) -> bool:
    current = session.get(Note, possible_descendant_id)
    while current is not None and current.parent_note_id is not None:
        if current.parent_note_id == note_id:
            return True
        current = session.get(Note, current.parent_note_id)
    return False


def collect_descendants(session: Session, page_id: int) -> list[Note]:
    descendants: list[Note] = []
    pending = [page_id]
    while pending:
        parent_id = pending.pop()
        children = session.exec(
            select(Note).where(
                Note.parent_note_id == parent_id,
                Note.deleted_at.is_(None),
                Note.archived_at.is_(None),
            )
        ).all()
        descendants.extend(children)
        pending.extend(child.id for child in children if child.id is not None)
    return descendants
