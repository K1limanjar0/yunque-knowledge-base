from datetime import date, datetime, timezone
from enum import Enum
from typing import Any, Optional

from sqlalchemy import Column
from sqlalchemy import UniqueConstraint
from sqlmodel import JSON, Field, SQLModel


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class UserRole(str, Enum):
    admin = "admin"
    member = "member"


class GoalItemType(str, Enum):
    goal = "goal"
    schedule = "schedule"


class GoalStatus(str, Enum):
    not_started = "not_started"
    in_progress = "in_progress"
    completed = "completed"
    delayed = "delayed"


class SportType(str, Enum):
    running = "running"
    fitness = "fitness"
    cycling = "cycling"
    swimming = "swimming"
    yoga = "yoga"
    other = "other"


class PartyInvitationStatus(str, Enum):
    planning = "planning"
    confirmed = "confirmed"
    finished = "finished"
    canceled = "canceled"


class InteractionTargetType(str, Enum):
    page = "page"
    sports_checkin = "sports_checkin"
    daily_share = "daily_share"


class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    username: str = Field(index=True, unique=True)
    display_name: str
    password_hash: str
    avatar_url: Optional[str] = Field(default=None, max_length=500)
    role: UserRole = Field(default=UserRole.member)
    is_active: bool = Field(default=True)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class KnowledgeBase(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    description: str = Field(default="")
    created_by: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
    archived_at: Optional[datetime] = Field(default=None, index=True)
    deleted_at: Optional[datetime] = Field(default=None, index=True)


class Group(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    knowledge_base_id: int = Field(foreign_key="knowledgebase.id", index=True)
    name: str
    sort_order: int = Field(default=0)
    created_by: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
    deleted_at: Optional[datetime] = Field(default=None, index=True)


class Note(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    knowledge_base_id: int = Field(foreign_key="knowledgebase.id", index=True)
    group_id: int = Field(foreign_key="group.id", index=True)
    parent_note_id: Optional[int] = Field(default=None, foreign_key="note.id", index=True)
    sort_order: int = Field(default=0, index=True)
    is_pinned: bool = Field(default=False)
    icon: Optional[str] = Field(default=None, max_length=32)
    cover_url: Optional[str] = Field(default=None, max_length=500)
    archived_at: Optional[datetime] = Field(default=None, index=True)
    source_group_id: Optional[int] = Field(default=None, foreign_key="group.id", index=True)
    title: str = Field(index=True)
    content_json: dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSON))
    content_text: str = Field(default="")
    version: int = Field(default=1)
    view_count: int = Field(default=0, index=True)
    created_by: int = Field(foreign_key="user.id")
    updated_by: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
    deleted_at: Optional[datetime] = Field(default=None, index=True)


class Attachment(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    note_id: Optional[int] = Field(default=None, foreign_key="note.id")
    filename: str
    original_filename: Optional[str] = Field(default=None, max_length=255)
    stored_path: str
    mime_type: str
    size: int
    uploaded_by: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=utc_now)


class Goal(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    title: str = Field(index=True)
    owner_name: str = Field(default="", index=True)
    item_type: GoalItemType = Field(default=GoalItemType.goal, index=True)
    status: GoalStatus = Field(default=GoalStatus.not_started, index=True)
    start_date: Optional[date] = Field(default=None, index=True)
    due_date: Optional[date] = Field(default=None, index=True)
    description: str = Field(default="")
    created_by: int = Field(foreign_key="user.id")
    updated_by: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
    deleted_at: Optional[datetime] = Field(default=None, index=True)


class SportsCheckin(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    member_name: str = Field(index=True)
    sport_type: SportType = Field(default=SportType.running, index=True)
    checkin_date: date = Field(index=True)
    duration_minutes: int = Field(default=0)
    distance_km: Optional[float] = Field(default=None)
    note: str = Field(default="")
    created_by: int = Field(foreign_key="user.id")
    updated_by: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
    deleted_at: Optional[datetime] = Field(default=None, index=True)


class PartyInvitation(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    title: str = Field(index=True)
    location: str = Field(default="")
    party_time: Optional[datetime] = Field(default=None, index=True)
    host_name: str = Field(default="", index=True)
    status: PartyInvitationStatus = Field(default=PartyInvitationStatus.planning, index=True)
    description: str = Field(default="")
    created_by: int = Field(foreign_key="user.id")
    updated_by: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
    deleted_at: Optional[datetime] = Field(default=None, index=True)


class ContentLike(SQLModel, table=True):
    __table_args__ = (
        UniqueConstraint("target_type", "target_id", "user_id", name="uq_content_like_target_user"),
    )

    id: Optional[int] = Field(default=None, primary_key=True)
    target_type: InteractionTargetType = Field(index=True)
    target_id: int = Field(index=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    created_at: datetime = Field(default_factory=utc_now)


class ContentComment(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    target_type: InteractionTargetType = Field(index=True)
    target_id: int = Field(index=True)
    body: str
    created_by: int = Field(foreign_key="user.id", index=True)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
    deleted_at: Optional[datetime] = Field(default=None, index=True)


class PartyParticipant(SQLModel, table=True):
    __table_args__ = (
        UniqueConstraint("invitation_id", "user_id", name="uq_party_participant_invitation_user"),
    )

    id: Optional[int] = Field(default=None, primary_key=True)
    invitation_id: int = Field(foreign_key="partyinvitation.id", index=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    confirmed_at: datetime = Field(default_factory=utc_now)


class TodoItem(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    title: str = Field(index=True)
    is_completed: bool = Field(default=False, index=True)
    due_date: Optional[date] = Field(default=None, index=True)
    created_by: int = Field(foreign_key="user.id", index=True)
    updated_at: datetime = Field(default_factory=utc_now)
    created_at: datetime = Field(default_factory=utc_now)
    deleted_at: Optional[datetime] = Field(default=None, index=True)


class DailyCheckin(SQLModel, table=True):
    __table_args__ = (
        UniqueConstraint("user_id", "checkin_date", name="uq_daily_checkin_user_date"),
    )

    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    checkin_date: date = Field(index=True)
    note: str = Field(default="")
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class DailyShare(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    content: str
    mood: str = Field(default="", max_length=40)
    created_by: int = Field(foreign_key="user.id", index=True)
    updated_by: int = Field(foreign_key="user.id")
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
    deleted_at: Optional[datetime] = Field(default=None, index=True)
