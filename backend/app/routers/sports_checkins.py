from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlmodel import Session, select

from app.database import get_session
from app.models import SportsCheckin, User
from app.schemas import SportsCheckinCreate, SportsCheckinRead, SportsCheckinUpdate
from app.security import get_current_user

router = APIRouter(prefix="/api/sports-checkins", tags=["sports-checkins"])


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def get_checkin_or_404(session: Session, checkin_id: int) -> SportsCheckin:
    checkin = session.get(SportsCheckin, checkin_id)
    if checkin is None or checkin.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sports check-in not found")
    return checkin


@router.get("", response_model=list[SportsCheckinRead])
def list_sports_checkins(
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> list[SportsCheckin]:
    return list(
        session.exec(
            select(SportsCheckin)
            .where(SportsCheckin.deleted_at.is_(None))
            .order_by(SportsCheckin.checkin_date.desc(), SportsCheckin.id.desc())
        ).all()
    )


@router.post("", response_model=SportsCheckinRead)
def create_sports_checkin(
    payload: SportsCheckinCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> SportsCheckin:
    now = utc_now()
    checkin = SportsCheckin(
        member_name=payload.member_name.strip(),
        sport_type=payload.sport_type,
        checkin_date=payload.checkin_date,
        duration_minutes=payload.duration_minutes,
        distance_km=payload.distance_km,
        note=payload.note,
        created_by=current_user.id,
        updated_by=current_user.id,
        created_at=now,
        updated_at=now,
    )
    session.add(checkin)
    session.commit()
    session.refresh(checkin)
    return checkin


@router.patch("/{checkin_id}", response_model=SportsCheckinRead)
def update_sports_checkin(
    checkin_id: int,
    payload: SportsCheckinUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> SportsCheckin:
    checkin = get_checkin_or_404(session, checkin_id)
    updates = payload.model_dump(exclude_unset=True)
    if "member_name" in updates and updates["member_name"] is not None:
        updates["member_name"] = updates["member_name"].strip()
    for key, value in updates.items():
        setattr(checkin, key, value)
    checkin.updated_by = current_user.id
    checkin.updated_at = utc_now()
    session.add(checkin)
    session.commit()
    session.refresh(checkin)
    return checkin


@router.delete("/{checkin_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_sports_checkin(
    checkin_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Response:
    checkin = get_checkin_or_404(session, checkin_id)
    now = utc_now()
    checkin.deleted_at = now
    checkin.updated_by = current_user.id
    checkin.updated_at = now
    session.add(checkin)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
