from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import User
from app.schemas import AssistantRequest
from app.services.ai_agent import generate_proactive_recommendations, process_ai_instruction

router = APIRouter(prefix="/api/assistant", tags=["AI Assistant"])


@router.post("/chat")
async def chat_with_assistant(
    payload: AssistantRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await process_ai_instruction(db, current_user, payload.instruction)


@router.get("/recommendations")
def get_recommendations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return {"recommendations": generate_proactive_recommendations(db, current_user.id)}
