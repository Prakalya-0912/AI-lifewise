# LIFEWISE AI – Smart Life Administration Agent

**LIFEWISE AI** is a full-stack, AI-powered personal life administration platform designed to automate everyday administrative tasks—bill tracking, subscription optimization, OCR form filling, appointment bookings, travel planning, and grocery management—while keeping humans strictly in control of irreversible actions through a dedicated **Human Approval Center**.

---

## Architecture & Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS (Light & Dark Mode), Recharts, Lucide React, React Router
- **Backend:** Python 3.11+, FastAPI, SQLAlchemy ORM, PyMySQL, JWT (`PyJWT`), `bcrypt` password hashing, `httpx`, `pypdf`, `Pillow`, `pytesseract`
- **Database:** MySQL 8.0 (`lifewise_ai`, 13 relational tables with foreign keys & cascade rules)
- **AI Engine:** OpenAI-compatible or Google Gemini API integration (`OPENAI_API_KEY` / `GEMINI_API_KEY`) with a built-in deterministic rule-based NLP fallback

---

## Project Structure

```text
agentware/
├── backend/
│   ├── app/
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── models.py          # 13 SQLAlchemy MySQL models
│   │   ├── schemas.py
│   │   ├── auth.py            # bcrypt + JWT auth & user isolation
│   │   ├── seed.py            # Demo user & sample data seeder
│   │   ├── services/
│   │   │   ├── ai_agent.py        # 11-step AI Agent workflow + LLM/NLP fallback
│   │   │   ├── ocr_service.py     # PDF/image OCR + form auto-fill
│   │   │   ├── approval_service.py# Explicit approval execution engine
│   │   │   └── audit_service.py   # Activity logs & notifications
│   │   └── routers/           # Modular FastAPI routers for all 8+ modules
│   ├── main.py
│   ├── requirements.txt
│   └── .env.example
├── database/
│   ├── schema.sql             # Complete MySQL 8.0 DDL for all 13 tables
│   └── seed.sql
└── frontend/
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── api/client.js
        ├── context/           # AuthContext & ThemeContext
        ├── components/        # Sidebar, Topbar, StatCard, CalendarWidget, QuickChatWidget, etc.
        └── pages/             # All 14 required pages
```

---

## Prerequisites

- **MySQL 8.0+** running locally on `127.0.0.1:3306`
- **Python 3.11+** (or `uv`)
- **Node.js 20+** and `npm`
- *(Optional)* Tesseract OCR binary on PATH for image text OCR (`pypdf` works natively for PDFs; intelligent fallback handles scanned documents)
- *(Optional)* `OPENAI_API_KEY` or `GEMINI_API_KEY` for LLM-backed parsing (works out-of-the-box without an API key using the rule-based NLP engine)

---

## Installation & Setup

### 1. Configure MySQL & Environment Variables

Copy `backend/.env.example` to `backend/.env` and update your MySQL credentials if needed:

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env`:
```ini
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=your_mysql_password
MYSQL_DATABASE=lifewise_ai
JWT_SECRET_KEY=replace-with-a-strong-random-secret
```

*(Optional)* You can also initialize the database manually using `database/schema.sql`. Otherwise, the FastAPI backend automatically creates the `lifewise_ai` database, all 13 tables, and seeds the demo account on startup.

### 2. Backend Setup & Run

```bash
cd backend
python -m venv .venv
# On Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# Install dependencies:
pip install -r requirements.txt
# Start the FastAPI server:
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

API docs will be available at `http://127.0.0.1:8000/docs`.

### 3. Frontend Setup & Run

```bash
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.

---

## Demo Account

Click **"One-Click Demo Sign In"** on `/login`, or sign in with:
- **Email:** `demo@lifewise.ai`
- **Password:** `DemoPass123!`

---

## 14 Application Pages & 8 Core Modules

1. **Landing Page** (`/`)
2. **User Registration** (`/register`)
3. **User Login** (`/login`)
4. **Main Dashboard** (`/dashboard`) – KPI cards, Recharts analytics, Quick AI Chat, Calendar View, Notifications Panel, Recent Activities
5. **AI Personal Assistant** (`/assistant`) – Natural language command console, 11-step workflow trace, task manager, proactive recommendations
6. **Smart Bill Management** (`/bills`) – Utility & bill tracking, overdue detection, reminders, approval-gated payment preparation
7. **Subscription Tracker** (`/subscriptions`) – OTT/insurance/software renewals, AI duplicate & low-usage audit, approval-gated renewals/cancellations
8. **Document & Form Assistant** (`/forms`) – PDF/image upload & OCR extraction, auto-filled editable forms, JSON download, approval-gated submission
9. **Booking Management** (`/bookings`) – Appointments/service reservations, confirmation codes, approval-gated confirmation/cancellation
10. **AI Travel Planner** (`/travel`) – Destination/budget/dates input, day-wise itinerary, transport & stay comparisons, approval-gated booking
11. **Grocery Manager** (`/groceries`) – Auto-categorized items, frequent items, AI weekly smart list generator, approval-gated ordering
12. **Human Approval Center** (`/approvals`) – Review costs & consequences, edit proposed payloads, Approve & Execute or Reject
13. **Activity History** (`/activity`) – Filterable audit log across all modules and actors (`user`, `ai_agent`, `system`)
14. **User Profile & Settings** (`/settings`) – Profile info, Light/Dark mode, AI guardrail toggles, password update

---

## Safety & Human-in-the-Loop Policy

- No payment, subscription renewal/cancellation, booking confirmation/cancellation, form submission, travel reservation, or grocery order is executed by the AI agent directly.
- Every irreversible action is staged in `approval_requests`, surfaced in the **Human Approval Center**, and executed only after an explicit authenticated `POST /api/approvals/{id}/approve` request from the human user.
