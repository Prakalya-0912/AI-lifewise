from datetime import date, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import Subscription, User
from app.schemas import SubscriptionCreate, SubscriptionOut, SubscriptionUpdate
from app.services.approval_service import create_approval_request
from app.services.audit_service import create_notification, log_activity

router = APIRouter(prefix="/api/subscriptions", tags=["Subscriptions"])


@router.get("", response_model=list[SubscriptionOut])
def list_subscriptions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Subscription)
        .filter(Subscription.user_id == current_user.id)
        .order_by(Subscription.renewal_date.asc())
        .all()
    )


@router.post("", response_model=SubscriptionOut, status_code=201)
def create_subscription(
    payload: SubscriptionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sub_status = "flagged_unused" if payload.usage_score < 35 else "active"
    sub = Subscription(user_id=current_user.id, status=sub_status, **payload.model_dump())
    db.add(sub)
    db.flush()
    log_activity(
        db,
        current_user.id,
        "subscription_created",
        "subscriptions",
        f"Added subscription '{sub.name}' (${float(sub.cost):.2f}/{sub.billing_cycle}).",
        "subscriptions",
        sub.id,
    )
    db.commit()
    db.refresh(sub)
    return sub


@router.put("/{sub_id}", response_model=SubscriptionOut)
def update_subscription(
    sub_id: int,
    payload: SubscriptionUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sub = db.query(Subscription).filter(Subscription.id == sub_id, Subscription.user_id == current_user.id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Subscription not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(sub, k, v)
    log_activity(db, current_user.id, "subscription_updated", "subscriptions", f"Updated subscription '{sub.name}'.", "subscriptions", sub.id)
    db.commit()
    db.refresh(sub)
    return sub


@router.post("/audit")
def audit_subscriptions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Detect unnecessary (low usage) and duplicate category/provider subscriptions and send reminders."""
    subs = db.query(Subscription).filter(Subscription.user_id == current_user.id, Subscription.status != "cancelled").all()
    category_map: dict[str, list[Subscription]] = {}
    flagged = []
    today = date.today()
    reminders = 0

    for s in subs:
        category_map.setdefault(s.category, []).append(s)

    for cat, items in category_map.items():
        if cat == "ott" and len(items) > 1:
            # Flag lowest usage OTT as potential duplicate
            sorted_items = sorted(items, key=lambda x: x.usage_score)
            for extra in sorted_items[:-1]:
                if extra.status == "active":
                    extra.status = "duplicate"
                flagged.append({"id": extra.id, "name": extra.name, "reason": "Multiple OTT subscriptions detected", "monthly_savings": float(extra.cost)})

    for s in subs:
        if s.usage_score < 35 and s.status == "active":
            s.status = "flagged_unused"
            flagged.append({"id": s.id, "name": s.name, "reason": f"Low usage score ({s.usage_score}%)", "monthly_savings": float(s.cost)})
        if s.renewal_date <= today + timedelta(days=7):
            create_notification(
                db,
                current_user.id,
                f"Renewal Alert: {s.name}",
                f"Renews on {s.renewal_date.isoformat()} for ${float(s.cost):.2f}.",
                "reminder",
                "subscriptions",
                "/subscriptions",
            )
            reminders += 1

    log_activity(
        db,
        current_user.id,
        "subscriptions_audited",
        "subscriptions",
        f"Audited {len(subs)} subscriptions: found {len(flagged)} optimization opportunities.",
        actor="ai_agent",
    )
    db.commit()
    return {"audited": len(subs), "flagged": flagged, "reminders_sent": reminders}


@router.post("/{sub_id}/prepare-renewal")
def prepare_renewal(
    sub_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sub = db.query(Subscription).filter(Subscription.id == sub_id, Subscription.user_id == current_user.id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Subscription not found")
    sub.status = "pending_renewal"
    req = create_approval_request(
        db=db,
        user_id=current_user.id,
        action_type="renew_subscription",
        entity_type="subscriptions",
        entity_id=sub.id,
        title=f"Renew {sub.name} ({sub.billing_cycle})",
        description=f"Authorize renewal of {sub.name} with {sub.provider} for ${float(sub.cost):.2f}.",
        estimated_cost=float(sub.cost),
        consequences=f"${float(sub.cost):.2f} will be billed for the upcoming {sub.billing_cycle} period.",
        proposed_payload={"subscription_id": sub.id, "name": sub.name, "cost": float(sub.cost), "billing_cycle": sub.billing_cycle},
        ai_reasoning=f"Current usage score is {sub.usage_score}% and renewal date is {sub.renewal_date.isoformat()}.",
    )
    db.commit()
    return {"message": "Renewal queued in Human Approval Center.", "approval_id": req.id}


@router.post("/{sub_id}/prepare-cancellation")
def prepare_cancellation(
    sub_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sub = db.query(Subscription).filter(Subscription.id == sub_id, Subscription.user_id == current_user.id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Subscription not found")
    sub.status = "pending_cancellation"
    req = create_approval_request(
        db=db,
        user_id=current_user.id,
        action_type="cancel_subscription",
        entity_type="subscriptions",
        entity_id=sub.id,
        title=f"Cancel {sub.name} ({sub.provider})",
        description=f"Terminate recurring subscription {sub.name} (${float(sub.cost):.2f}/{sub.billing_cycle}).",
        estimated_cost=0.0,
        consequences=f"Access to {sub.name} ends at cycle close. Saves ${float(sub.cost):.2f}/{sub.billing_cycle}.",
        proposed_payload={"subscription_id": sub.id, "name": sub.name, "provider": sub.provider},
        ai_reasoning=f"Cancellation requested; usage score was {sub.usage_score}%.",
    )
    db.commit()
    return {"message": "Cancellation queued in Human Approval Center.", "approval_id": req.id}


@router.delete("/{sub_id}")
def delete_subscription(
    sub_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sub = db.query(Subscription).filter(Subscription.id == sub_id, Subscription.user_id == current_user.id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Subscription not found")
    name = sub.name
    db.delete(sub)
    log_activity(db, current_user.id, "subscription_deleted", "subscriptions", f"Deleted subscription '{name}'.")
    db.commit()
    return {"message": "Subscription deleted"}
