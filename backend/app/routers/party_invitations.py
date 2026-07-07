from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlmodel import Session, select

from app.database import get_session
from app.models import PartyInvitation, PartyParticipant, User
from app.schemas import PartyInvitationCreate, PartyInvitationRead, PartyInvitationUpdate, PartyParticipantRead
from app.security import get_current_user

router = APIRouter(prefix="/api/party-invitations", tags=["party-invitations"])


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def get_invitation_or_404(session: Session, invitation_id: int) -> PartyInvitation:
    invitation = session.get(PartyInvitation, invitation_id)
    if invitation is None or invitation.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Party invitation not found")
    return invitation


def to_invitation_read(
    invitation: PartyInvitation,
    session: Session,
    current_user: User,
) -> PartyInvitationRead:
    rows = session.exec(
        select(PartyParticipant, User)
        .join(User, PartyParticipant.user_id == User.id)
        .where(PartyParticipant.invitation_id == invitation.id)
        .order_by(PartyParticipant.confirmed_at, PartyParticipant.id)
    ).all()
    participants = [
        PartyParticipantRead(
            id=participant.id,
            user_id=participant.user_id,
            display_name=user.display_name,
            avatar_url=user.avatar_url,
            confirmed_at=participant.confirmed_at,
        )
        for participant, user in rows
    ]

    data = PartyInvitationRead.model_validate(invitation).model_dump()
    data["participant_count"] = len(participants)
    data["is_confirmed_by_me"] = any(participant.user_id == current_user.id for participant in participants)
    data["participants"] = participants
    return PartyInvitationRead(**data)


@router.get("", response_model=list[PartyInvitationRead])
def list_party_invitations(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> list[PartyInvitationRead]:
    invitations = list(
        session.exec(
            select(PartyInvitation)
            .where(PartyInvitation.deleted_at.is_(None))
            .order_by(PartyInvitation.party_time.is_(None), PartyInvitation.party_time, PartyInvitation.id.desc())
        ).all()
    )
    return [to_invitation_read(invitation, session, current_user) for invitation in invitations]


@router.post("", response_model=PartyInvitationRead)
def create_party_invitation(
    payload: PartyInvitationCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> PartyInvitationRead:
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
    return to_invitation_read(invitation, session, current_user)


@router.patch("/{invitation_id}", response_model=PartyInvitationRead)
def update_party_invitation(
    invitation_id: int,
    payload: PartyInvitationUpdate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> PartyInvitationRead:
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
    return to_invitation_read(invitation, session, current_user)


@router.post("/{invitation_id}/confirm", response_model=PartyInvitationRead)
def confirm_party_invitation(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> PartyInvitationRead:
    invitation = get_invitation_or_404(session, invitation_id)
    existing = session.exec(
        select(PartyParticipant).where(
            PartyParticipant.invitation_id == invitation_id,
            PartyParticipant.user_id == current_user.id,
        )
    ).first()
    if existing is None:
        session.add(
            PartyParticipant(
                invitation_id=invitation_id,
                user_id=current_user.id,
                confirmed_at=utc_now(),
            )
        )
        session.commit()
    return to_invitation_read(invitation, session, current_user)


@router.delete("/{invitation_id}/confirm", response_model=PartyInvitationRead)
def cancel_party_invitation_confirmation(
    invitation_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> PartyInvitationRead:
    invitation = get_invitation_or_404(session, invitation_id)
    existing = session.exec(
        select(PartyParticipant).where(
            PartyParticipant.invitation_id == invitation_id,
            PartyParticipant.user_id == current_user.id,
        )
    ).first()
    if existing is not None:
        session.delete(existing)
        session.commit()
    return to_invitation_read(invitation, session, current_user)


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
