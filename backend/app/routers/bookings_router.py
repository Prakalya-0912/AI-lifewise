from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import Booking, User
from app.schemas import BookingCreate, BookingOut, BookingUpdate
from app.services.approval_service import create_approval_request
from app.services.audit_service import log_activity

router = APIRouter(prefix="/api/bookings", tags=["Bookings"])


@router.get("", response_model=list[BookingOut])
def list_bookings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Booking)
        .filter(Booking.user_id == current_user.id)
        .order_by(Booking.booking_datetime.asc())
        .all()
    )


@router.post("", response_model=BookingOut, status_code=201)
def create_booking(
    payload: BookingCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = Booking(user_id=current_user.id, status="draft", **payload.model_dump())
    db.add(booking)
    db.flush()
    log_activity(
        db,
        current_user.id,
        "booking_drafted",
        "bookings",
        f"Prepared draft booking '{booking.title}' with {booking.provider}.",
        "bookings",
        booking.id,
    )
    db.commit()
    db.refresh(booking)
    return booking


@router.put("/{booking_id}", response_model=BookingOut)
def update_booking(
    booking_id: int,
    payload: BookingUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == booking_id, Booking.user_id == current_user.id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(booking, k, v)
    log_activity(db, current_user.id, "booking_updated", "bookings", f"Updated booking '{booking.title}'.", "bookings", booking.id)
    db.commit()
    db.refresh(booking)
    return booking


@router.post("/{booking_id}/prepare-confirm")
def prepare_confirm_booking(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == booking_id, Booking.user_id == current_user.id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if booking.status == "confirmed":
        raise HTTPException(status_code=400, detail="Booking is already confirmed.")
    booking.status = "pending_approval"
    req = create_approval_request(
        db=db,
        user_id=current_user.id,
        action_type="confirm_booking",
        entity_type="bookings",
        entity_id=booking.id,
        title=f"Confirm Booking: {booking.title}",
        description=f"Confirm {booking.category} with {booking.provider} on {booking.booking_datetime.strftime('%Y-%m-%d %H:%M')}.",
        estimated_cost=float(booking.estimated_cost),
        consequences=f"Reserves appointment slot at {booking.location or booking.provider} with estimated fee ${float(booking.estimated_cost):.2f}.",
        proposed_payload={
            "booking_id": booking.id,
            "provider": booking.provider,
            "location": booking.location,
            "booking_datetime": booking.booking_datetime.isoformat(),
        },
        ai_reasoning="Booking confirmations commit schedule and potential cancellation fees; requires human sign-off.",
    )
    db.commit()
    return {"message": "Booking confirmation queued in Human Approval Center.", "approval_id": req.id}


@router.post("/{booking_id}/prepare-cancel")
def prepare_cancel_booking(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == booking_id, Booking.user_id == current_user.id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if booking.status == "cancelled":
        raise HTTPException(status_code=400, detail="Booking is already cancelled.")
    booking.status = "pending_cancellation"
    req = create_approval_request(
        db=db,
        user_id=current_user.id,
        action_type="cancel_booking",
        entity_type="bookings",
        entity_id=booking.id,
        title=f"Cancel Booking: {booking.title}",
        description=f"Cancel appointment with {booking.provider} scheduled for {booking.booking_datetime.strftime('%Y-%m-%d %H:%M')}.",
        estimated_cost=0.0,
        consequences="Releases reserved appointment slot; provider cancellation policies may apply.",
        proposed_payload={"booking_id": booking.id, "provider": booking.provider},
        ai_reasoning="Booking cancellation is irreversible; requires human approval.",
    )
    db.commit()
    return {"message": "Booking cancellation queued in Human Approval Center.", "approval_id": req.id}


@router.delete("/{booking_id}")
def delete_booking(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == booking_id, Booking.user_id == current_user.id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    title = booking.title
    db.delete(booking)
    log_activity(db, current_user.id, "booking_deleted", "bookings", f"Deleted booking '{title}'.")
    db.commit()
    return {"message": "Booking deleted"}
