import json
from pathlib import Path
import secrets
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.config import settings
from app.database import get_db
from app.models import Document, Form, User
from app.schemas import DocumentOut, FormCreate, FormOut, FormUpdate
from app.services.approval_service import create_approval_request
from app.services.audit_service import log_activity
from app.services.ocr_service import FORM_TEMPLATES, build_autofilled_form_fields, extract_document_ocr

router = APIRouter(prefix="/api/forms", tags=["Documents & Forms"])

ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".webp", ".txt", ".bmp", ".tiff"}


@router.get("/templates")
def list_form_templates():
    return FORM_TEMPLATES


@router.get("/documents", response_model=list[DocumentOut])
def list_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Document)
        .filter(Document.user_id == current_user.id)
        .order_by(Document.created_at.desc())
        .all()
    )


@router.post("/documents/upload", response_model=DocumentOut, status_code=201)
async def upload_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    orig_name = Path(file.filename or "document.pdf").name
    ext = Path(orig_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type '{ext}'. Allowed: PDF, PNG, JPG, WEBP, TXT.")

    user_upload_dir = Path(settings.UPLOAD_DIR) / f"user_{current_user.id}"
    user_upload_dir.mkdir(parents=True, exist_ok=True)
    safe_name = f"{secrets.token_hex(8)}_{orig_name}"
    dest_path = user_upload_dir / safe_name

    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File size exceeds 10 MB limit.")
    dest_path.write_bytes(content)

    extracted_text, extracted_fields, ocr_status = extract_document_ocr(dest_path, orig_name)

    doc = Document(
        user_id=current_user.id,
        filename=safe_name,
        original_filename=orig_name,
        file_path=str(dest_path),
        file_type=file.content_type or ext,
        file_size=len(content),
        extracted_text=extracted_text,
        extracted_fields=extracted_fields,
        ocr_status=ocr_status,
    )
    db.add(doc)
    db.flush()
    log_activity(
        db,
        current_user.id,
        "document_uploaded_ocr",
        "forms",
        f"Uploaded '{orig_name}' and extracted {len(extracted_fields)} field(s) via OCR.",
        "documents",
        doc.id,
        actor="ai_agent",
    )
    db.commit()
    db.refresh(doc)
    return doc


@router.post("/autofill", response_model=FormOut, status_code=201)
def autofill_form(
    form_type: str = "address_change",
    document_id: int | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    extracted_fields = {}
    doc = None
    if document_id is not None:
        doc = db.query(Document).filter(Document.id == document_id, Document.user_id == current_user.id).first()
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found")
        extracted_fields = doc.extracted_fields or {}

    user_data = {
        "full_name": current_user.full_name,
        "email": current_user.email,
        "phone": current_user.phone,
        "address": current_user.address,
    }
    title, filled = build_autofilled_form_fields(form_type, extracted_fields, user_data)
    form = Form(
        user_id=current_user.id,
        document_id=doc.id if doc else None,
        form_type=form_type,
        title=title,
        fields_data=filled,
        status="ready_for_review",
    )
    db.add(form)
    db.flush()
    log_activity(
        db,
        current_user.id,
        "form_autofilled",
        "forms",
        f"Auto-filled '{title}' from OCR & profile data for human review.",
        "forms",
        form.id,
        actor="ai_agent",
    )
    db.commit()
    db.refresh(form)
    return form


@router.get("", response_model=list[FormOut])
def list_forms(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(Form).filter(Form.user_id == current_user.id).order_by(Form.updated_at.desc()).all()


@router.post("", response_model=FormOut, status_code=201)
def create_form(
    payload: FormCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    form = Form(user_id=current_user.id, status="ready_for_review", **payload.model_dump())
    db.add(form)
    db.flush()
    log_activity(db, current_user.id, "form_created", "forms", f"Created form '{form.title}'.", "forms", form.id)
    db.commit()
    db.refresh(form)
    return form


@router.put("/{form_id}", response_model=FormOut)
def update_form(
    form_id: int,
    payload: FormUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    form = db.query(Form).filter(Form.id == form_id, Form.user_id == current_user.id).first()
    if not form:
        raise HTTPException(status_code=404, detail="Form not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(form, k, v)
    log_activity(db, current_user.id, "form_edited", "forms", f"Reviewed/edited form '{form.title}'.", "forms", form.id)
    db.commit()
    db.refresh(form)
    return form


@router.get("/{form_id}/download")
def download_form(
    form_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    form = db.query(Form).filter(Form.id == form_id, Form.user_id == current_user.id).first()
    if not form:
        raise HTTPException(status_code=404, detail="Form not found")
    export_obj = {
        "form_id": form.id,
        "title": form.title,
        "form_type": form.form_type,
        "status": form.status,
        "fields": form.fields_data,
        "updated_at": form.updated_at.isoformat(),
    }
    return Response(
        content=json.dumps(export_obj, indent=2),
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="lifewise_form_{form.id}.json"'},
    )


@router.post("/{form_id}/prepare-submit")
def prepare_form_submission(
    form_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    form = db.query(Form).filter(Form.id == form_id, Form.user_id == current_user.id).first()
    if not form:
        raise HTTPException(status_code=404, detail="Form not found")
    if form.status == "submitted":
        raise HTTPException(status_code=400, detail="Form is already submitted.")
    form.status = "pending_approval"
    req = create_approval_request(
        db=db,
        user_id=current_user.id,
        action_type="submit_form",
        entity_type="forms",
        entity_id=form.id,
        title=f"Submit Form: {form.title}",
        description=f"Submit completed '{form.title}' ({form.form_type}) with {len(form.fields_data)} verified fields.",
        estimated_cost=0.0,
        consequences="Official form data will be formally submitted and locked against further edits.",
        proposed_payload={"form_id": form.id, "form_type": form.form_type, "fields_data": form.fields_data},
        ai_reasoning="AI pre-filled fields from OCR and profile; human review completed prior to submission.",
    )
    db.commit()
    return {"message": "Form submission queued in Human Approval Center.", "approval_id": req.id}


@router.delete("/{form_id}")
def delete_form(
    form_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    form = db.query(Form).filter(Form.id == form_id, Form.user_id == current_user.id).first()
    if not form:
        raise HTTPException(status_code=404, detail="Form not found")
    title = form.title
    db.delete(form)
    log_activity(db, current_user.id, "form_deleted", "forms", f"Deleted form '{title}'.")
    db.commit()
    return {"message": "Form deleted"}
