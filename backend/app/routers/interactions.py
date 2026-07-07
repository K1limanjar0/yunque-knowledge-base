from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlmodel import Session, select

from app.database import get_session
from app.models import (
    ContentComment,
    ContentLike,
    DailyShare,
    InteractionTargetType,
    Note,
    SportsCheckin,
    User,
)
from app.schemas import (
    InteractionCommentCreate,
    InteractionCommentRead,
    InteractionLikeUpdate,
    InteractionSummary,
)
from app.security import get_current_user

router = APIRouter(prefix="/api/interactions", tags=["interactions"])


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def validate_target(session: Session, target_type: InteractionTargetType, target_id: int) -> None:
    if target_type == InteractionTargetType.page:
        page = session.get(Note, target_id)
        if page is None or page.deleted_at is not None or page.archived_at is not None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Interaction target not found")
        return

    if target_type == InteractionTargetType.sports_checkin:
        checkin = session.get(SportsCheckin, target_id)
        if checkin is None or checkin.deleted_at is not None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Interaction target not found")
        return

    if target_type == InteractionTargetType.daily_share:
        share = session.get(DailyShare, target_id)
        if share is None or share.deleted_at is not None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Interaction target not found")
        return

    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Interaction target not found")


def _scalar_count(value: object) -> int:
    return int(value or 0)


def build_interaction_summary(
    session: Session,
    target_type: InteractionTargetType,
    target_id: int,
    current_user: User,
) -> InteractionSummary:
    like_count = _scalar_count(
        session.exec(
            select(func.count(ContentLike.id)).where(
                ContentLike.target_type == target_type,
                ContentLike.target_id == target_id,
            )
        ).one()
    )
    comment_count = _scalar_count(
        session.exec(
            select(func.count(ContentComment.id)).where(
                ContentComment.target_type == target_type,
                ContentComment.target_id == target_id,
                ContentComment.deleted_at.is_(None),
            )
        ).one()
    )
    liked_by_me = (
        session.exec(
            select(ContentLike).where(
                ContentLike.target_type == target_type,
                ContentLike.target_id == target_id,
                ContentLike.user_id == current_user.id,
            )
        ).first()
        is not None
    )

    rows = session.exec(
        select(ContentComment, User)
        .join(User, ContentComment.created_by == User.id)
        .where(
            ContentComment.target_type == target_type,
            ContentComment.target_id == target_id,
            ContentComment.deleted_at.is_(None),
        )
        .order_by(ContentComment.created_at, ContentComment.id)
    ).all()
    comments = [
        InteractionCommentRead(
            id=comment.id,
            target_type=comment.target_type,
            target_id=comment.target_id,
            body=comment.body,
            created_by=comment.created_by,
            author_name=author.display_name,
            author_avatar_url=author.avatar_url,
            created_at=comment.created_at,
            updated_at=comment.updated_at,
        )
        for comment, author in rows
    ]

    return InteractionSummary(
        target_type=target_type,
        target_id=target_id,
        like_count=like_count,
        comment_count=comment_count,
        liked_by_me=liked_by_me,
        comments=comments,
    )


@router.get("/{target_type}/{target_id}", response_model=InteractionSummary)
def get_interaction_summary(
    target_type: InteractionTargetType,
    target_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> InteractionSummary:
    validate_target(session, target_type, target_id)
    return build_interaction_summary(session, target_type, target_id, current_user)


@router.put("/{target_type}/{target_id}/like", response_model=InteractionSummary)
def update_like(
    target_type: InteractionTargetType,
    target_id: int,
    payload: InteractionLikeUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> InteractionSummary:
    validate_target(session, target_type, target_id)
    existing = session.exec(
        select(ContentLike).where(
            ContentLike.target_type == target_type,
            ContentLike.target_id == target_id,
            ContentLike.user_id == current_user.id,
        )
    ).first()

    if payload.liked and existing is None:
        session.add(
            ContentLike(
                target_type=target_type,
                target_id=target_id,
                user_id=current_user.id,
                created_at=utc_now(),
            )
        )
        session.commit()
    elif not payload.liked and existing is not None:
        session.delete(existing)
        session.commit()

    return build_interaction_summary(session, target_type, target_id, current_user)


@router.post("/{target_type}/{target_id}/comments", response_model=InteractionSummary)
def create_comment(
    target_type: InteractionTargetType,
    target_id: int,
    payload: InteractionCommentCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> InteractionSummary:
    validate_target(session, target_type, target_id)
    now = utc_now()
    comment = ContentComment(
        target_type=target_type,
        target_id=target_id,
        body=payload.body.strip(),
        created_by=current_user.id,
        created_at=now,
        updated_at=now,
    )
    session.add(comment)
    session.commit()
    return build_interaction_summary(session, target_type, target_id, current_user)
