from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import or_
from sqlmodel import Session, select

from app.database import get_session
from app.models import Group, KnowledgeBase, Note, User
from app.schemas import NoteCreate, NoteMove, NoteRead, NoteTitleUpdate, NoteUpdate
from app.security import get_current_user
from app.services.content import extract_text

router = APIRouter(prefix="/api/notes", tags=["notes"])


def get_knowledge_base_or_404(session: Session, knowledge_base_id: int) -> KnowledgeBase:
    knowledge_base = session.get(KnowledgeBase, knowledge_base_id)
    if knowledge_base is None or knowledge_base.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Knowledge base not found",
        )
    return knowledge_base


def get_group_or_404(session: Session, group_id: int) -> Group:
    group = session.get(Group, group_id)
    if group is None or group.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Group not found",
        )
    return group


def get_note_or_404(session: Session, note_id: int) -> Note:
    note = session.get(Note, note_id)
    if note is None or note.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Note not found",
        )
    return note


def validate_note_location(
    session: Session,
    knowledge_base_id: int,
    group_id: int,
) -> Group:
    get_knowledge_base_or_404(session, knowledge_base_id)
    group = get_group_or_404(session, group_id)
    if group.knowledge_base_id != knowledge_base_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Group does not belong to knowledge base",
        )
    return group


@router.get("", response_model=list[NoteRead])
def list_notes(
    knowledge_base_id: int = Query(...),
    group_id: int | None = Query(default=None),
    keyword: str | None = Query(default=None),
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> list[Note]:
    statement = select(Note).where(
        Note.knowledge_base_id == knowledge_base_id,
        Note.deleted_at.is_(None),
    )
    if group_id is not None:
        statement = statement.where(Note.group_id == group_id)
    if keyword:
        statement = statement.where(
            or_(Note.title.contains(keyword), Note.content_text.contains(keyword))
        )
    statement = statement.order_by(Note.updated_at.desc(), Note.id.desc())
    return list(session.exec(statement).all())


@router.post("", response_model=NoteRead)
def create_note(
    payload: NoteCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Note:
    validate_note_location(session, payload.knowledge_base_id, payload.group_id)
    now = datetime.now(timezone.utc)
    note = Note(
        knowledge_base_id=payload.knowledge_base_id,
        group_id=payload.group_id,
        title=payload.title,
        content_json=payload.content_json,
        content_text=extract_text(payload.content_json),
        created_by=current_user.id,
        updated_by=current_user.id,
        created_at=now,
        updated_at=now,
    )
    session.add(note)
    session.commit()
    session.refresh(note)
    return note


@router.get("/{note_id}", response_model=NoteRead)
def get_note(
    note_id: int,
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Note:
    return get_note_or_404(session, note_id)


@router.patch("/{note_id}", response_model=NoteRead)
def update_note(
    note_id: int,
    payload: NoteUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Note:
    note = get_note_or_404(session, note_id)
    if payload.version != note.version:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Note version conflict",
        )

    note.title = payload.title
    note.content_json = payload.content_json
    note.content_text = extract_text(payload.content_json)
    note.version += 1
    note.updated_by = current_user.id
    note.updated_at = datetime.now(timezone.utc)
    session.add(note)
    session.commit()
    session.refresh(note)
    return note


@router.patch("/{note_id}/title", response_model=NoteRead)
def update_note_title(
    note_id: int,
    payload: NoteTitleUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Note:
    note = get_note_or_404(session, note_id)
    if payload.version != note.version:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Note version conflict",
        )

    note.title = payload.title
    note.version += 1
    note.updated_by = current_user.id
    note.updated_at = datetime.now(timezone.utc)
    session.add(note)
    session.commit()
    session.refresh(note)
    return note


@router.post("/{note_id}/move", response_model=NoteRead)
def move_note(
    note_id: int,
    payload: NoteMove,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Note:
    note = get_note_or_404(session, note_id)
    if payload.version != note.version:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Note version conflict",
        )
    group = get_group_or_404(session, payload.group_id)

    note.group_id = group.id
    note.knowledge_base_id = group.knowledge_base_id
    note.version += 1
    note.updated_by = current_user.id
    note.updated_at = datetime.now(timezone.utc)
    session.add(note)
    session.commit()
    session.refresh(note)
    return note


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_note(
    note_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Response:
    note = get_note_or_404(session, note_id)
    now = datetime.now(timezone.utc)
    note.deleted_at = now
    note.updated_at = now
    note.updated_by = current_user.id
    session.add(note)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
