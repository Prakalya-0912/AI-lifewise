from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import GroceryItem, GroceryList, User
from app.schemas import GroceryItemCreate, GroceryItemOut, GroceryItemUpdate, GroceryListCreate, GroceryListOut
from app.services.ai_agent import categorize_grocery_item
from app.services.approval_service import create_approval_request
from app.services.audit_service import log_activity

router = APIRouter(prefix="/api/groceries", tags=["Groceries"])


def _recalculate_total(db: Session, glist: GroceryList) -> None:
    items = db.query(GroceryItem).filter(GroceryItem.list_id == glist.id).all()
    glist.estimated_total = sum(
        (Decimal(str(i.estimated_price)) * Decimal(str(i.quantity)) for i in items),
        Decimal("0.00"),
    )


@router.get("/lists", response_model=list[GroceryListOut])
def get_grocery_lists(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(GroceryList)
        .filter(GroceryList.user_id == current_user.id)
        .order_by(GroceryList.created_at.desc())
        .all()
    )


@router.get("/frequent")
def get_frequent_items(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = (
        db.query(GroceryItem)
        .filter(GroceryItem.user_id == current_user.id)
        .order_by(GroceryItem.purchase_frequency.desc())
        .all()
    )
    seen = {}
    for item in items:
        key = item.name.lower()
        if key not in seen:
            seen[key] = {
                "name": item.name,
                "category": item.category,
                "unit": item.unit,
                "estimated_price": float(item.estimated_price),
                "purchase_frequency": item.purchase_frequency,
            }
    return sorted(seen.values(), key=lambda x: x["purchase_frequency"], reverse=True)[:10]


@router.post("/lists", response_model=GroceryListOut, status_code=201)
def create_grocery_list(
    payload: GroceryListCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    glist = GroceryList(user_id=current_user.id, title=payload.title, list_type=payload.list_type)
    db.add(glist)
    db.flush()
    log_activity(db, current_user.id, "grocery_list_created", "groceries", f"Created grocery list '{glist.title}'.", "grocery_lists", glist.id)
    db.commit()
    db.refresh(glist)
    return glist


@router.post("/lists/generate-weekly", response_model=GroceryListOut, status_code=201)
def generate_weekly_list(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """AI-suggested weekly shopping list based on frequent purchases + healthy staples."""
    freq_items = (
        db.query(GroceryItem)
        .filter(GroceryItem.user_id == current_user.id)
        .order_by(GroceryItem.purchase_frequency.desc())
        .all()
    )
    staples = [
        ("Organic Whole Milk", "dairy", 1, "gallon", 5.49),
        ("Free-Range Eggs", "dairy", 1, "dozen", 4.79),
        ("Sourdough Bread", "bakery", 1, "loaf", 4.25),
        ("Baby Spinach", "produce", 2, "packs", 3.49),
        ("Honeycrisp Apples", "produce", 4, "pcs", 1.25),
        ("Chicken Breast", "meat_seafood", 2, "lbs", 6.50),
        ("Extra Virgin Olive Oil", "pantry", 1, "bottle", 11.99),
        ("Arabica Coffee Beans", "beverages", 1, "bag", 12.50),
    ]
    glist = GroceryList(
        user_id=current_user.id,
        title="AI Weekly Smart Restock Plan",
        list_type="ai_suggested",
        status="active",
    )
    db.add(glist)
    db.flush()

    added_names = set()
    for fi in freq_items[:5]:
        if fi.name.lower() not in added_names:
            added_names.add(fi.name.lower())
            db.add(
                GroceryItem(
                    list_id=glist.id,
                    user_id=current_user.id,
                    name=fi.name,
                    category=fi.category,
                    quantity=fi.quantity,
                    unit=fi.unit,
                    estimated_price=fi.estimated_price,
                    purchase_frequency=fi.purchase_frequency,
                )
            )
    for name, cat, qty, unit, price in staples:
        if name.lower() not in added_names and len(added_names) < 10:
            added_names.add(name.lower())
            db.add(
                GroceryItem(
                    list_id=glist.id,
                    user_id=current_user.id,
                    name=name,
                    category=cat,
                    quantity=Decimal(str(qty)),
                    unit=unit,
                    estimated_price=Decimal(str(price)),
                    purchase_frequency=2,
                )
            )
    db.flush()
    _recalculate_total(db, glist)
    log_activity(
        db,
        current_user.id,
        "weekly_grocery_generated",
        "groceries",
        f"Generated weekly smart grocery list '{glist.title}' (${float(glist.estimated_total):.2f}).",
        "grocery_lists",
        glist.id,
        actor="ai_agent",
    )
    db.commit()
    db.refresh(glist)
    return glist


@router.post("/lists/{list_id}/items", response_model=GroceryItemOut, status_code=201)
def add_grocery_item(
    list_id: int,
    payload: GroceryItemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    glist = db.query(GroceryList).filter(GroceryList.id == list_id, GroceryList.user_id == current_user.id).first()
    if not glist:
        raise HTTPException(status_code=404, detail="Grocery list not found")

    category = payload.category or categorize_grocery_item(payload.name)
    item = GroceryItem(
        list_id=glist.id,
        user_id=current_user.id,
        name=payload.name,
        category=category,
        quantity=payload.quantity,
        unit=payload.unit,
        estimated_price=payload.estimated_price,
    )
    db.add(item)
    db.flush()
    _recalculate_total(db, glist)
    db.commit()
    db.refresh(item)
    return item


@router.put("/items/{item_id}", response_model=GroceryItemOut)
def update_grocery_item(
    item_id: int,
    payload: GroceryItemUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.query(GroceryItem).filter(GroceryItem.id == item_id, GroceryItem.user_id == current_user.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Grocery item not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(item, k, v)
    glist = db.query(GroceryList).filter(GroceryList.id == item.list_id).first()
    if glist:
        _recalculate_total(db, glist)
    db.commit()
    db.refresh(item)
    return item


@router.delete("/items/{item_id}")
def delete_grocery_item(
    item_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.query(GroceryItem).filter(GroceryItem.id == item_id, GroceryItem.user_id == current_user.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Grocery item not found")
    list_id = item.list_id
    db.delete(item)
    db.flush()
    glist = db.query(GroceryList).filter(GroceryList.id == list_id).first()
    if glist:
        _recalculate_total(db, glist)
    db.commit()
    return {"message": "Item removed"}


@router.post("/lists/{list_id}/prepare-order")
def prepare_grocery_order(
    list_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    glist = db.query(GroceryList).filter(GroceryList.id == list_id, GroceryList.user_id == current_user.id).first()
    if not glist:
        raise HTTPException(status_code=404, detail="Grocery list not found")
    if not glist.items:
        raise HTTPException(status_code=400, detail="Cannot place an order for an empty grocery list.")
    _recalculate_total(db, glist)
    glist.status = "pending_approval"
    req = create_approval_request(
        db=db,
        user_id=current_user.id,
        action_type="place_grocery_order",
        entity_type="grocery_lists",
        entity_id=glist.id,
        title=f"Place Grocery Order: {glist.title}",
        description=f"Checkout {len(glist.items)} grocery items with estimated basket total ${float(glist.estimated_total):.2f}.",
        estimated_cost=float(glist.estimated_total),
        consequences=f"Places online grocery delivery order for ${float(glist.estimated_total):.2f}.",
        proposed_payload={"list_id": glist.id, "items_count": len(glist.items), "estimated_total": float(glist.estimated_total)},
        ai_reasoning="Purchasing groceries involves payment and delivery commitment; gated by Human Approval.",
    )
    db.commit()
    return {"message": "Grocery order queued in Human Approval Center.", "approval_id": req.id}


@router.delete("/lists/{list_id}")
def delete_grocery_list(
    list_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    glist = db.query(GroceryList).filter(GroceryList.id == list_id, GroceryList.user_id == current_user.id).first()
    if not glist:
        raise HTTPException(status_code=404, detail="Grocery list not found")
    db.delete(glist)
    db.commit()
    return {"message": "Grocery list deleted"}
