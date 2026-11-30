import asyncio
import io
import sys
import unittest
from pathlib import Path

import httpx
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import main  # noqa: E402
from app.database import Base, get_db  # noqa: E402


class LifewiseEndToEndTests(unittest.IsolatedAsyncioTestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(bind=cls.engine)
        cls.TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=cls.engine)

        def override_get_db():
            db = cls.TestingSessionLocal()
            try:
                yield db
            finally:
                db.close()

        main.app.dependency_overrides[get_db] = override_get_db

    @classmethod
    def tearDownClass(cls):
        main.app.dependency_overrides.clear()

    async def asyncSetUp(self):
        self.client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=main.app),
            base_url="http://testserver",
        )

    async def asyncTearDown(self):
        await self.client.aclose()

    async def test_01_health_and_demo_login_and_dashboard(self):
        r = await self.client.get("/api/health")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["status"], "ok")

        r = await self.client.post("/api/auth/demo-login")
        self.assertEqual(r.status_code, 200)
        token = r.json()["access_token"]
        self.__class__.headers = {"Authorization": f"Bearer {token}"}

        dash = await self.client.get("/api/dashboard/overview", headers=self.headers)
        self.assertEqual(dash.status_code, 200)
        stats = dash.json()["stats"]
        self.assertGreaterEqual(stats["total_tasks"], 4)
        self.assertGreaterEqual(stats["pending_approvals"], 3)
        self.assertGreaterEqual(stats["upcoming_bills"], 2)
        self.assertGreaterEqual(stats["active_subscriptions"], 5)

    async def test_02_register_isolation_and_login(self):
        reg = await self.client.post(
            "/api/auth/register",
            json={
                "full_name": "Jane Tester",
                "email": "jane@example.com",
                "password": "Password123!",
                "phone": "555-0100",
                "address": "100 Main St",
            },
        )
        self.assertEqual(reg.status_code, 201)
        jane_headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
        bills = await self.client.get("/api/bills", headers=jane_headers)
        self.assertEqual(bills.status_code, 200)
        self.assertEqual(len(bills.json()), 0)

    async def test_03_ai_assistant_and_human_approval_gate(self):
        ai = await self.client.post(
            "/api/assistant/chat",
            headers=self.headers,
            json={"instruction": "Pay my internet bill of $79.99"},
        )
        self.assertEqual(ai.status_code, 200)
        body = ai.json()
        self.assertEqual(body["category"], "bill_payment")
        self.assertTrue(body["requires_approval"])
        approval_id = body["approval_request"]["id"]

        bills = (await self.client.get("/api/bills", headers=self.headers)).json()
        net_bill = next(b for b in bills if b["category"] == "internet")
        self.assertEqual(net_bill["status"], "pending_approval")

        app_res = await self.client.post(
            f"/api/approvals/{approval_id}/approve",
            headers=self.headers,
            json={"reviewer_notes": "Verified FiberNet invoice"},
        )
        self.assertEqual(app_res.status_code, 200)
        self.assertEqual(app_res.json()["status"], "approved")

        bills_after = (await self.client.get("/api/bills", headers=self.headers)).json()
        net_bill_after = next(b for b in bills_after if b["id"] == net_bill["id"])
        self.assertEqual(net_bill_after["status"], "paid")

    async def test_04_subscriptions_audit_and_rejection(self):
        audit = await self.client.post("/api/subscriptions/audit", headers=self.headers)
        self.assertEqual(audit.status_code, 200)
        self.assertGreaterEqual(len(audit.json()["flagged"]), 1)

        subs = (await self.client.get("/api/subscriptions", headers=self.headers)).json()
        target = subs[0]
        prep = await self.client.post(f"/api/subscriptions/{target['id']}/prepare-renewal", headers=self.headers)
        self.assertEqual(prep.status_code, 200)
        aid = prep.json()["approval_id"]

        rej = await self.client.post(
            f"/api/approvals/{aid}/reject",
            headers=self.headers,
            json={"reviewer_notes": "Hold off for now"},
        )
        self.assertEqual(rej.status_code, 200)
        self.assertEqual(rej.json()["status"], "rejected")

    async def test_05_document_ocr_autofill_edit_download_and_submit(self):
        sample_doc = b"Full Name: Alex Morgan\nEmail: demo@lifewise.ai\nPhone: +1 555-234-8910\nAddress: 742 Evergreen Terrace\nID Number: PASS-998811\n"
        up = await self.client.post(
            "/api/forms/documents/upload",
            headers=self.headers,
            files={"file": ("passport_note.txt", io.BytesIO(sample_doc), "text/plain")},
        )
        self.assertEqual(up.status_code, 201)
        doc_id = up.json()["id"]
        self.assertEqual(up.json()["extracted_fields"]["id_number"], "PASS-998811")

        af = await self.client.post(f"/api/forms/autofill?form_type=travel_visa&document_id={doc_id}", headers=self.headers)
        self.assertEqual(af.status_code, 201)
        form_id = af.json()["id"]

        dl = await self.client.get(f"/api/forms/{form_id}/download", headers=self.headers)
        self.assertEqual(dl.status_code, 200)

        prep = await self.client.post(f"/api/forms/{form_id}/prepare-submit", headers=self.headers)
        self.assertEqual(prep.status_code, 200)

    async def test_06_bookings_travel_groceries_and_activity(self):
        tr = await self.client.post(
            "/api/travel/generate",
            headers=self.headers,
            json={
                "destination": "Lisbon, Portugal",
                "start_date": "2026-12-10",
                "end_date": "2026-12-13",
                "budget": 2000,
                "preferences": {"style": "cultural"},
            },
        )
        self.assertEqual(tr.status_code, 201)
        self.assertEqual(len(tr.json()["itinerary"]), 4)

        gl = await self.client.post("/api/groceries/lists/generate-weekly", headers=self.headers)
        self.assertEqual(gl.status_code, 201)
        self.assertGreater(len(gl.json()["items"]), 0)

        bk = await self.client.post(
            "/api/bookings",
            headers=self.headers,
            json={
                "title": "Dental Checkup",
                "category": "medical",
                "provider": "BrightSmile",
                "location": "Austin",
                "booking_datetime": "2026-12-15T10:30:00",
                "estimated_cost": 80,
            },
        )
        self.assertEqual(bk.status_code, 201)

        act = await self.client.get("/api/activity", headers=self.headers)
        self.assertEqual(act.status_code, 200)
        self.assertGreater(len(act.json()), 5)


if __name__ == "__main__":
    unittest.main(verbosity=2)
