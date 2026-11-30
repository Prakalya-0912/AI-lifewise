from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import create_access_token, get_current_user, hash_password, verify_password
from app.database import get_db
from app.models import User
from app.schemas import PasswordChange, TokenOut, UserLogin, UserOut, UserRegister, UserUpdate
from app.seed import seed_demo_data_for_user
from app.services.audit_service import create_notification, log_activity

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="An account with this email already exists.")

    user = User(
        full_name=payload.full_name.strip(),
        email=payload.email.lower().strip(),
        password_hash=hash_password(payload.password),
        phone=payload.phone,
        address=payload.address,
        currency=payload.currency,
        timezone=payload.timezone,
        theme_preference="light",
        preferences={
            "require_approval_for_payments": True,
            "require_approval_for_bookings": True,
            "email_reminders": True,
            "ai_proactive_insights": True,
        },
    )
    db.add(user)
    db.flush()

    log_activity(
        db=db,
        user_id=user.id,
        action="user_registered",
        module="auth",
        entity_type="users",
        entity_id=user.id,
        details=f"Registered account for {user.email}.",
        actor="user",
    )
    create_notification(
        db=db,
        user_id=user.id,
        title="Welcome to LIFEWISE AI",
        message="Your smart life administration agent is ready. Try asking the AI Assistant to pay a bill or plan a trip.",
        notif_type="success",
        module="system",
        link="/assistant",
    )
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email)
    return TokenOut(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=TokenOut)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    log_activity(
        db=db,
        user_id=user.id,
        action="user_login",
        module="auth",
        entity_type="users",
        entity_id=user.id,
        details=f"Signed in as {user.email}.",
        actor="user",
    )
    db.commit()
    token = create_access_token(user.id, user.email)
    return TokenOut(access_token=token, user=UserOut.model_validate(user))


@router.post("/demo-login", response_model=TokenOut)
def demo_login(db: Session = Depends(get_db)):
    """One-click demo sign-in using seeded demo user."""
    demo_email = "demo@lifewise.ai"
    user = db.query(User).filter(User.email == demo_email).first()
    if not user:
        user = User(
            full_name="Alex Morgan",
            email=demo_email,
            password_hash=hash_password("DemoPass123!"),
            phone="+1 (555) 234-8910",
            address="742 Evergreen Terrace, Suite 4B, Austin, TX 78701",
            currency="USD",
            timezone="America/Chicago",
            theme_preference="light",
            preferences={
                "require_approval_for_payments": True,
                "require_approval_for_bookings": True,
                "email_reminders": True,
                "ai_proactive_insights": True,
            },
        )
        db.add(user)
        db.flush()
        seed_demo_data_for_user(db, user.id)
        db.commit()
        db.refresh(user)

    token = create_access_token(user.id, user.email)
    return TokenOut(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.put("/me", response_model=UserOut)
def update_me(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    for field in ["full_name", "phone", "address", "currency", "timezone", "theme_preference", "preferences"]:
        val = getattr(payload, field)
        if val is not None:
            setattr(current_user, field, val)

    log_activity(
        db=db,
        user_id=current_user.id,
        action="profile_updated",
        module="settings",
        entity_type="users",
        entity_id=current_user.id,
        details="Updated user profile and preferences.",
        actor="user",
    )
    db.commit()
    db.refresh(current_user)
    return current_user


@router.post("/change-password")
def change_password(
    payload: PasswordChange,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    current_user.password_hash = hash_password(payload.new_password)
    log_activity(
        db=db,
        user_id=current_user.id,
        action="password_changed",
        module="settings",
        entity_type="users",
        entity_id=current_user.id,
        details="Account password updated securely.",
        actor="user",
    )
    db.commit()
    return {"message": "Password updated successfully."}
