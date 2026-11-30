-- LIFEWISE AI – Smart Life Administration Agent
-- Complete MySQL 8.0 Schema (13 Core Tables + Foreign Keys & Indexes)

CREATE DATABASE IF NOT EXISTS lifewise_ai
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE lifewise_ai;

-- 1. Users
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(180) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(30) DEFAULT '',
    address VARCHAR(255) DEFAULT '',
    currency VARCHAR(10) DEFAULT 'USD',
    timezone VARCHAR(64) DEFAULT 'UTC',
    theme_preference VARCHAR(16) DEFAULT 'light',
    preferences JSON NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_users_email (email)
) ENGINE=InnoDB;

-- 2. Tasks
CREATE TABLE IF NOT EXISTS tasks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    category VARCHAR(60) NOT NULL DEFAULT 'general',
    priority ENUM('low', 'medium', 'high', 'urgent') NOT NULL DEFAULT 'medium',
    status ENUM('pending', 'in_progress', 'completed') NOT NULL DEFAULT 'pending',
    due_date DATE NULL,
    ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
    ai_recommendation TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME NULL,
    CONSTRAINT fk_tasks_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_tasks_user_status (user_id, status),
    INDEX idx_tasks_due_date (due_date)
) ENGINE=InnoDB;

-- 3. Bills
CREATE TABLE IF NOT EXISTS bills (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(180) NOT NULL,
    provider VARCHAR(140) NOT NULL,
    category ENUM('electricity', 'water', 'internet', 'mobile', 'gas', 'rent', 'other') NOT NULL DEFAULT 'other',
    amount DECIMAL(10, 2) NOT NULL,
    due_date DATE NOT NULL,
    status ENUM('upcoming', 'overdue', 'pending_approval', 'paid') NOT NULL DEFAULT 'upcoming',
    account_number VARCHAR(80) DEFAULT '',
    auto_pay BOOLEAN NOT NULL DEFAULT FALSE,
    notes TEXT NULL,
    paid_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_bills_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_bills_user_status (user_id, status),
    INDEX idx_bills_due_date (due_date)
) ENGINE=InnoDB;

-- 4. Subscriptions
CREATE TABLE IF NOT EXISTS subscriptions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    name VARCHAR(160) NOT NULL,
    provider VARCHAR(140) NOT NULL,
    category ENUM('ott', 'membership', 'insurance', 'software', 'fitness', 'other') NOT NULL DEFAULT 'other',
    cost DECIMAL(10, 2) NOT NULL,
    billing_cycle ENUM('monthly', 'quarterly', 'yearly') NOT NULL DEFAULT 'monthly',
    renewal_date DATE NOT NULL,
    status ENUM('active', 'flagged_unused', 'duplicate', 'pending_renewal', 'pending_cancellation', 'cancelled') NOT NULL DEFAULT 'active',
    usage_score INT NOT NULL DEFAULT 80,
    notes TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_subscriptions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_subscriptions_user_status (user_id, status),
    INDEX idx_subscriptions_renewal (renewal_date)
) ENGINE=InnoDB;

-- 5. Documents
CREATE TABLE IF NOT EXISTS documents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    filename VARCHAR(255) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_type VARCHAR(60) NOT NULL,
    file_size INT NOT NULL DEFAULT 0,
    extracted_text LONGTEXT NULL,
    extracted_fields JSON NULL,
    ocr_status ENUM('pending', 'completed', 'failed') NOT NULL DEFAULT 'pending',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_documents_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_documents_user (user_id)
) ENGINE=InnoDB;

-- 6. Forms
CREATE TABLE IF NOT EXISTS forms (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    document_id INT NULL,
    form_type VARCHAR(100) NOT NULL,
    title VARCHAR(200) NOT NULL,
    fields_data JSON NOT NULL,
    status ENUM('draft', 'ready_for_review', 'pending_approval', 'submitted') NOT NULL DEFAULT 'draft',
    submitted_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_forms_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_forms_document FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE SET NULL,
    INDEX idx_forms_user_status (user_id, status)
) ENGINE=InnoDB;

-- 7. Bookings
CREATE TABLE IF NOT EXISTS bookings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    category ENUM('appointment', 'service', 'reservation', 'medical', 'dining', 'other') NOT NULL DEFAULT 'appointment',
    provider VARCHAR(160) NOT NULL,
    location VARCHAR(255) DEFAULT '',
    booking_datetime DATETIME NOT NULL,
    estimated_cost DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    status ENUM('draft', 'pending_approval', 'confirmed', 'pending_cancellation', 'cancelled') NOT NULL DEFAULT 'draft',
    confirmation_code VARCHAR(64) DEFAULT '',
    notes TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_bookings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_bookings_user_status (user_id, status),
    INDEX idx_bookings_datetime (booking_datetime)
) ENGINE=InnoDB;

-- 8. Travel Plans
CREATE TABLE IF NOT EXISTS travel_plans (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    destination VARCHAR(180) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    budget DECIMAL(10, 2) NOT NULL,
    estimated_cost DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    preferences JSON NULL,
    itinerary JSON NULL,
    transport_options JSON NULL,
    accommodation_options JSON NULL,
    status ENUM('draft', 'pending_approval', 'booked', 'cancelled') NOT NULL DEFAULT 'draft',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_travel_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_travel_user_status (user_id, status)
) ENGINE=InnoDB;

-- 9. Grocery Lists
CREATE TABLE IF NOT EXISTS grocery_lists (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(180) NOT NULL,
    list_type ENUM('weekly', 'quick', 'ai_suggested') NOT NULL DEFAULT 'weekly',
    status ENUM('active', 'pending_approval', 'ordered', 'completed') NOT NULL DEFAULT 'active',
    estimated_total DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_grocery_lists_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_grocery_lists_user (user_id)
) ENGINE=InnoDB;

-- 10. Grocery Items
CREATE TABLE IF NOT EXISTS grocery_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    list_id INT NOT NULL,
    user_id INT NOT NULL,
    name VARCHAR(160) NOT NULL,
    category ENUM('produce', 'dairy', 'bakery', 'pantry', 'beverages', 'household', 'meat_seafood', 'frozen', 'other') NOT NULL DEFAULT 'other',
    quantity DECIMAL(10, 2) NOT NULL DEFAULT 1.00,
    unit VARCHAR(30) NOT NULL DEFAULT 'pcs',
    estimated_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    is_checked BOOLEAN NOT NULL DEFAULT FALSE,
    purchase_frequency INT NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_grocery_items_list FOREIGN KEY (list_id) REFERENCES grocery_lists(id) ON DELETE CASCADE,
    CONSTRAINT fk_grocery_items_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_grocery_items_list (list_id),
    INDEX idx_grocery_items_user_name (user_id, name)
) ENGINE=InnoDB;

-- 11. Approval Requests
CREATE TABLE IF NOT EXISTS approval_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    action_type VARCHAR(80) NOT NULL,
    entity_type VARCHAR(60) NOT NULL,
    entity_id INT NULL,
    title VARCHAR(220) NOT NULL,
    description TEXT NOT NULL,
    estimated_cost DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    consequences TEXT NOT NULL,
    proposed_payload JSON NULL,
    ai_reasoning TEXT NULL,
    status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    reviewer_notes TEXT NULL,
    reviewed_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_approvals_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_approvals_user_status (user_id, status)
) ENGINE=InnoDB;

-- 12. Activity Logs
CREATE TABLE IF NOT EXISTS activity_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    action VARCHAR(120) NOT NULL,
    module VARCHAR(60) NOT NULL,
    entity_type VARCHAR(60) NULL,
    entity_id INT NULL,
    details TEXT NOT NULL,
    metadata JSON NULL,
    actor ENUM('user', 'ai_agent', 'system') NOT NULL DEFAULT 'user',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_activity_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_activity_user_created (user_id, created_at)
) ENGINE=InnoDB;

-- 13. Notifications
CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    type ENUM('reminder', 'approval', 'alert', 'info', 'success') NOT NULL DEFAULT 'info',
    module VARCHAR(60) NOT NULL DEFAULT 'system',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    link VARCHAR(120) DEFAULT '/dashboard',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_notifications_user_read (user_id, is_read)
) ENGINE=InnoDB;
