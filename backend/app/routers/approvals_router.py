from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import ApprovalRequest, User
from app.schemas import ApprovalDecision, ApprovalEdit, ApprovalOut
from app.services.approval_service import execute_approved_action, reject_approval_action
from app.services.audit_service import log_activity

router = APIRouter(prefix="/api/approvals", tags=["Human Approval Center"])


@router.get("", response_model=list[ApprovalOut])
def list_approvals(
    status: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(ApprovalRequest).filter(ApprovalRequest.user_id == current_user.id)
    if status:
        q = q.filter(ApprovalRequest.status == status)
    return q.order_by(ApprovalRequest.created_at.desc()).all()


@router.put("/{approval_id}", response_model=ApprovalOut)
def edit_approval_request(
    approval_id: int,
    payload: ApprovalEdit,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = (
        db.query(ApprovalRequest)
        .filter(ApprovalRequest.id == approval_id, ApprovalRequest.user_id == current_user.id)
        .first()
    )
    if not req:
        raise HTTPException(status_code=404, detail="Approval request not found")
    if req.status != "pending":
        raise HTTPException(status_code=400, detail="Only pending approval requests can be edited.")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(req, k, v)
    log_activity(
        db,
        current_user.id,
        "approval_edited",
        "approvals",
        f"Edited proposed details for '{req.title}' prior to decision.",
        req.entity_type,
        req.entity_id,
    )
    db.commit()
    db.refresh(req)
    return req


@router.post("/{approval_id}/approve", response_model=ApprovalOut)
def approve_request(
    approval_id: int,
    payload: ApprovalDecision | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = (
        db.query(ApprovalRequest)
        .filter(ApprovalRequest.id == approval_id, ApprovalRequest.user_id == current_user.id)
        .first()
    )
    if not req:
        raise HTTPException(status_code=404, detail="Approval request not found")
    execute_approved_action(
        db=db,
        approval=req,
        user_id=current_user.id,
        reviewer_notes=payload.reviewer_notes if payload else None,
        edited_payload=payload.edited_payload if payload else None,
    )
    db.commit()
    db.refresh(req)
    return req


@router.post("/{approval_id}/reject", response_model=ApprovalOut)
def reject_request(
    approval_id: int,
    payload: ApprovalDecision | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    req = (
        db.query(ApprovalRequest)
        .filter(ApprovalRequest.id == approval_id, ApprovalRequest.user_id == current_user.id)
        .first()
    )
    if not req:
        raise HTTPException(status_code=404, detail="Approval request not found")
    reject_approval_action(
        db=db,
        approval=req,
        user_id=current_user.id,
        reviewer_notes=payload.reviewer_notes if payload else None,
    )
    db.commit()
    db.refresh(req)
    return req
