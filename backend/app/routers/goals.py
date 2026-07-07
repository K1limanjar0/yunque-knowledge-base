from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlmodel import Session, select

from app.database import get_session
from app.models import Goal, User
from app.schemas import GoalCreate, GoalRead, GoalUpdate
from app.security import get_current_user

router = APIRouter(prefix="/api/goals", tags=["goals"])


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def get_goal_or_404(session: Session, goal_id: int) -> Goal:
    goal = session.get(Goal, goal_id)
    if goal is None or goal.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Goal not found")
    return goal


@router.get("", response_model=list[GoalRead])
def list_goals(
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> list[Goal]:
    return list(
        session.exec(
            select(Goal)
            .where(Goal.deleted_at.is_(None))
            .order_by(Goal.due_date.is_(None), Goal.due_date, Goal.id.desc())
        ).all()
    )


@router.post("", response_model=GoalRead)
def create_goal(
    payload: GoalCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Goal:
    now = utc_now()
    goal = Goal(
        title=payload.title.strip(),
        owner_name=payload.owner_name.strip(),
        item_type=payload.item_type,
        status=payload.status,
        start_date=payload.start_date,
        due_date=payload.due_date,
        description=payload.description,
        created_by=current_user.id,
        updated_by=current_user.id,
        created_at=now,
        updated_at=now,
    )
    session.add(goal)
    session.commit()
    session.refresh(goal)
    return goal


@router.patch("/{goal_id}", response_model=GoalRead)
def update_goal(
    goal_id: int,
    payload: GoalUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Goal:
    goal = get_goal_or_404(session, goal_id)
    updates = payload.model_dump(exclude_unset=True)
    if "title" in updates and updates["title"] is not None:
        updates["title"] = updates["title"].strip()
    if "owner_name" in updates and updates["owner_name"] is not None:
        updates["owner_name"] = updates["owner_name"].strip()
    for key, value in updates.items():
        setattr(goal, key, value)
    goal.updated_by = current_user.id
    goal.updated_at = utc_now()
    session.add(goal)
    session.commit()
    session.refresh(goal)
    return goal


@router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_goal(
    goal_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Response:
    goal = get_goal_or_404(session, goal_id)
    now = utc_now()
    goal.deleted_at = now
    goal.updated_by = current_user.id
    goal.updated_at = now
    session.add(goal)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
