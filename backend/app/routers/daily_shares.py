from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlmodel import Session, select

from app.database import get_session
from app.models import DailyShare, InteractionTargetType, User, UserRole
from app.routers.interactions import build_interaction_summary
from app.schemas import DailyShareCreate, DailyShareRead, DailyShareUpdate
from app.security import get_current_user

router = APIRouter(prefix="/api/daily-shares", tags=["daily-shares"])


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def get_share_or_404(session: Session, share_id: int) -> DailyShare:
    share = session.get(DailyShare, share_id)
    if share is None or share.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Daily share not found")
    return share


def ensure_can_edit(share: DailyShare, current_user: User) -> None:
    if share.created_by != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed to modify this share")


def ensure_can_delete(share: DailyShare, current_user: User) -> None:
    if share.created_by != current_user.id and current_user.role != UserRole.admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed to delete this share")


def to_share_read(share: DailyShare, author: User, session: Session, current_user: User) -> DailyShareRead:
    summary = build_interaction_summary(session, InteractionTargetType.daily_share, share.id, current_user)
    return DailyShareRead(
        id=share.id,
        content=share.content,
        mood=share.mood,
        created_by=share.created_by,
        updated_by=share.updated_by,
        author_name=author.display_name,
        author_avatar_url=author.avatar_url,
        like_count=summary.like_count,
        comment_count=summary.comment_count,
        liked_by_me=summary.liked_by_me,
        created_at=share.created_at,
        updated_at=share.updated_at,
    )


@router.get("", response_model=list[DailyShareRead])
def list_daily_shares(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> list[DailyShareRead]:
    rows = session.exec(
        select(DailyShare, User)
        .join(User, DailyShare.created_by == User.id)
        .where(DailyShare.deleted_at.is_(None))
        .order_by(DailyShare.created_at.desc(), DailyShare.id.desc())
    ).all()
    return [to_share_read(share, author, session, current_user) for share, author in rows]


@router.post("", response_model=DailyShareRead)
def create_daily_share(
    payload: DailyShareCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> DailyShareRead:
    now = utc_now()
    share = DailyShare(
        content=payload.content.strip(),
        mood=payload.mood.strip(),
        created_by=current_user.id,
        updated_by=current_user.id,
        created_at=now,
        updated_at=now,
    )
    session.add(share)
    session.commit()
    session.refresh(share)
    return to_share_read(share, current_user, session, current_user)


@router.patch("/{share_id}", response_model=DailyShareRead)
def update_daily_share(
    share_id: int,
    payload: DailyShareUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> DailyShareRead:
    share = get_share_or_404(session, share_id)
    ensure_can_edit(share, current_user)
    updates = payload.model_dump(exclude_unset=True)
    for key, value in updates.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(share, key, value)
    share.updated_by = current_user.id
    share.updated_at = utc_now()
    session.add(share)
    session.commit()
    session.refresh(share)
    return to_share_read(share, current_user, session, current_user)


@router.delete("/{share_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_daily_share(
    share_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Response:
    share = get_share_or_404(session, share_id)
    ensure_can_delete(share, current_user)
    now = utc_now()
    share.deleted_at = now
    share.updated_by = current_user.id
    share.updated_at = now
    session.add(share)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
