from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select

from app.database import get_session
from app.models import DailyCheckin, User
from app.schemas import DailyCheckinCreate, DailyCheckinRead, DailyCheckinStatus
from app.security import get_current_user

router = APIRouter(prefix="/api/daily-checkins", tags=["daily-checkins"])


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def today() -> date:
    return date.today()


def calculate_streak(checkin_dates: set[date], start_date: date) -> int:
    streak = 0
    cursor = start_date
    while cursor in checkin_dates:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def build_status(session: Session, current_user: User) -> DailyCheckinStatus:
    current_date = today()
    checkins = list(
        session.exec(
            select(DailyCheckin)
            .where(DailyCheckin.user_id == current_user.id)
            .order_by(DailyCheckin.checkin_date.desc(), DailyCheckin.id.desc())
        ).all()
    )
    dates = {checkin.checkin_date for checkin in checkins}
    return DailyCheckinStatus(
        today=current_date,
        checked_today=current_date in dates,
        current_streak=calculate_streak(dates, current_date),
        total_count=len(checkins),
        recent_checkins=[DailyCheckinRead.model_validate(checkin) for checkin in checkins[:10]],
    )


@router.get("/status", response_model=DailyCheckinStatus)
def get_daily_checkin_status(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> DailyCheckinStatus:
    return build_status(session, current_user)


@router.post("", response_model=DailyCheckinRead)
def create_daily_checkin(
    payload: DailyCheckinCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> DailyCheckin:
    current_date = today()
    existing = session.exec(
        select(DailyCheckin).where(
            DailyCheckin.user_id == current_user.id,
            DailyCheckin.checkin_date == current_date,
        )
    ).first()
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Already checked in today")

    now = utc_now()
    checkin = DailyCheckin(
        user_id=current_user.id,
        checkin_date=current_date,
        note=payload.note.strip(),
        created_at=now,
        updated_at=now,
    )
    session.add(checkin)
    session.commit()
    session.refresh(checkin)
    return checkin
