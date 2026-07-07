from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlmodel import Session, select

from app.database import get_session
from app.models import Group, KnowledgeBase, Note, User
from app.schemas import GroupCreate, GroupRead, GroupUpdate
from app.security import get_current_user

router = APIRouter(prefix="/api/groups", tags=["groups"])


def get_group_or_404(session: Session, group_id: int) -> Group:
    group = session.get(Group, group_id)
    if group is None or group.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Group not found",
        )
    return group


def get_knowledge_base_or_404(session: Session, knowledge_base_id: int) -> KnowledgeBase:
    knowledge_base = session.get(KnowledgeBase, knowledge_base_id)
    if knowledge_base is None or knowledge_base.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Knowledge base not found",
        )
    return knowledge_base


@router.get("", response_model=list[GroupRead])
def list_groups(
    knowledge_base_id: int | None = Query(default=None),
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> list[Group]:
    statement = select(Group).where(Group.deleted_at.is_(None))
    if knowledge_base_id is not None:
        statement = statement.where(Group.knowledge_base_id == knowledge_base_id)
    statement = statement.order_by(Group.sort_order, Group.id)
    return list(session.exec(statement).all())


@router.post("", response_model=GroupRead)
def create_group(
    payload: GroupCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Group:
    get_knowledge_base_or_404(session, payload.knowledge_base_id)
    group = Group(
        knowledge_base_id=payload.knowledge_base_id,
        name=payload.name,
        created_by=current_user.id,
    )
    session.add(group)
    session.commit()
    session.refresh(group)
    return group


@router.get("/{group_id}", response_model=GroupRead)
def get_group(
    group_id: int,
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Group:
    return get_group_or_404(session, group_id)


@router.patch("/{group_id}", response_model=GroupRead)
def update_group(
    group_id: int,
    payload: GroupUpdate,
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Group:
    group = get_group_or_404(session, group_id)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(group, key, value)
    group.updated_at = datetime.now(timezone.utc)
    session.add(group)
    session.commit()
    session.refresh(group)
    return group


@router.delete("/{group_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_group(
    group_id: int,
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Response:
    group = get_group_or_404(session, group_id)
    now = datetime.now(timezone.utc)

    notes = session.exec(
        select(Note).where(Note.group_id == group_id, Note.deleted_at.is_(None))
    ).all()
    for note in notes:
        note.deleted_at = now
        note.updated_at = now
        session.add(note)

    group.deleted_at = now
    group.updated_at = now
    session.add(group)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
