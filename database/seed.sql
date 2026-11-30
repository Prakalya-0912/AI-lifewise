-- LIFEWISE AI Sample Demo Seed Script (Optional SQL reference)
-- Note: The FastAPI backend automatically seeds demo@lifewise.ai on startup
-- and via POST /api/auth/demo-login with a securely bcrypt-hashed password.

USE lifewise_ai;

-- Demo credentials:
-- Email: demo@lifewise.ai
-- Password (when seeded by backend): DemoPass123!

INSERT IGNORE INTO users (id, full_name, email, password_hash, phone, address, currency, timezone, theme_preference)
VALUES (
    1,
    'Alex Morgan',
    'demo@lifewise.ai',
    '$2b$12$8J3eH5K0kH4qL3V0L0q5w.O8nK7V5h6W5L8oQ2yB6nZ9K8qW5G4uS',
    '+1 (555) 234-8910',
    '742 Evergreen Terrace, Suite 4B, Austin, TX 78701',
    'USD',
    'America/Chicago',
    'light'
);
