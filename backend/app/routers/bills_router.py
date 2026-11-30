from datetime import date, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import Bill, User
from app.schemas import BillCreate, BillOut, BillUpdate
from app.services.approval_service import create_approval_request
from app.services.audit_service import create_notification, log_activity

router = APIRouter(prefix="/api/bills", tags=["Bills"])


@router.get("", response_model=list[BillOut])
def list_bills(
    status: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    today = date.today()
    bills = db.query(Bill).filter(Bill.user_id == current_user.id).order_by(Bill.due_date.asc()).all()
    dirty = False
    for b in bills:
        if b.status == "upcoming" and b.due_date < today:
            b.status = "overdue"
            dirty = True
    if dirty:
        db.commit()
    if status:
        return [b for b in bills if b.status == status]
    return bills


@router.post("", response_model=BillOut, status_code=201)
def create_bill(
    payload: BillCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    status_val = "overdue" if payload.due_date < date.today() else "upcoming"
    bill = Bill(user_id=current_user.id, status=status_val, **payload.model_dump())
    db.add(bill)
    db.flush()
    log_activity(
        db,
        current_user.id,
        "bill_created",
        "bills",
        f"Added {bill.category} bill '{bill.title}' (${float(bill.amount):.2f}) due {bill.due_date}.",
        "bills",
        bill.id,
    )
    if bill.due_date <= date.today() + timedelta(days=5):
        create_notification(
            db,
            current_user.id,
            "Upcoming Bill Reminder",
            f"{bill.title} (${float(bill.amount):.2f}) is due on {bill.due_date.isoformat()}.",
            "reminder",
            "bills",
            "/bills",
        )
    db.commit()
    db.refresh(bill)
    return bill


@router.put("/{bill_id}", response_model=BillOut)
def update_bill(
    bill_id: int,
    payload: BillUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    bill = db.query(Bill).filter(Bill.id == bill_id, Bill.user_id == current_user.id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(bill, k, v)
    if bill.status in ("upcoming", "overdue"):
        bill.status = "overdue" if bill.due_date < date.today() else "upcoming"
    log_activity(db, current_user.id, "bill_updated", "bills", f"Updated bill '{bill.title}'.", "bills", bill.id)
    db.commit()
    db.refresh(bill)
    return bill


@router.post("/{bill_id}/prepare-payment")
def prepare_bill_payment(
    bill_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Prepare a bill payment in the Human Approval Center. Never pays directly without approval."""
    bill = db.query(Bill).filter(Bill.id == bill_id, Bill.user_id == current_user.id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    if bill.status == "paid":
        raise HTTPException(status_code=400, detail="Bill is already paid.")
    if bill.status == "pending_approval":
        raise HTTPException(status_code=400, detail="A payment approval request is already pending for this bill.")

    bill.status = "pending_approval"
    req = create_approval_request(
        db=db,
        user_id=current_user.id,
        action_type="pay_bill",
        entity_type="bills",
        entity_id=bill.id,
        title=f"Pay {bill.title} ({bill.provider})",
        description=f"Authorize payment of ${float(bill.amount):.2f} for {bill.title} (Account: {bill.account_number or 'N/A'}).",
        estimated_cost=float(bill.amount),
        consequences=f"${float(bill.amount):.2f} will be disbursed to {bill.provider}. This financial transaction is irreversible.",
        proposed_payload={
            "bill_id": bill.id,
            "provider": bill.provider,
            "amount": float(bill.amount),
            "due_date": bill.due_date.isoformat(),
        },
        ai_reasoning=f"Bill is currently '{'overdue' if bill.due_date < date.today() else 'upcoming'}' with due date {bill.due_date.isoformat()}.",
    )
    db.commit()
    return {"message": "Payment prepared and sent to Human Approval Center.", "approval_id": req.id}


@router.post("/reminders/scan")
def generate_bill_reminders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    today = date.today()
    soon = today + timedelta(days=7)
    bills = db.query(Bill).filter(Bill.user_id == current_user.id, Bill.status.in_(["upcoming", "overdue"])).all()
    count = 0
    for b in bills:
        if b.due_date <= soon:
            create_notification(
                db,
                current_user.id,
                f"{'OVERDUE' if b.due_date < today else 'Due Soon'}: {b.title}",
                f"${float(b.amount):.2f} to {b.provider} due on {b.due_date.isoformat()}.",
                "alert" if b.due_date < today else "reminder",
                "bills",
                "/bills",
            )
            count += 1
    db.commit()
    return {"reminders_generated": count}


@router.delete("/{bill_id}")
def delete_bill(
    bill_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    bill = db.query(Bill).filter(Bill.id == bill_id, Bill.user_id == current_user.id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    title = bill.title
    db.delete(bill)
    log_activity(db, current_user.id, "bill_deleted", "bills", f"Deleted bill '{title}'.")
    db.commit()
    return {"message": "Bill deleted"}
