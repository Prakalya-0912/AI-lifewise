from typing import Any, Optional
from sqlalchemy.orm import Session

from app.models import ActivityLog, Notification


def log_activity(
    db: Session,
    user_id: int,
    action: str,
    module: str,
    details: str,
    entity_type: Optional[str] = None,
    entity_id: Optional[int] = None,
    metadata: Optional[dict[str, Any]] = None,
    actor: str = "user",
) -> ActivityLog:
    entry = ActivityLog(
        user_id=user_id,
        action=action,
        module=module,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details,
        metadata_json=metadata,
        actor=actor,
    )
    db.add(entry)
    return entry


def create_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    notif_type: str = "info",
    module: str = "system",
    link: str = "/dashboard",
) -> Notification:
    notif = Notification(
        user_id=user_id,
        title=title,
        message=message,
        type=notif_type,
        module=module,
        link=link,
    )
    db.add(notif)
    return notif
