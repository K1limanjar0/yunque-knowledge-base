from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlmodel import Session, select

from app.database import get_session
from app.models import PartyInvitation, User
from app.schemas import PartyInvitationCreate, PartyInvitationRead, PartyInvitationUpdate
from app.security import get_current_user

router = APIRouter(prefix="/api/party-invitations", tags=["party-invitations"])


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def get_invitation_or_404(session: Session, invitation_id: int) -> PartyInvitation:
    invitation = session.get(PartyInvitation, invitation_id)
    if invitation is None or invitation.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Party invitation not found")
    return invitation


@router.get("", response_model=list[PartyInvitationRead])
def list_party_invitations(
    _: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> list[PartyInvitation]:
    return list(
        session.exec(
            select(PartyInvitation)
            .where(PartyInvitation.deleted_at.is_(None))
            .order_by(PartyInvitation.party_time.is_(None), PartyInvitation.party_time, PartyInvitation.id.desc())
        ).all()
    )


@router.post("", response_model=PartyInvitationRead)
def create_party_invitation(
    payload: PartyInvitationCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> PartyInvitation:
    now = utc_now()
    invitation = PartyInvitation(
        title=payload.title.strip(),
        location=payload.location.strip(),
        party_time=payload.party_time,
        host_name=payload.host_name.strip(),
        status=payload.status,
        description=payload.description,
        created_by=current_user.id,
        updated_by=current_user.id,
        created_at=now,
        updated_at=now,
    )
    session.add(invitation)
    session.commit()
    session.refresh(invitation)
    return invitation


@router.patch("/{invitation_id}", response_model=PartyInvitationRead)
def update_party_invitation(
    invitation_id: int,
    payload: PartyInvitationUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> PartyInvitation:
    invitation = get_invitation_or_404(session, invitation_id)
    updates = payload.model_dump(exclude_unset=True)
    for field in ("title", "location", "host_name"):
        if field in updates and updates[field] is not None:
            updates[field] = updates[field].strip()
    for key, value in updates.items():
        setattr(invitation, key, value)
    invitation.updated_by = current_user.id
    invitation.updated_at = utc_now()
    session.add(invitation)
    session.commit()
    session.refresh(invitation)
    return invitation


@router.delete("/{invitation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_party_invitation(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> Response:
    invitation = get_invitation_or_404(session, invitation_id)
    now = utc_now()
    invitation.deleted_at = now
    invitation.updated_by = current_user.id
    invitation.updated_at = now
    session.add(invitation)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
