from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import TravelPlan, User
from app.schemas import TravelGenerateRequest, TravelPlanOut, TravelPlanUpdate
from app.services.ai_agent import _build_travel_itinerary
from app.services.approval_service import create_approval_request
from app.services.audit_service import log_activity

router = APIRouter(prefix="/api/travel", tags=["Travel Planner"])


@router.get("", response_model=list[TravelPlanOut])
def list_travel_plans(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(TravelPlan)
        .filter(TravelPlan.user_id == current_user.id)
        .order_by(TravelPlan.start_date.asc())
        .all()
    )


@router.post("/generate", response_model=TravelPlanOut, status_code=201)
def generate_travel_plan(
    payload: TravelGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.end_date < payload.start_date:
        raise HTTPException(status_code=400, detail="End date must be on or after start date.")

    itinerary, transports, stays, est_cost = _build_travel_itinerary(
        payload.destination,
        payload.start_date,
        payload.end_date,
        float(payload.budget),
        payload.preferences,
    )
    days = (payload.end_date - payload.start_date).days + 1
    plan = TravelPlan(
        user_id=current_user.id,
        title=payload.title or f"{payload.destination} ({days}-Day Trip)",
        destination=payload.destination,
        start_date=payload.start_date,
        end_date=payload.end_date,
        budget=payload.budget,
        estimated_cost=Decimal(str(est_cost)),
        preferences=payload.preferences,
        itinerary=itinerary,
        transport_options=transports,
        accommodation_options=stays,
        status="draft",
    )
    db.add(plan)
    db.flush()
    log_activity(
        db,
        current_user.id,
        "travel_plan_generated",
        "travel",
        f"Generated {days}-day itinerary for {plan.destination} (est. ${est_cost:.2f}).",
        "travel_plans",
        plan.id,
        actor="ai_agent",
    )
    db.commit()
    db.refresh(plan)
    return plan


@router.put("/{plan_id}", response_model=TravelPlanOut)
def update_travel_plan(
    plan_id: int,
    payload: TravelPlanUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plan = db.query(TravelPlan).filter(TravelPlan.id == plan_id, TravelPlan.user_id == current_user.id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Travel plan not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(plan, k, v)
    log_activity(db, current_user.id, "travel_plan_updated", "travel", f"Updated travel plan '{plan.title}'.", "travel_plans", plan.id)
    db.commit()
    db.refresh(plan)
    return plan


@router.post("/{plan_id}/prepare-book")
def prepare_book_travel(
    plan_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plan = db.query(TravelPlan).filter(TravelPlan.id == plan_id, TravelPlan.user_id == current_user.id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Travel plan not found")
    if plan.status == "booked":
        raise HTTPException(status_code=400, detail="Travel plan is already booked.")
    plan.status = "pending_approval"
    req = create_approval_request(
        db=db,
        user_id=current_user.id,
        action_type="book_travel",
        entity_type="travel_plans",
        entity_id=plan.id,
        title=f"Book Travel Package: {plan.title}",
        description=f"Reserve transport and accommodation for {plan.destination} ({plan.start_date} to {plan.end_date}).",
        estimated_cost=float(plan.estimated_cost),
        consequences=f"Commits estimated travel expense of ${float(plan.estimated_cost):.2f} against your ${float(plan.budget):.2f} budget.",
        proposed_payload={"travel_plan_id": plan.id, "destination": plan.destination, "estimated_cost": float(plan.estimated_cost)},
        ai_reasoning="Travel reservations involve non-refundable tickets/hotel holds and require human authorization.",
    )
    db.commit()
    return {"message": "Travel reservation queued in Human Approval Center.", "approval_id": req.id}


@router.delete("/{plan_id}")
def delete_travel_plan(
    plan_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plan = db.query(TravelPlan).filter(TravelPlan.id == plan_id, TravelPlan.user_id == current_user.id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Travel plan not found")
    title = plan.title
    db.delete(plan)
    log_activity(db, current_user.id, "travel_plan_deleted", "travel", f"Deleted travel plan '{title}'.")
    db.commit()
    return {"message": "Travel plan deleted"}
