from sqlmodel import Session, select

from app.models import User, UserRole
from app.security import hash_password


def ensure_default_admin(session: Session) -> None:
    existing_admin = session.exec(
        select(User).where(User.role == UserRole.admin, User.is_active.is_(True))
    ).first()
    if existing_admin is not None:
        return

    default_admin = session.exec(select(User).where(User.username == "admin")).first()
    if default_admin is not None:
        default_admin.display_name = default_admin.display_name or "管理员"
        default_admin.password_hash = hash_password("admin123")
        default_admin.role = UserRole.admin
        default_admin.is_active = True
        session.add(default_admin)
        session.commit()
        session.refresh(default_admin)
        return

    admin = User(
        username="admin",
        display_name="管理员",
        password_hash=hash_password("admin123"),
        role=UserRole.admin,
    )
    session.add(admin)
    session.commit()
    session.refresh(admin)
