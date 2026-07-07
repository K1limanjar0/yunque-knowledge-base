from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlmodel import Session, select

from app.database import get_session
from app.models import TodoItem, User
from app.schemas import TodoCreate, TodoRead, TodoUpdate
from app.security import get_current_user

router = APIRouter(prefix="/api/todos", tags=["todos"])


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def get_todo_or_404(session: Session, todo_id: int, current_user: User) -> TodoItem:
    todo = session.get(TodoItem, todo_id)
    if todo is None or todo.deleted_at is not None or todo.created_by != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Todo not found")
    return todo


@router.get("", response_model=list[TodoRead])
def list_todos(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> list[TodoItem]:
    return list(
        session.exec(
            select(TodoItem)
            .where(TodoItem.created_by == current_user.id, TodoItem.deleted_at.is_(None))
            .order_by(TodoItem.is_completed, TodoItem.due_date.is_(None), TodoItem.due_date, TodoItem.id.desc())
        ).all()
    )


@router.post("", response_model=TodoRead)
def create_todo(
    payload: TodoCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> TodoItem:
    now = utc_now()
    todo = TodoItem(
        title=payload.title.strip(),
        due_date=payload.due_date,
        created_by=current_user.id,
        created_at=now,
        updated_at=now,
    )
    session.add(todo)
    session.commit()
    session.refresh(todo)
    return todo


@router.patch("/{todo_id}", response_model=TodoRead)
def update_todo(
    todo_id: int,
    payload: TodoUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> TodoItem:
    todo = get_todo_or_404(session, todo_id, current_user)
    updates = payload.model_dump(exclude_unset=True)
    if "title" in updates and updates["title"] is not None:
        updates["title"] = updates["title"].strip()
    for key, value in updates.items():
        setattr(todo, key, value)
    todo.updated_at = utc_now()
    session.add(todo)
    session.commit()
    session.refresh(todo)
    return todo


@router.delete("/{todo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_todo(
    todo_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Response:
    todo = get_todo_or_404(session, todo_id, current_user)
    todo.deleted_at = utc_now()
    todo.updated_at = todo.deleted_at
    session.add(todo)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
