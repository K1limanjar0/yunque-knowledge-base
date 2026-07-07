from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlmodel import Session, select

from app.database import get_session
from app.models import ContentComment, ContentLike, InteractionTargetType, Note, User
from app.schemas import DashboardPageRank, DashboardRead
from app.security import get_current_user

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


def page_rank_from_row(row: tuple[Note, int, int]) -> DashboardPageRank:
    page, like_count, comment_count = row
    return DashboardPageRank(
        page_id=page.id,
        knowledge_base_id=page.knowledge_base_id,
        title=page.title,
        view_count=page.view_count,
        like_count=int(like_count or 0),
        comment_count=int(comment_count or 0),
        updated_at=page.updated_at,
    )


def ranked_pages_statement():
    like_counts = (
        select(ContentLike.target_id, func.count(ContentLike.id).label("like_count"))
        .where(ContentLike.target_type == InteractionTargetType.page)
        .group_by(ContentLike.target_id)
        .subquery()
    )
    comment_counts = (
        select(ContentComment.target_id, func.count(ContentComment.id).label("comment_count"))
        .where(
            ContentComment.target_type == InteractionTargetType.page,
            ContentComment.deleted_at.is_(None),
        )
        .group_by(ContentComment.target_id)
        .subquery()
    )
    return (
        select(
            Note,
            func.coalesce(like_counts.c.like_count, 0),
            func.coalesce(comment_counts.c.comment_count, 0),
        )
        .outerjoin(like_counts, like_counts.c.target_id == Note.id)
        .outerjoin(comment_counts, comment_counts.c.target_id == Note.id)
        .where(
            Note.deleted_at.is_(None),
            Note.archived_at.is_(None),
        )
    )


def like_count_expression():
    return func.coalesce(
        select(func.count(ContentLike.id))
        .where(
            ContentLike.target_type == InteractionTargetType.page,
            ContentLike.target_id == Note.id,
        )
        .correlate(Note)
        .scalar_subquery(),
        0,
    )


@router.get("", response_model=DashboardRead)
def get_dashboard(
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> DashboardRead:
    base = ranked_pages_statement()
    top_by_views = session.exec(
        base.order_by(Note.view_count.desc(), Note.updated_at.desc(), Note.id.desc()).limit(10)
    ).all()
    top_by_likes = session.exec(
        base.order_by(
            like_count_expression().desc(),
            Note.view_count.desc(),
            Note.updated_at.desc(),
            Note.id.desc(),
        ).limit(10)
    ).all()

    return DashboardRead(
        top_by_views=[page_rank_from_row(row) for row in top_by_views],
        top_by_likes=[page_rank_from_row(row) for row in top_by_likes],
    )
