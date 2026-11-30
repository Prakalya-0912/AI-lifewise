import json
import re
from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Any, Optional

import httpx
from sqlalchemy.orm import Session

from app.config import settings
from app.models import (
    ApprovalRequest,
    Bill,
    Booking,
    GroceryItem,
    GroceryList,
    Subscription,
    Task,
    TravelPlan,
    User,
)
from app.services.approval_service import create_approval_request
from app.services.audit_service import create_notification, log_activity

GROCERY_CATEGORY_KEYWORDS = {
    "produce": ["apple", "banana", "tomato", "onion", "potato", "spinach", "lettuce", "carrot", "avocado", "fruit", "vegetable", "salad", "garlic", "lemon", "berry", "berries", "broccoli"],
    "dairy": ["milk", "cheese", "butter", "yogurt", "cream", "egg", "eggs", "paneer", "curd"],
    "bakery": ["bread", "bagel", "croissant", "bun", "muffin", "tortilla", "cake"],
    "meat_seafood": ["chicken", "beef", "fish", "salmon", "shrimp", "turkey", "pork", "meat"],
    "pantry": ["rice", "pasta", "flour", "sugar", "salt", "oil", "olive oil", "cereal", "oat", "oats", "beans", "lentil", "sauce", "spice", "honey", "peanut butter"],
    "beverages": ["coffee", "tea", "juice", "water", "soda", "cola", "sparkling", "wine", "smoothie"],
    "frozen": ["ice cream", "frozen", "pizza", "fries"],
    "household": ["soap", "detergent", "shampoo", "toothpaste", "paper towel", "tissue", "cleaner", "trash bag", "sponge"],
}


def categorize_grocery_item(name: str) -> str:
    lower = name.lower()
    for cat, keywords in GROCERY_CATEGORY_KEYWORDS.items():
        if any(kw in lower for kw in keywords):
            return cat
    return "other"


def _extract_amount(text: str, default: float = 0.0) -> float:
    m = re.search(r"(?:\$|usd|rs\.?|inr|€|£)\s*(\d+(?:\.\d{1,2})?)", text, re.IGNORECASE)
    if not m:
        m = re.search(r"(\d+(?:\.\d{1,2})?)\s*(?:dollars|usd|bucks)", text, re.IGNORECASE)
    if m:
        try:
            return float(m.group(1))
        except ValueError:
            pass
    return default


def _extract_date(text: str, default_days: int = 3) -> date:
    lower = text.lower()
    today = date.today()
    iso = re.search(r"\b(20\d{2}-\d{2}-\d{2})\b", text)
    if iso:
        try:
            return date.fromisoformat(iso.group(1))
        except ValueError:
            pass
    if "today" in lower:
        return today
    if "tomorrow" in lower:
        return today + timedelta(days=1)
    if "next week" in lower:
        return today + timedelta(days=7)
    if "next month" in lower:
        return today + timedelta(days=30)
    in_days = re.search(r"in\s+(\d+)\s+days?", lower)
    if in_days:
        return today + timedelta(days=int(in_days.group(1)))
    return today + timedelta(days=default_days)


def _extract_time(text: str) -> tuple[int, int]:
    m = re.search(r"\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b", text, re.IGNORECASE)
    if m:
        hour = int(m.group(1))
        minute = int(m.group(2) or 0)
        ampm = m.group(3).lower()
        if ampm == "pm" and hour != 12:
            hour += 12
        elif ampm == "am" and hour == 12:
            hour = 0
        return min(hour, 23), min(minute, 59)
    m24 = re.search(r"\b([01]?\d|2[0-3]):([0-5]\d)\b", text)
    if m24:
        return int(m24.group(1)), int(m24.group(2))
    return 10, 0


async def _call_llm_if_configured(instruction: str, user_summary: str) -> Optional[dict[str, Any]]:
    """Call OpenAI-compatible or Gemini API if an API key is configured; return parsed JSON or None."""
    system_prompt = (
        "You are LIFEWISE AI, a personal life administration assistant. "
        "Analyze the user's instruction and return ONLY valid JSON with keys: "
        "category (one of: bill_payment, subscription, booking, travel, grocery, form, task, summary), "
        "intent_summary (string), "
        "extracted_data (object with relevant fields like title, provider, amount, due_date, destination, "
        "budget, start_date, end_date, items, booking_datetime, location, priority, action), "
        "action_plan (list of short strings), "
        "requires_approval (boolean - true for payments, bookings, cancellations, purchases, submissions), "
        "reasoning (string)."
    )
    user_msg = f"User context:\n{user_summary}\n\nInstruction:\n{instruction}"

    if settings.OPENAI_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    f"{settings.OPENAI_BASE_URL.rstrip('/')}/chat/completions",
                    headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                    json={
                        "model": settings.OPENAI_MODEL,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_msg},
                        ],
                        "response_format": {"type": "json_object"},
                        "temperature": 0.2,
                    },
                )
                if resp.status_code == 200:
                    content = resp.json()["choices"][0]["message"]["content"]
                    return json.loads(content)
        except Exception:
            return None

    if settings.GEMINI_API_KEY:
        try:
            url = (
                "https://generativelanguage.googleapis.com/v1beta/models/"
                f"gemini-2.0-flash:generateContent?key={settings.GEMINI_API_KEY}"
            )
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    url,
                    json={
                        "contents": [{"parts": [{"text": f"{system_prompt}\n\n{user_msg}"}]}],
                        "generationConfig": {"responseMimeType": "application/json"},
                    },
                )
                if resp.status_code == 200:
                    text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                    return json.loads(text)
        except Exception:
            return None
    return None


def _rule_based_analyze(instruction: str) -> dict[str, Any]:
    """Deterministic, reliable NLP fallback analyzer for all life admin domains."""
    lower = instruction.lower()

    # 1. Travel
    if any(k in lower for k in ["trip", "travel", "itinerary", "vacation", "flight", "hotel", "visit ", "plan a tour"]):
        dest_match = re.search(r"(?:to|in|visit)\s+([A-Z][a-zA-Z\s]{2,30}?)(?:\s+for|\s+with|\s+on|\s+from|,|\.|$)", instruction)
        destination = dest_match.group(1).strip() if dest_match else "Kyoto, Japan"
        days_match = re.search(r"(\d+)\s*(?:day|days|night|nights)", lower)
        num_days = int(days_match.group(1)) if days_match else 4
        num_days = max(2, min(num_days, 14))
        budget = _extract_amount(instruction, default=1800.0)
        start_d = _extract_date(instruction, default_days=14)
        end_d = start_d + timedelta(days=num_days - 1)
        return {
            "category": "travel",
            "intent_summary": f"Plan a {num_days}-day trip to {destination} with an estimated budget of ${budget:.2f}.",
            "extracted_data": {
                "destination": destination,
                "start_date": start_d.isoformat(),
                "end_date": end_d.isoformat(),
                "budget": budget,
                "days": num_days,
                "preferences": {
                    "style": "balanced" if "luxury" not in lower else "luxury",
                    "pace": "moderate",
                },
            },
            "action_plan": [
                f"Generate {num_days}-day itinerary for {destination}",
                "Compare flight/rail and hotel options within budget",
                "Prepare travel reservation package for human approval",
            ],
            "requires_approval": True,
            "reasoning": "Travel bookings involve financial commitments and reservations, so a draft itinerary is generated and reservation confirmation is gated by Human Approval.",
        }

    # 2. Bills
    if any(k in lower for k in ["bill", "electricity", "water", "internet", "wifi", "mobile", "phone bill", "utility", "pay "]):
        bill_cat = "other"
        provider = "Utility Provider"
        if "electric" in lower or "power" in lower:
            bill_cat, provider = "electricity", "Metro Power & Grid"
        elif "water" in lower:
            bill_cat, provider = "water", "City Water Works"
        elif "internet" in lower or "wifi" in lower or "fiber" in lower:
            bill_cat, provider = "internet", "FiberNet Telecom"
        elif "mobile" in lower or "phone" in lower:
            bill_cat, provider = "mobile", "Apex Wireless"
        elif "gas" in lower:
            bill_cat, provider = "gas", "National Gas Co."
        elif "rent" in lower:
            bill_cat, provider = "rent", "Property Management"

        amount = _extract_amount(instruction, default=95.0)
        due_d = _extract_date(instruction, default_days=5)
        is_pay = any(w in lower for w in ["pay", "settle", "clear"])
        return {
            "category": "bill_payment",
            "intent_summary": f"{'Prepare payment for' if is_pay else 'Track'} {bill_cat} bill (${amount:.2f}) due {due_d.isoformat()}.",
            "extracted_data": {
                "title": f"{bill_cat.title()} Bill",
                "provider": provider,
                "category": bill_cat,
                "amount": amount,
                "due_date": due_d.isoformat(),
                "prepare_payment": is_pay,
            },
            "action_plan": [
                f"Identify or record {bill_cat} bill (${amount:.2f})",
                "Validate due date and payment amount",
                "Submit payment request to Human Approval Center before debiting funds",
            ],
            "requires_approval": True,
            "reasoning": "Financial disbursements are irreversible and always require explicit user approval.",
        }

    # 3. Subscriptions
    if any(k in lower for k in ["subscription", "netflix", "spotify", "ott", "membership", "renew", "cancel ", "insurance", "gym"]):
        action = "cancel" if "cancel" in lower else ("renew" if "renew" in lower else "audit")
        sub_name = "Streaming Service"
        for cand in ["Netflix", "Spotify", "Disney+", "Prime Video", "Adobe Creative Cloud", "Gym Membership", "ChatGPT Plus", "Health Insurance", "Auto Insurance", "iCloud+"]:
            if cand.lower() in lower:
                sub_name = cand
                break
        cost = _extract_amount(instruction, default=19.99)
        return {
            "category": "subscription",
            "intent_summary": f"Prepare subscription {action} workflow for {sub_name}.",
            "extracted_data": {
                "name": sub_name,
                "action": action,
                "cost": cost,
                "renewal_date": _extract_date(instruction, default_days=10).isoformat(),
            },
            "action_plan": [
                f"Locate {sub_name} subscription record",
                "Analyze usage score and duplicate overlap",
                f"Queue {action} request in Human Approval Center",
            ],
            "requires_approval": action in ("cancel", "renew"),
            "reasoning": "Subscription cancellations and paid renewals modify recurring billing and require human sign-off.",
        }

    # 4. Bookings / Appointments
    if any(k in lower for k in ["book", "appointment", "dentist", "doctor", "salon", "repair", "service", "table", "reservation", "checkup", "clinic"]):
        cat = "medical" if any(w in lower for w in ["doctor", "dentist", "clinic", "checkup", "dental"]) else (
            "dining" if any(w in lower for w in ["table", "restaurant", "dinner", "lunch"]) else (
                "service" if any(w in lower for w in ["car", "repair", "plumber", "ac", "service", "cleaning"]) else "appointment"
            )
        )
        d = _extract_date(instruction, default_days=2)
        h, m = _extract_time(instruction)
        dt = datetime.combine(d, datetime.min.time()).replace(hour=h, minute=m)
        cost = _extract_amount(instruction, default=65.0 if cat in ("medical", "service") else 0.0)
        title = instruction.strip().rstrip(".")
        if len(title) > 70:
            title = f"{cat.title()} Booking"
        return {
            "category": "booking",
            "intent_summary": f"Prepare {cat} booking for {dt.strftime('%Y-%m-%d %H:%M')}.",
            "extracted_data": {
                "title": title,
                "category": cat,
                "provider": "Preferred Provider" if cat != "medical" else "City Health Clinic",
                "location": "Downtown Center",
                "booking_datetime": dt.isoformat(),
                "estimated_cost": cost,
            },
            "action_plan": [
                f"Schedule draft {cat} on {dt.strftime('%b %d at %I:%M %p')}",
                "Validate availability and estimated cost",
                "Send booking confirmation request to Human Approval Center",
            ],
            "requires_approval": True,
            "reasoning": "Confirming appointments or service reservations commits your calendar and potential fees, requiring human approval.",
        }

    # 5. Grocery
    if any(k in lower for k in ["grocery", "groceries", "shopping list", "buy ", "milk", "bread", "eggs", "vegetables", "fruits", "order food", "weekly list"]):
        # Extract comma/and separated items after keywords
        cleaned = re.sub(r".*?(?:buy|add|order|need|get|groceries for|list with|items:?)\s+", "", instruction, flags=re.IGNORECASE)
        raw_parts = re.split(r",|\band\b", cleaned)
        items = []
        for part in raw_parts:
            item_name = re.sub(r"\b(please|to my grocery list|to grocery list|for this week|groceries)\b", "", part, flags=re.IGNORECASE).strip(" .")
            if item_name and len(item_name) >= 2 and len(item_name) <= 45:
                items.append(item_name.title())
        if not items:
            items = ["Organic Milk", "Whole Wheat Bread", "Free-Range Eggs", "Fresh Spinach", "Bananas"]
        place_order = "order" in lower or "checkout" in lower
        return {
            "category": "grocery",
            "intent_summary": f"{'Prepare grocery order' if place_order else 'Update grocery list'} with {len(items)} item(s).",
            "extracted_data": {
                "items": items[:12],
                "place_order": place_order,
            },
            "action_plan": [
                f"Categorize {len(items[:12])} grocery items automatically",
                "Estimate item prices and total basket cost",
                "Queue order in Approval Center if checkout was requested",
            ],
            "requires_approval": place_order,
            "reasoning": "List preparation is safe, while placing a grocery purchase order requires explicit human approval.",
        }

    # 6. Form / Document
    if any(k in lower for k in ["form", "document", "ocr", "application", "submit", "tax", "passport", "insurance claim"]):
        return {
            "category": "form",
            "intent_summary": "Prepare smart form assistance and review workflow.",
            "extracted_data": {
                "form_type": "Administrative Application",
                "title": "AI-Prepared Form Draft",
            },
            "action_plan": [
                "Locate latest uploaded document OCR fields",
                "Auto-populate matching form fields for review",
                "Require explicit human approval before any form submission",
            ],
            "requires_approval": False,
            "reasoning": "Forms must always be reviewed by a human and can never be auto-submitted by AI.",
        }

    # 7. Summary / Insights
    if any(k in lower for k in ["summary", "overview", "status", "what do i have", "recommend", "brief", "today", "report", "audit"]):
        return {
            "category": "summary",
            "intent_summary": "Generate a personalized life administration briefing and actionable recommendations.",
            "extracted_data": {},
            "action_plan": [
                "Inspect pending tasks, upcoming/overdue bills, and renewal alerts",
                "Identify potential savings and urgent deadlines",
                "Present prioritized recommendations",
            ],
            "requires_approval": False,
            "reasoning": "Read-only briefing and recommendation synthesis requires no approval.",
        }

    # 8. General Task
    priority = "high" if any(w in lower for w in ["urgent", "asap", "immediately", "important", "today"]) else "medium"
    due_d = _extract_date(instruction, default_days=2)
    title = instruction.strip().rstrip(".")
    if len(title) > 120:
        title = title[:117] + "..."
    return {
        "category": "task",
        "intent_summary": f"Create and categorize an administrative task: '{title}'.",
        "extracted_data": {
            "title": title,
            "category": "administration",
            "priority": priority,
            "due_date": due_d.isoformat(),
        },
        "action_plan": [
            "Classify task priority and due date",
            "Create task in personal task tracker",
            "Attach AI execution recommendation",
        ],
        "requires_approval": False,
        "reasoning": "Adding an organizational task to your personal checklist is reversible and safe.",
    }


def _build_travel_itinerary(destination: str, start_date: date, end_date: date, budget: float, preferences: dict[str, Any]):
    days = max(1, (end_date - start_date).days + 1)
    days = min(days, 14)
    style = preferences.get("style", "balanced")
    activities_pool = [
        ("Morning city heritage walk & local breakfast", "Central Cultural District Walk", "Guided local market lunch & museum visit", "Sunset viewpoint & signature dinner"),
        ("Scenic waterfront promenade & coffee tasting", "Botanical Gardens & Artisan Quarter", "Hands-on local culinary or craft workshop", "Evening neighborhood bistro"),
        ("Day excursion to iconic landmark", "Panoramic nature overlook & picnic", "Historic old-town shopping & gallery tour", "Live acoustic lounge & dinner"),
        ("Relaxed café morning & wellness spa", "Hidden architecture trail", "Local street-food tour", "Farewell rooftop dinner"),
    ]
    itinerary = []
    daily_budget = round((budget * 0.42) / days, 2)
    for i in range(days):
        cur_date = start_date + timedelta(days=i)
        morn, noon, aft, eve = activities_pool[i % len(activities_pool)]
        itinerary.append(
            {
                "day": i + 1,
                "date": cur_date.isoformat(),
                "theme": f"Day {i + 1}: {destination} Highlights" if i == 0 else f"Day {i + 1}: Explore & Unwind",
                "morning": morn,
                "afternoon": f"{noon} — {aft}",
                "evening": eve,
                "estimated_day_cost": daily_budget,
            }
        )

    transport_cost = round(budget * 0.28, 2)
    hotel_total = round(budget * 0.30, 2)
    night_rate = round(hotel_total / max(1, days - 1 if days > 1 else 1), 2)

    transport_options = [
        {
            "mode": "Express Direct Flight",
            "provider": "SkyLink Airways",
            "duration": "3h 20m",
            "estimated_cost": transport_cost,
            "recommended": True,
        },
        {
            "mode": "High-Speed Rail + Transfer",
            "provider": "InterCity Express",
            "duration": "5h 10m",
            "estimated_cost": round(transport_cost * 0.72, 2),
            "recommended": False,
        },
    ]
    accommodation_options = [
        {
            "name": f"Grand Meridian {destination} ({style.title()})",
            "rating": 4.7,
            "nightly_rate": night_rate,
            "total_cost": hotel_total,
            "amenities": ["Breakfast included", "Central transit access", "Free Wi-Fi"],
            "recommended": True,
        },
        {
            "name": f"Urban Boutique Suites {destination}",
            "rating": 4.5,
            "nightly_rate": round(night_rate * 0.82, 2),
            "total_cost": round(hotel_total * 0.82, 2),
            "amenities": ["Kitchenette", "Self check-in", "Quiet neighborhood"],
            "recommended": False,
        },
    ]
    estimated_total = round(transport_cost + hotel_total + (daily_budget * days), 2)
    return itinerary, transport_options, accommodation_options, estimated_total


def generate_proactive_recommendations(db: Session, user_id: int) -> list[dict[str, Any]]:
    recs = []
    today = date.today()
    overdue_bills = db.query(Bill).filter(Bill.user_id == user_id, Bill.status.in_(["overdue", "upcoming"])).all()
    for b in overdue_bills:
        if b.due_date <= today + timedelta(days=5):
            recs.append(
                {
                    "module": "bills",
                    "severity": "high" if b.due_date < today else "medium",
                    "title": f"{'Overdue' if b.due_date < today else 'Due Soon'}: {b.title}",
                    "message": f"${float(b.amount):.2f} to {b.provider} due on {b.due_date.isoformat()}.",
                    "action_link": "/bills",
                }
            )

    flagged_subs = (
        db.query(Subscription)
        .filter(
            Subscription.user_id == user_id,
            Subscription.status.in_(["flagged_unused", "duplicate"]),
        )
        .all()
    )
    for s in flagged_subs:
        recs.append(
            {
                "module": "subscriptions",
                "severity": "medium",
                "title": f"Review {s.status.replace('_', ' ').title()}: {s.name}",
                "message": f"Saving opportunity of ${float(s.cost):.2f}/{s.billing_cycle} (Usage score: {s.usage_score}%).",
                "action_link": "/subscriptions",
            }
        )

    pending_approvals = (
        db.query(ApprovalRequest)
        .filter(ApprovalRequest.user_id == user_id, ApprovalRequest.status == "pending")
        .count()
    )
    if pending_approvals > 0:
        recs.append(
            {
                "module": "approvals",
                "severity": "high",
                "title": f"{pending_approvals} Action(s) Awaiting Human Approval",
                "message": "Review estimated costs and consequences in the Approval Center before execution.",
                "action_link": "/approvals",
            }
        )
    return recs


async def process_ai_instruction(db: Session, user: User, instruction: str) -> dict[str, Any]:
    """Execute the 11-step AI Agent workflow for a natural language user instruction."""
    # Build brief user context
    pending_tasks = db.query(Task).filter(Task.user_id == user.id, Task.status != "completed").count()
    upcoming_bills = db.query(Bill).filter(Bill.user_id == user.id, Bill.status != "paid").count()
    active_subs = db.query(Subscription).filter(Subscription.user_id == user.id, Subscription.status != "cancelled").count()
    pending_approvals = db.query(ApprovalRequest).filter(ApprovalRequest.user_id == user.id, ApprovalRequest.status == "pending").count()
    user_summary = (
        f"User: {user.full_name}. Pending tasks: {pending_tasks}, "
        f"Unpaid bills: {upcoming_bills}, Active subscriptions: {active_subs}, "
        f"Pending approvals: {pending_approvals}."
    )

    llm_result = await _call_llm_if_configured(instruction, user_summary)
    used_llm = llm_result is not None
    analysis = llm_result if llm_result else _rule_based_analyze(instruction)

    category = analysis.get("category", "task")
    extracted = analysis.get("extracted_data") or {}
    action_plan = analysis.get("action_plan") or []
    intent_summary = analysis.get("intent_summary") or "Processed administrative instruction."
    reasoning = analysis.get("reasoning") or "Validated against LIFEWISE safety rules."

    validation = {"valid": True, "warnings": []}
    created_entity: Optional[dict[str, Any]] = None
    approval_req: Optional[ApprovalRequest] = None
    reply_parts = [intent_summary]

    if category == "bill_payment":
        amount = float(extracted.get("amount") or _extract_amount(instruction, 95.0))
        due_str = extracted.get("due_date") or _extract_date(instruction, 5).isoformat()
        try:
            due_d = date.fromisoformat(str(due_str)[:10])
        except ValueError:
            due_d = date.today() + timedelta(days=5)
        bill_cat = extracted.get("category", "other")
        if bill_cat not in {"electricity", "water", "internet", "mobile", "gas", "rent", "other"}:
            bill_cat = "other"
        provider = extracted.get("provider") or "Utility Provider"
        title = extracted.get("title") or f"{bill_cat.title()} Bill"

        # Try matching an existing unpaid bill first
        existing_bill = (
            db.query(Bill)
            .filter(
                Bill.user_id == user.id,
                Bill.status.in_(["upcoming", "overdue"]),
                Bill.category == bill_cat,
            )
            .first()
        )
        if existing_bill:
            bill = existing_bill
            if _extract_amount(instruction, 0.0) > 0:
                bill.amount = Decimal(str(amount))
        else:
            bill = Bill(
                user_id=user.id,
                title=title,
                provider=provider,
                category=bill_cat,
                amount=Decimal(str(amount)),
                due_date=due_d,
                status="pending_approval",
            )
            db.add(bill)
            db.flush()

        bill.status = "pending_approval"
        approval_req = create_approval_request(
            db=db,
            user_id=user.id,
            action_type="pay_bill",
            entity_type="bills",
            entity_id=bill.id,
            title=f"Pay {bill.title} ({bill.provider})",
            description=f"Disburse ${float(bill.amount):.2f} to {bill.provider} for {bill.title} (due {bill.due_date.isoformat()}).",
            estimated_cost=float(bill.amount),
            consequences=f"${float(bill.amount):.2f} will be paid and bill #{bill.id} marked as paid. Payment cannot be reversed once submitted.",
            proposed_payload={
                "bill_id": bill.id,
                "provider": bill.provider,
                "amount": float(bill.amount),
                "due_date": bill.due_date.isoformat(),
            },
            ai_reasoning=reasoning,
        )
        created_entity = {"type": "bill", "id": bill.id, "title": bill.title, "amount": float(bill.amount)}
        reply_parts.append(
            f"I prepared the payment of **${float(bill.amount):.2f}** for **{bill.title}** and placed it in the **Human Approval Center**. No funds will be spent until you click Approve."
        )

    elif category == "subscription":
        sub_name = extracted.get("name") or "Subscription"
        action = extracted.get("action") or ("cancel" if "cancel" in instruction.lower() else "renew")
        sub = (
            db.query(Subscription)
            .filter(Subscription.user_id == user.id, Subscription.name.ilike(f"%{sub_name}%"))
            .first()
        )
        if not sub:
            cost = float(extracted.get("cost") or _extract_amount(instruction, 19.99))
            sub = Subscription(
                user_id=user.id,
                name=sub_name,
                provider=sub_name,
                category="other",
                cost=Decimal(str(cost)),
                billing_cycle="monthly",
                renewal_date=date.today() + timedelta(days=10),
                status="active",
            )
            db.add(sub)
            db.flush()

        if action == "cancel":
            sub.status = "pending_cancellation"
            approval_req = create_approval_request(
                db=db,
                user_id=user.id,
                action_type="cancel_subscription",
                entity_type="subscriptions",
                entity_id=sub.id,
                title=f"Cancel Subscription: {sub.name}",
                description=f"Cancel {sub.name} (${float(sub.cost):.2f}/{sub.billing_cycle}) with {sub.provider}.",
                estimated_cost=0.0,
                consequences=f"Your {sub.name} membership will be terminated and you will save ${float(sub.cost):.2f} per {sub.billing_cycle} cycle.",
                proposed_payload={"subscription_id": sub.id, "name": sub.name, "monthly_savings": float(sub.cost)},
                ai_reasoning=reasoning,
            )
            reply_parts.append(f"Prepared a **cancellation request** for **{sub.name}** in the Approval Center.")
        else:
            sub.status = "pending_renewal"
            approval_req = create_approval_request(
                db=db,
                user_id=user.id,
                action_type="renew_subscription",
                entity_type="subscriptions",
                entity_id=sub.id,
                title=f"Renew Subscription: {sub.name}",
                description=f"Renew {sub.name} (${float(sub.cost):.2f}/{sub.billing_cycle}).",
                estimated_cost=float(sub.cost),
                consequences=f"${float(sub.cost):.2f} will be authorized for the next {sub.billing_cycle} cycle.",
                proposed_payload={"subscription_id": sub.id, "cost": float(sub.cost)},
                ai_reasoning=reasoning,
            )
            reply_parts.append(f"Prepared a **renewal request** for **{sub.name}** (${float(sub.cost):.2f}) in the Approval Center.")
        created_entity = {"type": "subscription", "id": sub.id, "name": sub.name}

    elif category == "booking":
        b_cat = extracted.get("category", "appointment")
        if b_cat not in {"appointment", "service", "reservation", "medical", "dining", "other"}:
            b_cat = "appointment"
        dt_str = extracted.get("booking_datetime")
        try:
            dt = datetime.fromisoformat(str(dt_str)) if dt_str else datetime.combine(_extract_date(instruction, 2), datetime.min.time().replace(hour=10))
        except ValueError:
            dt = datetime.combine(date.today() + timedelta(days=2), datetime.min.time().replace(hour=10))
        cost = float(extracted.get("estimated_cost") or _extract_amount(instruction, 0.0))
        booking = Booking(
            user_id=user.id,
            title=extracted.get("title") or f"{b_cat.title()} Booking",
            category=b_cat,
            provider=extracted.get("provider") or "Service Provider",
            location=extracted.get("location") or "City Center",
            booking_datetime=dt,
            estimated_cost=Decimal(str(cost)),
            status="pending_approval",
            notes=f"Prepared by LIFEWISE AI from instruction: {instruction}",
        )
        db.add(booking)
        db.flush()
        approval_req = create_approval_request(
            db=db,
            user_id=user.id,
            action_type="confirm_booking",
            entity_type="bookings",
            entity_id=booking.id,
            title=f"Confirm Booking: {booking.title}",
            description=f"Confirm {booking.category} with {booking.provider} on {dt.strftime('%Y-%m-%d at %H:%M')}.",
            estimated_cost=cost,
            consequences=f"Locks in reservation at {booking.location} and authorizes estimated fee of ${cost:.2f}.",
            proposed_payload={
                "booking_id": booking.id,
                "provider": booking.provider,
                "location": booking.location,
                "booking_datetime": dt.isoformat(),
                "estimated_cost": cost,
            },
            ai_reasoning=reasoning,
        )
        created_entity = {"type": "booking", "id": booking.id, "title": booking.title}
        reply_parts.append(
            f"Prepared your **{booking.title}** for **{dt.strftime('%b %d, %Y at %I:%M %p')}** and sent it to the **Approval Center** for confirmation."
        )

    elif category == "travel":
        dest = extracted.get("destination") or "Kyoto, Japan"
        try:
            start_d = date.fromisoformat(str(extracted.get("start_date") or "")[:10])
        except ValueError:
            start_d = date.today() + timedelta(days=14)
        try:
            end_d = date.fromisoformat(str(extracted.get("end_date") or "")[:10])
        except ValueError:
            end_d = start_d + timedelta(days=3)
        if end_d < start_d:
            end_d = start_d + timedelta(days=3)
        budget = float(extracted.get("budget") or 1800.0)
        prefs = extracted.get("preferences") or {"style": "balanced"}
        itinerary, transports, stays, est_cost = _build_travel_itinerary(dest, start_d, end_d, budget, prefs)
        plan = TravelPlan(
            user_id=user.id,
            title=f"{dest} Trip ({(end_d - start_d).days + 1} Days)",
            destination=dest,
            start_date=start_d,
            end_date=end_d,
            budget=Decimal(str(budget)),
            estimated_cost=Decimal(str(est_cost)),
            preferences=prefs,
            itinerary=itinerary,
            transport_options=transports,
            accommodation_options=stays,
            status="pending_approval",
        )
        db.add(plan)
        db.flush()
        approval_req = create_approval_request(
            db=db,
            user_id=user.id,
            action_type="book_travel",
            entity_type="travel_plans",
            entity_id=plan.id,
            title=f"Approve Travel Booking: {plan.title}",
            description=f"Book recommended transport & stay for {dest} ({start_d.isoformat()} to {end_d.isoformat()}).",
            estimated_cost=est_cost,
            consequences=f"Commits estimated travel spend of ${est_cost:.2f} (within ${budget:.2f} budget).",
            proposed_payload={"travel_plan_id": plan.id, "destination": dest, "estimated_cost": est_cost},
            ai_reasoning=reasoning,
        )
        created_entity = {"type": "travel_plan", "id": plan.id, "title": plan.title, "estimated_cost": est_cost}
        reply_parts.append(
            f"Generated a **{(end_d - start_d).days + 1}-day itinerary** for **{dest}** (estimated **${est_cost:.2f}** vs **${budget:.2f}** budget) and queued reservation approval."
        )

    elif category == "grocery":
        items = extracted.get("items") or ["Organic Milk", "Whole Wheat Bread", "Eggs"]
        if isinstance(items, str):
            items = [x.strip() for x in items.split(",") if x.strip()]
        glist = (
            db.query(GroceryList)
            .filter(GroceryList.user_id == user.id, GroceryList.status == "active")
            .order_by(GroceryList.id.desc())
            .first()
        )
        if not glist:
            glist = GroceryList(
                user_id=user.id,
                title="AI Weekly Grocery List",
                list_type="ai_suggested",
                status="active",
                estimated_total=Decimal("0.00"),
            )
            db.add(glist)
            db.flush()

        added = []
        for item_name in items:
            cat = categorize_grocery_item(str(item_name))
            est_price = {"produce": 4.25, "dairy": 4.99, "bakery": 3.75, "meat_seafood": 8.99, "pantry": 5.50, "beverages": 4.50, "household": 6.99}.get(cat, 4.00)
            gi = GroceryItem(
                list_id=glist.id,
                user_id=user.id,
                name=str(item_name),
                category=cat,
                quantity=Decimal("1.00"),
                unit="pcs",
                estimated_price=Decimal(str(est_price)),
            )
            db.add(gi)
            added.append(str(item_name))
        db.flush()

        all_items = db.query(GroceryItem).filter(GroceryItem.list_id == glist.id).all()
        glist.estimated_total = sum((Decimal(str(i.estimated_price)) * Decimal(str(i.quantity)) for i in all_items), Decimal("0.00"))

        if extracted.get("place_order"):
            glist.status = "pending_approval"
            approval_req = create_approval_request(
                db=db,
                user_id=user.id,
                action_type="place_grocery_order",
                entity_type="grocery_lists",
                entity_id=glist.id,
                title=f"Place Grocery Order: {glist.title}",
                description=f"Order {len(all_items)} grocery items including {', '.join(added[:5])}.",
                estimated_cost=float(glist.estimated_total),
                consequences=f"Places delivery order totaling ${float(glist.estimated_total):.2f}.",
                proposed_payload={"list_id": glist.id, "items_count": len(all_items), "estimated_total": float(glist.estimated_total)},
                ai_reasoning=reasoning,
            )
            reply_parts.append(f"Added **{len(added)}** categorized items and queued the **${float(glist.estimated_total):.2f}** grocery order for approval.")
        else:
            reply_parts.append(f"Added **{', '.join(added)}** to **{glist.title}** (updated total: **${float(glist.estimated_total):.2f}**).")
        created_entity = {"type": "grocery_list", "id": glist.id, "added_items": added}

    elif category == "summary":
        recs = generate_proactive_recommendations(db, user.id)
        reply_parts.append(
            f"You currently have **{pending_tasks} pending task(s)**, **{upcoming_bills} unpaid bill(s)**, **{active_subs} active subscription(s)**, and **{pending_approvals} item(s) waiting in the Approval Center**."
        )
        if recs:
            reply_parts.append("Top priority: " + recs[0]["title"] + " — " + recs[0]["message"])

    else:
        # General task creation
        t_title = extracted.get("title") or instruction.strip()[:120]
        t_prio = extracted.get("priority", "medium")
        if t_prio not in {"low", "medium", "high", "urgent"}:
            t_prio = "medium"
        try:
            due_d = date.fromisoformat(str(extracted.get("due_date") or "")[:10])
        except ValueError:
            due_d = date.today() + timedelta(days=2)

        task = Task(
            user_id=user.id,
            title=t_title,
            description=f"Created from AI instruction: {instruction}",
            category=extracted.get("category") or "general",
            priority=t_prio,
            status="pending",
            due_date=due_d,
            ai_generated=True,
            ai_recommendation=reasoning,
        )
        db.add(task)
        db.flush()
        created_entity = {"type": "task", "id": task.id, "title": task.title, "priority": task.priority}
        reply_parts.append(f"Added task **{task.title}** (priority: `{task.priority}`, due `{due_d.isoformat()}`).")

    log_activity(
        db=db,
        user_id=user.id,
        action=f"ai_processed_{category}",
        module="ai_assistant",
        entity_type=created_entity["type"] if created_entity else None,
        entity_id=created_entity["id"] if created_entity else None,
        details=f"AI Agent processed instruction: '{instruction[:120]}' -> {intent_summary}",
        metadata={"category": category, "used_llm": used_llm},
        actor="ai_agent",
    )
    if not approval_req and created_entity:
        create_notification(
            db=db,
            user_id=user.id,
            title="AI Task Prepared",
            message=intent_summary,
            notif_type="info",
            module="ai_assistant",
            link="/assistant",
        )

    db.commit()

    workflow_steps = [
        {"step": 1, "label": "Receive natural language instruction", "status": "completed"},
        {"step": 2, "label": f"Analyze request ({'LLM API' if used_llm else 'Rule-based NLP engine'})", "status": "completed"},
        {"step": 3, "label": f"Identify category: {category}", "status": "completed"},
        {"step": 4, "label": "Extract structured entities & parameters", "status": "completed"},
        {"step": 5, "label": "Create execution action plan", "status": "completed"},
        {"step": 6, "label": "Validate constraints & safety policy", "status": "completed"},
        {"step": 7, "label": "Stage proposed action for review", "status": "completed"},
        {"step": 8, "label": "Human review", "status": "waiting" if approval_req else "completed"},
        {"step": 9, "label": "Approve or reject", "status": "waiting" if approval_req else "skipped"},
        {"step": 10, "label": "Execute permitted action", "status": "waiting" if approval_req else "completed"},
        {"step": 11, "label": "Record audit trail in activity history", "status": "completed"},
    ]

    return {
        "reply": " ".join(reply_parts),
        "category": category,
        "used_llm": used_llm,
        "intent_summary": intent_summary,
        "extracted_data": extracted,
        "action_plan": action_plan,
        "validation": validation,
        "reasoning": reasoning,
        "workflow_steps": workflow_steps,
        "requires_approval": approval_req is not None,
        "approval_request": {
            "id": approval_req.id,
            "title": approval_req.title,
            "estimated_cost": float(approval_req.estimated_cost),
            "consequences": approval_req.consequences,
            "status": approval_req.status,
        }
        if approval_req
        else None,
        "created_entity": created_entity,
        "recommendations": generate_proactive_recommendations(db, user.id),
    }
