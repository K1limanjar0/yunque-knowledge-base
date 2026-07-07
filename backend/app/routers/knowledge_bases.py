from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlmodel import Session, select

from app.database import get_session
from app.models import Group, KnowledgeBase, Note, User
from app.schemas import KnowledgeBaseCreate, KnowledgeBaseRead, KnowledgeBaseUpdate
from app.security import get_current_user

router = APIRouter(prefix="/api/knowledge-bases", tags=["knowledge-bases"])


def get_knowledge_base_or_404(session: Session, knowledge_base_id: int) -> KnowledgeBase:
    knowledge_base = session.get(KnowledgeBase, knowledge_base_id)
    if knowledge_base is None or knowledge_base.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Knowledge base not found",
        )
    return knowledge_base


@router.get("", response_model=list[KnowledgeBaseRead])
def list_knowledge_bases(
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> list[KnowledgeBase]:
    return list(
        session.exec(
            select(KnowledgeBase)
            .where(
                KnowledgeBase.deleted_at.is_(None),
                KnowledgeBase.archived_at.is_(None),
            )
            .order_by(KnowledgeBase.id)
        ).all()
    )


@router.post("", response_model=KnowledgeBaseRead)
def create_knowledge_base(
    payload: KnowledgeBaseCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> KnowledgeBase:
    knowledge_base = KnowledgeBase(
        name=payload.name,
        description=payload.description,
        created_by=current_user.id,
    )
    session.add(knowledge_base)
    session.commit()
    session.refresh(knowledge_base)
    return knowledge_base


@router.get("/archived", response_model=list[KnowledgeBaseRead])
def list_archived_knowledge_bases(
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> list[KnowledgeBase]:
    return list(
        session.exec(
            select(KnowledgeBase)
            .where(
                KnowledgeBase.deleted_at.is_(None),
                KnowledgeBase.archived_at.is_not(None),
            )
            .order_by(KnowledgeBase.archived_at.desc(), KnowledgeBase.id.desc())
        ).all()
    )


@router.get("/{knowledge_base_id}", response_model=KnowledgeBaseRead)
def get_knowledge_base(
    knowledge_base_id: int,
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> KnowledgeBase:
    return get_knowledge_base_or_404(session, knowledge_base_id)


@router.patch("/{knowledge_base_id}", response_model=KnowledgeBaseRead)
def update_knowledge_base(
    knowledge_base_id: int,
    payload: KnowledgeBaseUpdate,
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> KnowledgeBase:
    knowledge_base = get_knowledge_base_or_404(session, knowledge_base_id)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(knowledge_base, key, value)
    knowledge_base.updated_at = datetime.now(timezone.utc)
    session.add(knowledge_base)
    session.commit()
    session.refresh(knowledge_base)
    return knowledge_base


@router.post("/{knowledge_base_id}/archive", response_model=KnowledgeBaseRead)
def archive_knowledge_base(
    knowledge_base_id: int,
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> KnowledgeBase:
    knowledge_base = get_knowledge_base_or_404(session, knowledge_base_id)
    if knowledge_base.archived_at is None:
        now = datetime.now(timezone.utc)
        knowledge_base.archived_at = now
        knowledge_base.updated_at = now
        session.add(knowledge_base)
        session.commit()
        session.refresh(knowledge_base)
    return knowledge_base


@router.post("/{knowledge_base_id}/restore", response_model=KnowledgeBaseRead)
def restore_knowledge_base(
    knowledge_base_id: int,
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> KnowledgeBase:
    knowledge_base = get_knowledge_base_or_404(session, knowledge_base_id)
    if knowledge_base.archived_at is not None:
        knowledge_base.archived_at = None
        knowledge_base.updated_at = datetime.now(timezone.utc)
        session.add(knowledge_base)
        session.commit()
        session.refresh(knowledge_base)
    return knowledge_base


@router.delete("/{knowledge_base_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_knowledge_base(
    knowledge_base_id: int,
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Response:
    knowledge_base = get_knowledge_base_or_404(session, knowledge_base_id)
    now = datetime.now(timezone.utc)

    notes = session.exec(
        select(Note).where(
            Note.knowledge_base_id == knowledge_base_id,
            Note.deleted_at.is_(None),
        )
    ).all()
    for note in notes:
        note.deleted_at = now
        note.updated_at = now
        session.add(note)

    groups = session.exec(
        select(Group).where(
            Group.knowledge_base_id == knowledge_base_id,
            Group.deleted_at.is_(None),
        )
    ).all()
    for group in groups:
        group.deleted_at = now
        group.updated_at = now
        session.add(group)

    knowledge_base.deleted_at = now
    knowledge_base.updated_at = now
    session.add(knowledge_base)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
