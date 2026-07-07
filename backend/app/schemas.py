from datetime import date, datetime
from typing import Any, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.models import (
    GoalItemType,
    GoalStatus,
    InteractionTargetType,
    PartyInvitationStatus,
    SportType,
    UserRole,
)


class LoginRequest(BaseModel):
    username: str
    password: str


class RegisterRequest(BaseModel):
    username: str = Field(min_length=2, max_length=40)
    display_name: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=6, max_length=128)


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    display_name: str
    avatar_url: Optional[str] = None
    role: UserRole
    is_active: bool
    created_at: datetime
    updated_at: datetime


class UserCreate(BaseModel):
    username: str = Field(min_length=2, max_length=40)
    display_name: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=6, max_length=128)
    role: UserRole = UserRole.member


class UserUpdate(BaseModel):
    display_name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    avatar_url: Optional[str] = Field(default=None, max_length=500)
    role: Optional[UserRole] = None
    is_active: Optional[bool] = None


class UserProfileUpdate(BaseModel):
    display_name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    avatar_url: Optional[str] = Field(default=None, max_length=500)


class PasswordReset(BaseModel):
    password: str = Field(min_length=6, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead


class KnowledgeBaseCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = ""


class KnowledgeBaseUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    description: Optional[str] = None


class KnowledgeBaseRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str
    created_by: int
    created_at: datetime
    updated_at: datetime
    archived_at: Optional[datetime] = None


class GroupCreate(BaseModel):
    knowledge_base_id: int
    name: str = Field(min_length=1, max_length=120)


class GroupUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    sort_order: Optional[int] = None


class GroupRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    knowledge_base_id: int
    name: str
    sort_order: int
    created_by: int
    created_at: datetime
    updated_at: datetime


class NoteCreate(BaseModel):
    knowledge_base_id: int
    group_id: int
    title: str = Field(min_length=1, max_length=200)
    content_json: dict[str, Any] = Field(default_factory=dict)


class NoteUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content_json: dict[str, Any]
    version: int


class NoteTitleUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    version: int


class NoteMove(BaseModel):
    group_id: int
    version: int


class NoteRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    knowledge_base_id: int
    group_id: int
    title: str
    content_json: dict[str, Any]
    content_text: str
    version: int
    created_by: int
    updated_by: int
    created_at: datetime
    updated_at: datetime


class PageCreate(BaseModel):
    knowledge_base_id: int
    parent_note_id: Optional[int] = None
    title: str = Field(min_length=1, max_length=200)


class PageUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content_json: dict[str, Any]
    version: int


class PageTitleUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    version: int


class PageMove(BaseModel):
    parent_note_id: Optional[int] = None
    sort_order: int = 0
    version: int


class PageArchive(BaseModel):
    version: int


class PageRestore(BaseModel):
    restore_descendants: bool = True


class PageRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    knowledge_base_id: int
    group_id: int
    parent_note_id: Optional[int]
    sort_order: int
    is_pinned: bool
    icon: Optional[str]
    cover_url: Optional[str]
    source_group_id: Optional[int]
    title: str
    content_json: dict[str, Any]
    content_text: str
    version: int
    view_count: int
    created_by: int
    updated_by: int
    created_at: datetime
    updated_at: datetime
    archived_at: Optional[datetime]


class PageTreeNode(PageRead):
    children: list["PageTreeNode"] = Field(default_factory=list)


class UploadRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    filename: str
    original_filename: Optional[str] = None
    url: str
    download_url: Optional[str] = None
    mime_type: str
    size: int


class GoalCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    owner_name: str = Field(default="", max_length=80)
    item_type: GoalItemType = GoalItemType.goal
    status: GoalStatus = GoalStatus.not_started
    start_date: Optional[date] = None
    due_date: Optional[date] = None
    description: str = ""


class GoalUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    owner_name: Optional[str] = Field(default=None, max_length=80)
    item_type: Optional[GoalItemType] = None
    status: Optional[GoalStatus] = None
    start_date: Optional[date] = None
    due_date: Optional[date] = None
    description: Optional[str] = None


class GoalRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    owner_name: str
    item_type: GoalItemType
    status: GoalStatus
    start_date: Optional[date]
    due_date: Optional[date]
    description: str
    created_by: int
    updated_by: int
    created_at: datetime
    updated_at: datetime


class SportsCheckinCreate(BaseModel):
    member_name: str = Field(min_length=1, max_length=80)
    sport_type: SportType = SportType.running
    checkin_date: date
    duration_minutes: int = Field(ge=0, le=24 * 60)
    distance_km: Optional[float] = Field(default=None, ge=0)
    note: str = ""


class SportsCheckinUpdate(BaseModel):
    member_name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    sport_type: Optional[SportType] = None
    checkin_date: Optional[date] = None
    duration_minutes: Optional[int] = Field(default=None, ge=0, le=24 * 60)
    distance_km: Optional[float] = Field(default=None, ge=0)
    note: Optional[str] = None


class SportsCheckinRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    member_name: str
    sport_type: SportType
    checkin_date: date
    duration_minutes: int
    distance_km: Optional[float]
    note: str
    created_by: int
    updated_by: int
    created_at: datetime
    updated_at: datetime


class PartyInvitationCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    location: str = Field(default="", max_length=200)
    party_time: Optional[datetime] = None
    host_name: str = Field(default="", max_length=80)
    status: PartyInvitationStatus = PartyInvitationStatus.planning
    description: str = ""


class PartyInvitationUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    location: Optional[str] = Field(default=None, max_length=200)
    party_time: Optional[datetime] = None
    host_name: Optional[str] = Field(default=None, max_length=80)
    status: Optional[PartyInvitationStatus] = None
    description: Optional[str] = None


class PartyInvitationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    location: str
    party_time: Optional[datetime]
    host_name: str
    status: PartyInvitationStatus
    description: str
    participant_count: int = 0
    is_confirmed_by_me: bool = False
    participants: list["PartyParticipantRead"] = Field(default_factory=list)
    created_by: int
    updated_by: int
    created_at: datetime
    updated_at: datetime


class InteractionCommentCreate(BaseModel):
    body: str = Field(min_length=1, max_length=1000)


class InteractionCommentRead(BaseModel):
    id: int
    target_type: InteractionTargetType
    target_id: int
    body: str
    created_by: int
    author_name: str
    author_avatar_url: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class InteractionLikeUpdate(BaseModel):
    liked: bool


class InteractionSummary(BaseModel):
    target_type: InteractionTargetType
    target_id: int
    like_count: int
    comment_count: int
    liked_by_me: bool
    comments: list[InteractionCommentRead] = Field(default_factory=list)


class DashboardPageRank(BaseModel):
    page_id: int
    knowledge_base_id: int
    title: str
    view_count: int
    like_count: int
    comment_count: int
    updated_at: datetime


class DashboardRead(BaseModel):
    top_by_views: list[DashboardPageRank]
    top_by_likes: list[DashboardPageRank]


class PartyParticipantRead(BaseModel):
    id: int
    user_id: int
    display_name: str
    avatar_url: Optional[str] = None
    confirmed_at: datetime


class TodoCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    due_date: Optional[date] = None


class TodoUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    due_date: Optional[date] = None
    is_completed: Optional[bool] = None


class TodoRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    is_completed: bool
    due_date: Optional[date]
    created_by: int
    created_at: datetime
    updated_at: datetime


class DailyCheckinCreate(BaseModel):
    note: str = Field(default="", max_length=500)


class DailyCheckinRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    checkin_date: date
    note: str
    created_at: datetime
    updated_at: datetime


class DailyCheckinStatus(BaseModel):
    today: date
    checked_today: bool
    current_streak: int
    total_count: int
    recent_checkins: list[DailyCheckinRead]


class DailyShareCreate(BaseModel):
    content: str = Field(min_length=1, max_length=1000)
    mood: str = Field(default="", max_length=40)


class DailyShareUpdate(BaseModel):
    content: Optional[str] = Field(default=None, min_length=1, max_length=1000)
    mood: Optional[str] = Field(default=None, max_length=40)


class DailyShareRead(BaseModel):
    id: int
    content: str
    mood: str
    created_by: int
    updated_by: int
    author_name: str
    author_avatar_url: Optional[str] = None
    like_count: int = 0
    comment_count: int = 0
    liked_by_me: bool = False
    created_at: datetime
    updated_at: datetime
