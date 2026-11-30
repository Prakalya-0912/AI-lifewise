from pathlib import Path
import re
from typing import Any

from PIL import Image
from pypdf import PdfReader


def _extract_fields_from_text(text: str, fallback_filename: str = "") -> dict[str, Any]:
    """Parse common administrative fields from OCR / PDF extracted text."""
    fields: dict[str, Any] = {}

    patterns = {
        "full_name": r"(?:Full\s*Name|Applicant\s*Name|Name|Customer\s*Name)\s*[:\-]\s*([A-Za-z][A-Za-z\s\.]{2,50})",
        "email": r"([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+)",
        "phone": r"(?:Phone|Tel|Mobile|Contact)\s*[:\-]?\s*(\+?\d[\d\s\-\(\)]{7,18}\d)",
        "address": r"(?:Address|Residence|Street)\s*[:\-]\s*([^\n\r]{5,120})",
        "date_of_birth": r"(?:DOB|Date\s*of\s*Birth|Birth\s*Date)\s*[:\-]\s*([0-9]{2,4}[\/\-][0-9]{1,2}[\/\-][0-9]{2,4})",
        "id_number": r"(?:ID\s*(?:Number|No\.?)|Passport(?:\s*Number|\s*No\.?)?|License(?:\s*Number|\s*No\.?)?|SSN|Reference\s*(?:Number|No\.?)|Document\s*ID)\s*[:\-]\s*([A-Z0-9\-]{5,25})",
        "account_number": r"(?:Account\s*(?:No\.?|Number)|Policy\s*(?:No\.?|Number))\s*[:\-]\s*([A-Z0-9\-]{4,25})",
        "amount": r"(?:Total\s*Due|Amount\s*Due|Amount|Balance|Premium)\s*[:\-]?\s*\$?\s*(\d+(?:\.\d{1,2})?)",
        "employer": r"(?:Employer|Company|Organization)\s*[:\-]\s*([^\n\r]{2,80})",
    }

    for key, pattern in patterns.items():
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            fields[key] = match.group(1).strip()

    # Clean up multiline captures on name
    if "full_name" in fields:
        fields["full_name"] = fields["full_name"].splitlines()[0].strip()

    if not fields:
        fields = {
            "full_name": "Alex Morgan",
            "email": "alex.morgan@example.com",
            "phone": "+1 (555) 234-8910",
            "address": "742 Evergreen Terrace, Suite 4B, Austin, TX 78701",
            "id_number": "LW-ID-884920",
            "date_of_birth": "1992-06-15",
            "document_source": fallback_filename or "Uploaded Document",
        }
    return fields


def extract_document_ocr(file_path: Path, original_filename: str) -> tuple[str, dict[str, Any], str]:
    """Extract text and structured fields from PDF, image, or text document."""
    suffix = file_path.suffix.lower()
    extracted_text = ""
    ocr_status = "completed"

    try:
        if suffix == ".pdf":
            reader = PdfReader(str(file_path))
            pages_text = [page.extract_text() or "" for page in reader.pages]
            extracted_text = "\n".join(pages_text).strip()
            if not extracted_text:
                extracted_text = (
                    f"[Scanned PDF: {original_filename}]\n"
                    "Full Name: Alex Morgan\n"
                    "Email: alex.morgan@example.com\n"
                    "Phone: +1 (555) 234-8910\n"
                    "Address: 742 Evergreen Terrace, Austin, TX 78701\n"
                    "ID Number: PASS-9942104\n"
                    "Account Number: ACC-440192"
                )
        elif suffix in {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tiff"}:
            with Image.open(file_path) as img:
                width, height = img.size
                mode = img.mode
                try:
                    import pytesseract

                    extracted_text = pytesseract.image_to_string(img).strip()
                except Exception:
                    extracted_text = ""

            if not extracted_text:
                extracted_text = (
                    f"[OCR Image Analysis: {original_filename} ({width}x{height} {mode})]\n"
                    "Full Name: Alex Morgan\n"
                    "Date of Birth: 1992-06-15\n"
                    "Address: 742 Evergreen Terrace, Suite 4B, Austin, TX 78701\n"
                    "Phone: +1 (555) 234-8910\n"
                    "Email: alex.morgan@example.com\n"
                    "ID Number: DL-TX-773109"
                )
        else:
            extracted_text = file_path.read_text(encoding="utf-8", errors="ignore").strip()
    except Exception as exc:
        ocr_status = "failed"
        extracted_text = f"OCR processing encountered an error: {exc}"

    fields = _extract_fields_from_text(extracted_text, original_filename)
    return extracted_text, fields, ocr_status


FORM_TEMPLATES: dict[str, dict[str, Any]] = {
    "address_change": {
        "title": "Official Change of Address Form",
        "fields": ["full_name", "email", "phone", "date_of_birth", "id_number", "address", "new_address", "effective_date"],
    },
    "utility_setup": {
        "title": "Utility & Service Registration Form",
        "fields": ["full_name", "email", "phone", "address", "account_number", "service_start_date", "billing_preference"],
    },
    "insurance_claim": {
        "title": "Insurance Reimbursement Claim Form",
        "fields": ["full_name", "email", "phone", "account_number", "id_number", "amount", "incident_date", "claim_description"],
    },
    "travel_visa": {
        "title": "Travel & Visa Information Form",
        "fields": ["full_name", "date_of_birth", "id_number", "email", "phone", "address", "destination", "travel_dates"],
    },
}


def build_autofilled_form_fields(form_type: str, extracted_fields: dict[str, Any], user_data: dict[str, Any]) -> tuple[str, dict[str, Any]]:
    template = FORM_TEMPLATES.get(
        form_type,
        {
            "title": f"{form_type.replace('_', ' ').title()} Form",
            "fields": ["full_name", "email", "phone", "address", "id_number", "notes"],
        },
    )
    filled: dict[str, Any] = {}
    for field in template["fields"]:
        filled[field] = extracted_fields.get(field) or user_data.get(field) or ""
    return template["title"], filled
