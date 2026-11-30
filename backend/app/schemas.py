from datetime import date, datetime
from decimal import Decimal
from typing import Any, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ORMBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- Auth & User ---
class UserRegister(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    phone: str = ""
    address: str = ""
    currency: str = "USD"
    timezone: str = "UTC"


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = None
    address: Optional[str] = None
    currency: Optional[str] = None
    timezone: Optional[str] = None
    theme_preference: Optional[str] = None
    preferences: Optional[dict[str, Any]] = None


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(min_length=6, max_length=128)


class UserOut(ORMBase):
    id: int
    full_name: str
    email: str
    phone: str
    address: str
    currency: str
    timezone: str
    theme_preference: str
    preferences: Optional[dict[str, Any]] = None
    created_at: datetime


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Tasks ---
class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: Optional[str] = None
    category: str = "general"
    priority: str = "medium"
    due_date: Optional[date] = None
    ai_generated: bool = False
    ai_recommendation: Optional[str] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    description: Optional[str] = None
    category: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None
    due_date: Optional[date] = None
    ai_recommendation: Optional[str] = None


class TaskOut(ORMBase):
    id: int
    user_id: int
    title: str
    description: Optional[str] = None
    category: str
    priority: str
    status: str
    due_date: Optional[date] = None
    ai_generated: bool
    ai_recommendation: Optional[str] = None
    created_at: datetime
    completed_at: Optional[datetime] = None


# --- Bills ---
class BillCreate(BaseModel):
    title: str = Field(min_length=1, max_length=180)
    provider: str = Field(min_length=1, max_length=140)
    category: str = "other"
    amount: Decimal = Field(gt=0)
    due_date: date
    account_number: str = ""
    auto_pay: bool = False
    notes: Optional[str] = None


class BillUpdate(BaseModel):
    title: Optional[str] = None
    provider: Optional[str] = None
    category: Optional[str] = None
    amount: Optional[Decimal] = Field(default=None, gt=0)
    due_date: Optional[date] = None
    account_number: Optional[str] = None
    auto_pay: Optional[bool] = None
    notes: Optional[str] = None


class BillOut(ORMBase):
    id: int
    user_id: int
    title: str
    provider: str
    category: str
    amount: float
    due_date: date
    status: str
    account_number: str
    auto_pay: bool
    notes: Optional[str] = None
    paid_at: Optional[datetime] = None
    created_at: datetime


# --- Subscriptions ---
class SubscriptionCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    provider: str = Field(min_length=1, max_length=140)
    category: str = "other"
    cost: Decimal = Field(gt=0)
    billing_cycle: str = "monthly"
    renewal_date: date
    usage_score: int = Field(default=80, ge=0, le=100)
    notes: Optional[str] = None


class SubscriptionUpdate(BaseModel):
    name: Optional[str] = None
    provider: Optional[str] = None
    category: Optional[str] = None
    cost: Optional[Decimal] = Field(default=None, gt=0)
    billing_cycle: Optional[str] = None
    renewal_date: Optional[date] = None
    usage_score: Optional[int] = Field(default=None, ge=0, le=100)
    notes: Optional[str] = None


class SubscriptionOut(ORMBase):
    id: int
    user_id: int
    name: str
    provider: str
    category: str
    cost: float
    billing_cycle: str
    renewal_date: date
    status: str
    usage_score: int
    notes: Optional[str] = None
    created_at: datetime


# --- Documents & Forms ---
class DocumentOut(ORMBase):
    id: int
    user_id: int
    filename: str
    original_filename: str
    file_type: str
    file_size: int
    extracted_text: Optional[str] = None
    extracted_fields: Optional[dict[str, Any]] = None
    ocr_status: str
    created_at: datetime


class FormCreate(BaseModel):
    document_id: Optional[int] = None
    form_type: str = Field(min_length=1, max_length=100)
    title: str = Field(min_length=1, max_length=200)
    fields_data: dict[str, Any]


class FormUpdate(BaseModel):
    title: Optional[str] = None
    form_type: Optional[str] = None
    fields_data: Optional[dict[str, Any]] = None
    status: Optional[str] = None


class FormOut(ORMBase):
    id: int
    user_id: int
    document_id: Optional[int] = None
    form_type: str
    title: str
    fields_data: dict[str, Any]
    status: str
    submitted_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


# --- Bookings ---
class BookingCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    category: str = "appointment"
    provider: str = Field(min_length=1, max_length=160)
    location: str = ""
    booking_datetime: datetime
    estimated_cost: Decimal = Field(default=Decimal("0.00"), ge=0)
    notes: Optional[str] = None


class BookingUpdate(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    provider: Optional[str] = None
    location: Optional[str] = None
    booking_datetime: Optional[datetime] = None
    estimated_cost: Optional[Decimal] = Field(default=None, ge=0)
    notes: Optional[str] = None


class BookingOut(ORMBase):
    id: int
    user_id: int
    title: str
    category: str
    provider: str
    location: str
    booking_datetime: datetime
    estimated_cost: float
    status: str
    confirmation_code: str
    notes: Optional[str] = None
    created_at: datetime


# --- Travel Plans ---
class TravelGenerateRequest(BaseModel):
    title: Optional[str] = None
    destination: str = Field(min_length=2, max_length=180)
    start_date: date
    end_date: date
    budget: Decimal = Field(gt=0)
    preferences: dict[str, Any] = Field(default_factory=dict)


class TravelPlanUpdate(BaseModel):
    title: Optional[str] = None
    destination: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    budget: Optional[Decimal] = Field(default=None, gt=0)
    preferences: Optional[dict[str, Any]] = None
    itinerary: Optional[list[dict[str, Any]]] = None
    transport_options: Optional[list[dict[str, Any]]] = None
    accommodation_options: Optional[list[dict[str, Any]]] = None


class TravelPlanOut(ORMBase):
    id: int
    user_id: int
    title: str
    destination: str
    start_date: date
    end_date: date
    budget: float
    estimated_cost: float
    preferences: Optional[dict[str, Any]] = None
    itinerary: Optional[list[dict[str, Any]]] = None
    transport_options: Optional[list[dict[str, Any]]] = None
    accommodation_options: Optional[list[dict[str, Any]]] = None
    status: str
    created_at: datetime


# --- Groceries ---
class GroceryItemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    category: Optional[str] = None
    quantity: Decimal = Field(default=Decimal("1.00"), gt=0)
    unit: str = "pcs"
    estimated_price: Decimal = Field(default=Decimal("0.00"), ge=0)


class GroceryItemUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    quantity: Optional[Decimal] = Field(default=None, gt=0)
    unit: Optional[str] = None
    estimated_price: Optional[Decimal] = Field(default=None, ge=0)
    is_checked: Optional[bool] = None


class GroceryItemOut(ORMBase):
    id: int
    list_id: int
    user_id: int
    name: str
    category: str
    quantity: float
    unit: str
    estimated_price: float
    is_checked: bool
    purchase_frequency: int
    created_at: datetime


class GroceryListCreate(BaseModel):
    title: str = Field(min_length=1, max_length=180)
    list_type: str = "weekly"


class GroceryListOut(ORMBase):
    id: int
    user_id: int
    title: str
    list_type: str
    status: str
    estimated_total: float
    created_at: datetime
    items: list[GroceryItemOut] = []


# --- Approvals ---
class ApprovalDecision(BaseModel):
    reviewer_notes: Optional[str] = None
    edited_payload: Optional[dict[str, Any]] = None


class ApprovalEdit(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    estimated_cost: Optional[Decimal] = Field(default=None, ge=0)
    proposed_payload: Optional[dict[str, Any]] = None


class ApprovalOut(ORMBase):
    id: int
    user_id: int
    action_type: str
    entity_type: str
    entity_id: Optional[int] = None
    title: str
    description: str
    estimated_cost: float
    consequences: str
    proposed_payload: Optional[dict[str, Any]] = None
    ai_reasoning: Optional[str] = None
    status: str
    reviewer_notes: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    created_at: datetime


# --- Activity & Notifications ---
class ActivityLogOut(ORMBase):
    id: int
    user_id: int
    action: str
    module: str
    entity_type: Optional[str] = None
    entity_id: Optional[int] = None
    details: str
    metadata_json: Optional[dict[str, Any]] = None
    actor: str
    created_at: datetime


class NotificationOut(ORMBase):
    id: int
    user_id: int
    title: str
    message: str
    type: str
    module: str
    is_read: bool
    link: str
    created_at: datetime


# --- AI Assistant ---
class AssistantRequest(BaseModel):
    instruction: str = Field(min_length=2, max_length=2000)
    context: Optional[dict[str, Any]] = None
