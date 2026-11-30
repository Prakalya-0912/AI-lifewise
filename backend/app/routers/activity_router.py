from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import ActivityLog, User
from app.schemas import ActivityLogOut

router = APIRouter(prefix="/api/activity", tags=["Activity History"])


@router.get("", response_model=list[ActivityLogOut])
def list_activity_logs(
    module: str | None = None,
    actor: str | None = None,
    limit: int = 100,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(ActivityLog).filter(ActivityLog.user_id == current_user.id)
    if module:
        q = q.filter(ActivityLog.module == module)
    if actor:
        q = q.filter(ActivityLog.actor == actor)
    return q.order_by(ActivityLog.created_at.desc()).limit(min(limit, 300)).all()
