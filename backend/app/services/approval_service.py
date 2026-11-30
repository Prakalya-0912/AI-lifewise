from datetime import date, datetime, timedelta
from decimal import Decimal
import secrets
from typing import Any, Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models import (
    ApprovalRequest,
    Bill,
    Booking,
    Form,
    GroceryList,
    Subscription,
    Task,
    TravelPlan,
)
from app.services.audit_service import create_notification, log_activity


def create_approval_request(
    db: Session,
    user_id: int,
    action_type: str,
    entity_type: str,
    entity_id: Optional[int],
    title: str,
    description: str,
    estimated_cost: Decimal | float,
    consequences: str,
    proposed_payload: Optional[dict[str, Any]] = None,
    ai_reasoning: Optional[str] = None,
) -> ApprovalRequest:
    req = ApprovalRequest(
        user_id=user_id,
        action_type=action_type,
        entity_type=entity_type,
        entity_id=entity_id,
        title=title,
        description=description,
        estimated_cost=Decimal(str(estimated_cost)),
        consequences=consequences,
        proposed_payload=proposed_payload or {},
        ai_reasoning=ai_reasoning,
        status="pending",
    )
    db.add(req)
    db.flush()

    create_notification(
        db=db,
        user_id=user_id,
        title="Approval Required",
        message=f"{title} (${float(estimated_cost):.2f}) is awaiting your decision.",
        notif_type="approval",
        module="approvals",
        link="/approvals",
    )
    log_activity(
        db=db,
        user_id=user_id,
        action="approval_requested",
        module="approvals",
        entity_type=entity_type,
        entity_id=entity_id,
        details=f"Prepared '{title}' for human approval (estimated cost: ${float(estimated_cost):.2f}).",
        metadata={"approval_id": req.id, "action_type": action_type},
        actor="ai_agent",
    )
    return req


def execute_approved_action(
    db: Session,
    approval: ApprovalRequest,
    user_id: int,
    reviewer_notes: Optional[str] = None,
    edited_payload: Optional[dict[str, Any]] = None,
) -> ApprovalRequest:
    """Execute the underlying action ONLY after explicit human approval."""
    if approval.status != "pending":
        raise HTTPException(status_code=400, detail="Approval request has already been processed.")

    payload = dict(approval.proposed_payload or {})
    if edited_payload:
        payload.update(edited_payload)
        approval.proposed_payload = payload

    now = datetime.now()
    action = approval.action_type
    result_summary = ""

    if action == "pay_bill":
        bill = db.query(Bill).filter(Bill.id == approval.entity_id, Bill.user_id == user_id).first()
        if not bill:
            raise HTTPException(status_code=404, detail="Target bill not found")
        if "amount" in payload:
            bill.amount = Decimal(str(payload["amount"]))
        bill.status = "paid"
        bill.paid_at = now
        result_summary = f"Paid bill '{bill.title}' (${float(bill.amount):.2f}) to {bill.provider}."

    elif action == "renew_subscription":
        sub = (
            db.query(Subscription)
            .filter(Subscription.id == approval.entity_id, Subscription.user_id == user_id)
            .first()
        )
        if not sub:
            raise HTTPException(status_code=404, detail="Subscription not found")
        days = {"monthly": 30, "quarterly": 90, "yearly": 365}.get(sub.billing_cycle, 30)
        base_date = max(sub.renewal_date, date.today())
        sub.renewal_date = base_date + timedelta(days=days)
        if "cost" in payload:
            sub.cost = Decimal(str(payload["cost"]))
        sub.status = "active"
        result_summary = (
            f"Renewed subscription '{sub.name}' (${float(sub.cost):.2f}). "
            f"Next renewal: {sub.renewal_date.isoformat()}."
        )

    elif action == "cancel_subscription":
        sub = (
            db.query(Subscription)
            .filter(Subscription.id == approval.entity_id, Subscription.user_id == user_id)
            .first()
        )
        if not sub:
            raise HTTPException(status_code=404, detail="Subscription not found")
        sub.status = "cancelled"
        result_summary = f"Cancelled subscription '{sub.name}' with {sub.provider}."

    elif action == "submit_form":
        form = db.query(Form).filter(Form.id == approval.entity_id, Form.user_id == user_id).first()
        if not form:
            raise HTTPException(status_code=404, detail="Form not found")
        if "fields_data" in payload and isinstance(payload["fields_data"], dict):
            form.fields_data = payload["fields_data"]
        form.status = "submitted"
        form.submitted_at = now
        result_summary = f"Submitted form '{form.title}' ({form.form_type})."

    elif action == "confirm_booking":
        booking = (
            db.query(Booking)
            .filter(Booking.id == approval.entity_id, Booking.user_id == user_id)
            .first()
        )
        if not booking:
            raise HTTPException(status_code=404, detail="Booking not found")
        if "booking_datetime" in payload and payload["booking_datetime"]:
            try:
                booking.booking_datetime = datetime.fromisoformat(str(payload["booking_datetime"]))
            except ValueError:
                pass
        if "location" in payload:
            booking.location = str(payload["location"])
        booking.status = "confirmed"
        if not booking.confirmation_code:
            booking.confirmation_code = f"LW-{secrets.token_hex(3).upper()}"
        result_summary = (
            f"Confirmed booking '{booking.title}' with {booking.provider} "
            f"(Confirmation: {booking.confirmation_code})."
        )

    elif action == "cancel_booking":
        booking = (
            db.query(Booking)
            .filter(Booking.id == approval.entity_id, Booking.user_id == user_id)
            .first()
        )
        if not booking:
            raise HTTPException(status_code=404, detail="Booking not found")
        booking.status = "cancelled"
        result_summary = f"Cancelled booking '{booking.title}' with {booking.provider}."

    elif action == "book_travel":
        plan = (
            db.query(TravelPlan)
            .filter(TravelPlan.id == approval.entity_id, TravelPlan.user_id == user_id)
            .first()
        )
        if not plan:
            raise HTTPException(status_code=404, detail="Travel plan not found")
        plan.status = "booked"
        result_summary = f"Booked travel plan '{plan.title}' to {plan.destination}."

    elif action == "place_grocery_order":
        glist = (
            db.query(GroceryList)
            .filter(GroceryList.id == approval.entity_id, GroceryList.user_id == user_id)
            .first()
        )
        if not glist:
            raise HTTPException(status_code=404, detail="Grocery list not found")
        glist.status = "ordered"
        for item in glist.items:
            item.purchase_frequency = (item.purchase_frequency or 0) + 1
        result_summary = (
            f"Placed grocery order for '{glist.title}' "
            f"(${float(glist.estimated_total):.2f}, {len(glist.items)} items)."
        )

    elif action == "create_task":
        due = None
        if payload.get("due_date"):
            try:
                due = date.fromisoformat(str(payload["due_date"])[:10])
            except ValueError:
                due = None
        task = Task(
            user_id=user_id,
            title=payload.get("title") or approval.title,
            description=payload.get("description") or approval.description,
            category=payload.get("category") or "general",
            priority=payload.get("priority") or "medium",
            due_date=due,
            ai_generated=True,
            ai_recommendation=approval.ai_reasoning,
        )
        db.add(task)
        db.flush()
        approval.entity_id = task.id
        result_summary = f"Created approved task '{task.title}'."

    else:
        result_summary = f"Executed approved action '{approval.title}'."

    approval.status = "approved"
    approval.reviewer_notes = reviewer_notes
    approval.reviewed_at = now

    log_activity(
        db=db,
        user_id=user_id,
        action=f"approved_{action}",
        module=approval.entity_type,
        entity_type=approval.entity_type,
        entity_id=approval.entity_id,
        details=result_summary,
        metadata={"approval_id": approval.id, "reviewer_notes": reviewer_notes},
        actor="user",
    )
    create_notification(
        db=db,
        user_id=user_id,
        title="Action Executed",
        message=result_summary,
        notif_type="success",
        module=approval.entity_type,
        link="/activity",
    )
    return approval


def reject_approval_action(
    db: Session,
    approval: ApprovalRequest,
    user_id: int,
    reviewer_notes: Optional[str] = None,
) -> ApprovalRequest:
    if approval.status != "pending":
        raise HTTPException(status_code=400, detail="Approval request has already been processed.")

    now = datetime.now()
    approval.status = "rejected"
    approval.reviewer_notes = reviewer_notes
    approval.reviewed_at = now

    # Revert entity pending status where appropriate
    if approval.entity_id:
        if approval.action_type == "pay_bill":
            bill = db.query(Bill).filter(Bill.id == approval.entity_id, Bill.user_id == user_id).first()
            if bill and bill.status == "pending_approval":
                bill.status = "overdue" if bill.due_date < date.today() else "upcoming"
        elif approval.action_type in ("renew_subscription", "cancel_subscription"):
            sub = (
                db.query(Subscription)
                .filter(Subscription.id == approval.entity_id, Subscription.user_id == user_id)
                .first()
            )
            if sub and sub.status in ("pending_renewal", "pending_cancellation"):
                sub.status = "active"
        elif approval.action_type == "submit_form":
            form = db.query(Form).filter(Form.id == approval.entity_id, Form.user_id == user_id).first()
            if form and form.status == "pending_approval":
                form.status = "ready_for_review"
        elif approval.action_type == "confirm_booking":
            booking = (
                db.query(Booking)
                .filter(Booking.id == approval.entity_id, Booking.user_id == user_id)
                .first()
            )
            if booking and booking.status == "pending_approval":
                booking.status = "draft"
        elif approval.action_type == "cancel_booking":
            booking = (
                db.query(Booking)
                .filter(Booking.id == approval.entity_id, Booking.user_id == user_id)
                .first()
            )
            if booking and booking.status == "pending_cancellation":
                booking.status = "confirmed"
        elif approval.action_type == "book_travel":
            plan = (
                db.query(TravelPlan)
                .filter(TravelPlan.id == approval.entity_id, TravelPlan.user_id == user_id)
                .first()
            )
            if plan and plan.status == "pending_approval":
                plan.status = "draft"
        elif approval.action_type == "place_grocery_order":
            glist = (
                db.query(GroceryList)
                .filter(GroceryList.id == approval.entity_id, GroceryList.user_id == user_id)
                .first()
            )
            if glist and glist.status == "pending_approval":
                glist.status = "active"

    log_activity(
        db=db,
        user_id=user_id,
        action=f"rejected_{approval.action_type}",
        module="approvals",
        entity_type=approval.entity_type,
        entity_id=approval.entity_id,
        details=f"Rejected proposed action '{approval.title}'. Notes: {reviewer_notes or 'None'}.",
        metadata={"approval_id": approval.id},
        actor="user",
    )
    create_notification(
        db=db,
        user_id=user_id,
        title="Action Rejected",
        message=f"'{approval.title}' was rejected and no changes were executed.",
        notif_type="info",
        module="approvals",
        link="/approvals",
    )
    return approval
