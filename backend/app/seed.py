from datetime import date, datetime, timedelta
from decimal import Decimal
from sqlalchemy.orm import Session

from app.auth import hash_password
from app.models import (
    ActivityLog,
    ApprovalRequest,
    Bill,
    Booking,
    Document,
    Form,
    GroceryItem,
    GroceryList,
    Notification,
    Subscription,
    Task,
    TravelPlan,
    User,
)
from app.services.ai_agent import _build_travel_itinerary


def seed_demo_data_for_user(db: Session, user_id: int) -> None:
    """Populate realistic sample data across all 13 tables for a demo user."""
    if db.query(Bill).filter(Bill.user_id == user_id).count() > 0:
        return

    today = date.today()

    # Tasks
    tasks = [
        Task(
            user_id=user_id,
            title="Review Q4 Home Electricity Statement",
            description="Verify smart meter reading and approve monthly electricity payment.",
            category="bills",
            priority="high",
            status="pending",
            due_date=today + timedelta(days=2),
            ai_generated=True,
            ai_recommendation="Approve payment in the Approval Center before the 15th to avoid late fee.",
        ),
        Task(
            user_id=user_id,
            title="Submit Address Change Form for Vehicle Registration",
            description="Pre-filled from driver license OCR extraction.",
            category="forms",
            priority="medium",
            status="pending",
            due_date=today + timedelta(days=5),
            ai_generated=True,
            ai_recommendation="Review extracted fields in Document & Form Assistant before queuing submission.",
        ),
        Task(
            user_id=user_id,
            title="Cancel Unused Cloud Storage Add-on",
            description="Usage score dropped to 18% over the past 60 days.",
            category="subscriptions",
            priority="medium",
            status="pending",
            due_date=today + timedelta(days=4),
            ai_generated=True,
            ai_recommendation="Potential annual savings of $119.88.",
        ),
        Task(
            user_id=user_id,
            title="Confirm Annual Dental Cleaning",
            description="Dr. Elena Vance at BrightSmile Dental.",
            category="bookings",
            priority="low",
            status="completed",
            due_date=today - timedelta(days=2),
            ai_generated=False,
            completed_at=datetime.now() - timedelta(days=1),
        ),
    ]
    db.add_all(tasks)

    # Bills
    bill_elec = Bill(
        user_id=user_id,
        title="Home Electricity Bill",
        provider="Metro Power & Grid",
        category="electricity",
        amount=Decimal("142.80"),
        due_date=today + timedelta(days=3),
        status="pending_approval",
        account_number="MPG-884120",
    )
    bill_net = Bill(
        user_id=user_id,
        title="Gigabit Fiber Internet",
        provider="FiberNet Telecom",
        category="internet",
        amount=Decimal("79.99"),
        due_date=today + timedelta(days=6),
        status="upcoming",
        account_number="FNT-302911",
    )
    bill_water = Bill(
        user_id=user_id,
        title="Municipal Water & Sewer",
        provider="Austin Water Utility",
        category="water",
        amount=Decimal("54.20"),
        due_date=today - timedelta(days=2),
        status="overdue",
        account_number="AWU-119204",
    )
    bill_mobile = Bill(
        user_id=user_id,
        title="Unlimited 5G Mobile Plan",
        provider="Apex Wireless",
        category="mobile",
        amount=Decimal("65.00"),
        due_date=today - timedelta(days=10),
        status="paid",
        account_number="APX-99102",
        paid_at=datetime.now() - timedelta(days=11),
    )
    db.add_all([bill_elec, bill_net, bill_water, bill_mobile])
    db.flush()

    # Subscriptions
    sub_netflix = Subscription(
        user_id=user_id,
        name="Netflix Ultra HD",
        provider="Netflix Inc.",
        category="ott",
        cost=Decimal("22.99"),
        billing_cycle="monthly",
        renewal_date=today + timedelta(days=5),
        status="active",
        usage_score=86,
        notes="Primary household streaming plan.",
    )
    sub_stream2 = Subscription(
        user_id=user_id,
        name="StreamBox Cinema Plus",
        provider="StreamBox Media",
        category="ott",
        cost=Decimal("16.99"),
        billing_cycle="monthly",
        renewal_date=today + timedelta(days=4),
        status="duplicate",
        usage_score=22,
        notes="Overlaps with Netflix Ultra HD.",
    )
    sub_adobe = Subscription(
        user_id=user_id,
        name="Creative Suite Pro",
        provider="Adobe Systems",
        category="software",
        cost=Decimal("54.99"),
        billing_cycle="monthly",
        renewal_date=today + timedelta(days=12),
        status="active",
        usage_score=74,
    )
    sub_gym = Subscription(
        user_id=user_id,
        name="Apex Fitness Club",
        provider="Apex Wellness",
        category="fitness",
        cost=Decimal("45.00"),
        billing_cycle="monthly",
        renewal_date=today + timedelta(days=8),
        status="flagged_unused",
        usage_score=18,
        notes="Only 1 check-in recorded in the last 45 days.",
    )
    sub_ins = Subscription(
        user_id=user_id,
        name="Comprehensive Health & Dental",
        provider="Guardian Care Insurance",
        category="insurance",
        cost=Decimal("210.00"),
        billing_cycle="monthly",
        renewal_date=today + timedelta(days=18),
        status="active",
        usage_score=95,
    )
    db.add_all([sub_netflix, sub_stream2, sub_adobe, sub_gym, sub_ins])
    db.flush()

    # Document & Form
    doc = Document(
        user_id=user_id,
        filename="sample_id_card.txt",
        original_filename="Driver_License_Scan.pdf",
        file_path="uploads/sample_id_card.txt",
        file_type="application/pdf",
        file_size=24580,
        extracted_text="Full Name: Alex Morgan\nEmail: demo@lifewise.ai\nPhone: +1 (555) 234-8910\nAddress: 742 Evergreen Terrace, Suite 4B, Austin, TX 78701\nID Number: DL-TX-773109\nDate of Birth: 1992-06-15",
        extracted_fields={
            "full_name": "Alex Morgan",
            "email": "demo@lifewise.ai",
            "phone": "+1 (555) 234-8910",
            "address": "742 Evergreen Terrace, Suite 4B, Austin, TX 78701",
            "id_number": "DL-TX-773109",
            "date_of_birth": "1992-06-15",
        },
        ocr_status="completed",
    )
    db.add(doc)
    db.flush()

    form = Form(
        user_id=user_id,
        document_id=doc.id,
        form_type="address_change",
        title="Official Change of Address Form",
        fields_data={
            "full_name": "Alex Morgan",
            "email": "demo@lifewise.ai",
            "phone": "+1 (555) 234-8910",
            "date_of_birth": "1992-06-15",
            "id_number": "DL-TX-773109",
            "address": "742 Evergreen Terrace, Suite 4B, Austin, TX 78701",
            "new_address": "1200 Congress Ave, Apt 908, Austin, TX 78701",
            "effective_date": (today + timedelta(days=10)).isoformat(),
        },
        status="ready_for_review",
    )
    db.add(form)
    db.flush()

    # Bookings
    bk1 = Booking(
        user_id=user_id,
        title="Annual Eye Exam & Prescription Check",
        category="medical",
        provider="ClearView Optometry",
        location="410 Lamar Blvd, Austin, TX",
        booking_datetime=datetime.now().replace(hour=10, minute=30, second=0, microsecond=0) + timedelta(days=3),
        estimated_cost=Decimal("95.00"),
        status="confirmed",
        confirmation_code="LW-9A2F1C",
        notes="Bring current glasses.",
    )
    bk2 = Booking(
        user_id=user_id,
        title="Hybrid Car 30,000-Mile Maintenance",
        category="service",
        provider="Precision Auto Care",
        location="890 South Congress Ave, Austin, TX",
        booking_datetime=datetime.now().replace(hour=14, minute=0, second=0, microsecond=0) + timedelta(days=6),
        estimated_cost=Decimal("185.00"),
        status="pending_approval",
        notes="Includes brake inspection and cabin air filter replacement.",
    )
    db.add_all([bk1, bk2])
    db.flush()

    # Travel Plan
    t_start = today + timedelta(days=21)
    t_end = t_start + timedelta(days=3)
    itinerary, transports, stays, est_cost = _build_travel_itinerary(
        "Kyoto, Japan", t_start, t_end, 2400.0, {"style": "cultural", "pace": "moderate"}
    )
    travel = TravelPlan(
        user_id=user_id,
        title="Kyoto Cultural Autumn Escape",
        destination="Kyoto, Japan",
        start_date=t_start,
        end_date=t_end,
        budget=Decimal("2400.00"),
        estimated_cost=Decimal(str(est_cost)),
        preferences={"style": "cultural", "pace": "moderate"},
        itinerary=itinerary,
        transport_options=transports,
        accommodation_options=stays,
        status="draft",
    )
    db.add(travel)
    db.flush()

    # Grocery List & Items
    glist = GroceryList(
        user_id=user_id,
        title="Weekly Household Restock",
        list_type="weekly",
        status="active",
        estimated_total=Decimal("58.95"),
    )
    db.add(glist)
    db.flush()
    g_items = [
        GroceryItem(list_id=glist.id, user_id=user_id, name="Organic Whole Milk", category="dairy", quantity=Decimal("1"), unit="gallon", estimated_price=Decimal("5.49"), purchase_frequency=9),
        GroceryItem(list_id=glist.id, user_id=user_id, name="Free-Range Eggs", category="dairy", quantity=Decimal("1"), unit="dozen", estimated_price=Decimal("4.79"), purchase_frequency=11),
        GroceryItem(list_id=glist.id, user_id=user_id, name="Baby Spinach", category="produce", quantity=Decimal("2"), unit="packs", estimated_price=Decimal("3.49"), purchase_frequency=8),
        GroceryItem(list_id=glist.id, user_id=user_id, name="Honeycrisp Apples", category="produce", quantity=Decimal("6"), unit="pcs", estimated_price=Decimal("1.25"), purchase_frequency=7),
        GroceryItem(list_id=glist.id, user_id=user_id, name="Sourdough Artisan Bread", category="bakery", quantity=Decimal("1"), unit="loaf", estimated_price=Decimal("4.99"), purchase_frequency=10),
        GroceryItem(list_id=glist.id, user_id=user_id, name="Arabica Coffee Beans", category="beverages", quantity=Decimal("1"), unit="bag", estimated_price=Decimal("12.99"), purchase_frequency=6),
        GroceryItem(list_id=glist.id, user_id=user_id, name="Olive Oil Extra Virgin", category="pantry", quantity=Decimal("1"), unit="bottle", estimated_price=Decimal("13.99"), purchase_frequency=4),
        GroceryItem(list_id=glist.id, user_id=user_id, name="Laundry Detergent Pods", category="household", quantity=Decimal("1"), unit="box", estimated_price=Decimal("8.47"), purchase_frequency=5),
    ]
    db.add_all(g_items)
    db.flush()

    # Pending Approval Requests
    approvals = [
        ApprovalRequest(
            user_id=user_id,
            action_type="pay_bill",
            entity_type="bills",
            entity_id=bill_elec.id,
            title="Pay Home Electricity Bill (Metro Power & Grid)",
            description="Authorize ACH payment of $142.80 for November electricity usage.",
            estimated_cost=Decimal("142.80"),
            consequences="$142.80 will be debited and Metro Power account MPG-884120 marked paid. Irreversible once sent.",
            proposed_payload={"bill_id": bill_elec.id, "amount": 142.80, "provider": "Metro Power & Grid", "due_date": bill_elec.due_date.isoformat()},
            ai_reasoning="Bill is due in 3 days; timely payment avoids a $15 late fee.",
            status="pending",
        ),
        ApprovalRequest(
            user_id=user_id,
            action_type="confirm_booking",
            entity_type="bookings",
            entity_id=bk2.id,
            title="Confirm Hybrid Car 30,000-Mile Maintenance",
            description="Confirm service slot with Precision Auto Care for 2:00 PM.",
            estimated_cost=Decimal("185.00"),
            consequences="Reserves bay at 890 South Congress Ave; late cancellation within 24h incurs a $25 fee.",
            proposed_payload={"booking_id": bk2.id, "provider": "Precision Auto Care", "location": bk2.location, "booking_datetime": bk2.booking_datetime.isoformat()},
            ai_reasoning="Scheduled during your free afternoon window based on calendar availability.",
            status="pending",
        ),
        ApprovalRequest(
            user_id=user_id,
            action_type="cancel_subscription",
            entity_type="subscriptions",
            entity_id=sub_stream2.id,
            title="Cancel Duplicate OTT: StreamBox Cinema Plus",
            description="Terminate StreamBox Cinema Plus ($16.99/month) flagged as duplicate OTT with 22% usage.",
            estimated_cost=Decimal("0.00"),
            consequences="Ends StreamBox access at end of billing period and saves $203.88/year.",
            proposed_payload={"subscription_id": sub_stream2.id, "name": "StreamBox Cinema Plus", "annual_savings": 203.88},
            ai_reasoning="Detected overlap with Netflix Ultra HD and low engagement score (22%).",
            status="pending",
        ),
    ]
    db.add_all(approvals)

    # Activity Logs
    logs = [
        ActivityLog(user_id=user_id, action="approval_requested", module="bills", entity_type="bills", entity_id=bill_elec.id, details="Prepared Home Electricity Bill ($142.80) for human approval.", actor="ai_agent"),
        ActivityLog(user_id=user_id, action="subscriptions_audited", module="subscriptions", entity_type="subscriptions", entity_id=sub_stream2.id, details="Flagged StreamBox Cinema Plus as duplicate OTT (22% usage) and Apex Fitness Club as unused.", actor="ai_agent"),
        ActivityLog(user_id=user_id, action="document_uploaded_ocr", module="forms", entity_type="documents", entity_id=doc.id, details="Extracted 6 identity fields from Driver_License_Scan.pdf via OCR.", actor="ai_agent"),
        ActivityLog(user_id=user_id, action="booking_confirmed", module="bookings", entity_type="bookings", entity_id=bk1.id, details="Confirmed Annual Eye Exam with ClearView Optometry (LW-9A2F1C).", actor="user"),
    ]
    db.add_all(logs)

    # Notifications
    notifs = [
        Notification(user_id=user_id, title="3 Actions Awaiting Approval", message="Electricity payment ($142.80), car maintenance booking, and duplicate subscription cancellation need review.", type="approval", module="approvals", link="/approvals"),
        Notification(user_id=user_id, title="Overdue Bill Alert", message="Municipal Water & Sewer ($54.20) is 2 days overdue.", type="alert", module="bills", link="/bills"),
        Notification(user_id=user_id, title="Subscription Savings Found", message="Cancelling StreamBox Cinema Plus & Apex Fitness Club saves $61.99/month.", type="reminder", module="subscriptions", link="/subscriptions"),
    ]
    db.add_all(notifs)


def ensure_demo_user_seeded(db: Session) -> None:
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
