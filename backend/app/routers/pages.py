from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_
from sqlmodel import Session, select

from app.database import get_session
from app.models import KnowledgeBase, Note, User
from app.schemas import (
    PageArchive,
    PageCreate,
    PageMove,
    PageRead,
    PageRestore,
    PageTitleUpdate,
    PageTreeNode,
    PageUpdate,
)
from app.security import get_current_user
from app.services.content import extract_text
from app.services.pages import (
    EMPTY_DOCUMENT,
    build_page_tree,
    collect_descendants,
    ensure_page_migration,
    get_or_create_compat_group,
    is_descendant,
)

router = APIRouter(prefix="/api/pages", tags=["pages"])


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def get_knowledge_base_or_404(session: Session, knowledge_base_id: int) -> KnowledgeBase:
    knowledge_base = session.get(KnowledgeBase, knowledge_base_id)
    if knowledge_base is None or knowledge_base.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Knowledge base not found",
        )
    return knowledge_base


def get_page_or_404(session: Session, page_id: int) -> Note:
    page = session.get(Note, page_id)
    if page is None or page.deleted_at is not None or page.archived_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Page not found")
    return page


def get_archived_page_or_404(session: Session, page_id: int) -> Note:
    page = session.get(Note, page_id)
    if page is None or page.deleted_at is not None or page.archived_at is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Archived page not found")
    return page


def collect_archived_descendants(session: Session, page_id: int) -> list[Note]:
    descendants: list[Note] = []
    pending = [page_id]
    while pending:
        parent_id = pending.pop()
        children = session.exec(
            select(Note).where(
                Note.parent_note_id == parent_id,
                Note.deleted_at.is_(None),
                Note.archived_at.is_not(None),
            )
        ).all()
        descendants.extend(children)
        pending.extend(child.id for child in children if child.id is not None)
    return descendants


def check_version(page: Note, version: int) -> None:
    if page.version != version:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Page version conflict",
        )


def next_sort_order(session: Session, knowledge_base_id: int, parent_note_id: int | None) -> int:
    statement = select(func.max(Note.sort_order)).where(
        Note.knowledge_base_id == knowledge_base_id,
        Note.deleted_at.is_(None),
        Note.archived_at.is_(None),
    )
    if parent_note_id is None:
        statement = statement.where(Note.parent_note_id.is_(None))
    else:
        statement = statement.where(Note.parent_note_id == parent_note_id)
    current = session.exec(statement).one()
    return int(current or 0) + 10


@router.get("/tree", response_model=list[PageTreeNode])
def get_page_tree(
    knowledge_base_id: int = Query(...),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> list[PageTreeNode]:
    get_knowledge_base_or_404(session, knowledge_base_id)
    ensure_page_migration(session, current_user)
    notes = session.exec(
        select(Note)
        .where(
            Note.knowledge_base_id == knowledge_base_id,
            Note.deleted_at.is_(None),
            Note.archived_at.is_(None),
        )
        .order_by(Note.sort_order, Note.id)
    ).all()
    return build_page_tree(list(notes))


@router.get("/recent", response_model=list[PageRead])
def get_recent_pages(
    knowledge_base_id: int = Query(...),
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> list[Note]:
    get_knowledge_base_or_404(session, knowledge_base_id)
    return list(
        session.exec(
            select(Note)
            .where(
                Note.knowledge_base_id == knowledge_base_id,
                Note.deleted_at.is_(None),
                Note.archived_at.is_(None),
            )
            .order_by(Note.updated_at.desc(), Note.id.desc())
            .limit(12)
        ).all()
    )


@router.get("/search", response_model=list[PageRead])
def search_pages(
    knowledge_base_id: int = Query(...),
    keyword: str = Query(default=""),
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> list[Note]:
    get_knowledge_base_or_404(session, knowledge_base_id)
    statement = select(Note).where(
        Note.knowledge_base_id == knowledge_base_id,
        Note.deleted_at.is_(None),
        Note.archived_at.is_(None),
    )
    if keyword.strip():
        term = keyword.strip()
        statement = statement.where(or_(Note.title.contains(term), Note.content_text.contains(term)))
    return list(session.exec(statement.order_by(Note.updated_at.desc(), Note.id.desc()).limit(20)).all())


@router.get("/archived", response_model=list[PageRead])
def list_archived_pages(
    knowledge_base_id: int = Query(...),
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> list[Note]:
    get_knowledge_base_or_404(session, knowledge_base_id)
    return list(
        session.exec(
            select(Note)
            .where(
                Note.knowledge_base_id == knowledge_base_id,
                Note.deleted_at.is_(None),
                Note.archived_at.is_not(None),
            )
            .order_by(Note.archived_at.desc(), Note.id.desc())
        ).all()
    )


@router.post("", response_model=PageRead)
def create_page(
    payload: PageCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Note:
    get_knowledge_base_or_404(session, payload.knowledge_base_id)
    parent: Note | None = None
    if payload.parent_note_id is not None:
        parent = get_page_or_404(session, payload.parent_note_id)
        if parent.knowledge_base_id != payload.knowledge_base_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Parent page does not belong to knowledge base",
            )
        group_id = parent.group_id
    else:
        group_id = get_or_create_compat_group(session, payload.knowledge_base_id, current_user).id

    now = utc_now()
    page = Note(
        knowledge_base_id=payload.knowledge_base_id,
        group_id=group_id,
        parent_note_id=parent.id if parent is not None else None,
        sort_order=next_sort_order(session, payload.knowledge_base_id, parent.id if parent is not None else None),
        title=payload.title.strip(),
        content_json=EMPTY_DOCUMENT,
        content_text="",
        created_by=current_user.id,
        updated_by=current_user.id,
        created_at=now,
        updated_at=now,
    )
    session.add(page)
    session.commit()
    session.refresh(page)
    return page


@router.get("/{page_id}", response_model=PageRead)
def get_page(
    page_id: int,
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Note:
    page = get_page_or_404(session, page_id)
    page.view_count += 1
    session.add(page)
    session.commit()
    session.refresh(page)
    return page


@router.patch("/{page_id}", response_model=PageRead)
def update_page(
    page_id: int,
    payload: PageUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Note:
    page = get_page_or_404(session, page_id)
    check_version(page, payload.version)
    page.title = payload.title.strip()
    page.content_json = payload.content_json
    page.content_text = extract_text(payload.content_json)
    page.version += 1
    page.updated_by = current_user.id
    page.updated_at = utc_now()
    session.add(page)
    session.commit()
    session.refresh(page)
    return page


@router.patch("/{page_id}/title", response_model=PageRead)
def update_page_title(
    page_id: int,
    payload: PageTitleUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Note:
    page = get_page_or_404(session, page_id)
    check_version(page, payload.version)
    page.title = payload.title.strip()
    page.version += 1
    page.updated_by = current_user.id
    page.updated_at = utc_now()
    session.add(page)
    session.commit()
    session.refresh(page)
    return page


@router.post("/{page_id}/move", response_model=PageRead)
def move_page(
    page_id: int,
    payload: PageMove,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Note:
    page = get_page_or_404(session, page_id)
    check_version(page, payload.version)
    if payload.parent_note_id == page.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot move page into itself")
    if payload.parent_note_id is not None and is_descendant(session, page.id, payload.parent_note_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot move page into its descendant")

    if payload.parent_note_id is not None:
        parent = get_page_or_404(session, payload.parent_note_id)
        if parent.knowledge_base_id != page.knowledge_base_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Parent page does not belong to knowledge base",
            )
        page.group_id = parent.group_id

    page.parent_note_id = payload.parent_note_id
    page.sort_order = payload.sort_order
    page.version += 1
    page.updated_by = current_user.id
    page.updated_at = utc_now()
    session.add(page)
    session.commit()
    session.refresh(page)
    return page


@router.post("/{page_id}/archive", response_model=PageRead)
def archive_page(
    page_id: int,
    payload: PageArchive,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Note:
    page = get_page_or_404(session, page_id)
    check_version(page, payload.version)
    now = utc_now()
    page.archived_at = now
    page.version += 1
    page.updated_by = current_user.id
    page.updated_at = now
    session.add(page)
    for child in collect_descendants(session, page.id):
        child.archived_at = now
        child.updated_by = current_user.id
        child.updated_at = now
        session.add(child)
    session.commit()
    session.refresh(page)
    return page


@router.post("/{page_id}/restore", response_model=PageRead)
def restore_page(
    page_id: int,
    payload: PageRestore = PageRestore(),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Note:
    page = get_archived_page_or_404(session, page_id)
    now = utc_now()
    page.archived_at = None
    page.version += 1
    page.updated_by = current_user.id
    page.updated_at = now
    session.add(page)

    if payload.restore_descendants:
        for child in collect_archived_descendants(session, page.id):
            child.archived_at = None
            child.updated_by = current_user.id
            child.updated_at = now
            session.add(child)

    session.commit()
    session.refresh(page)
    return page
