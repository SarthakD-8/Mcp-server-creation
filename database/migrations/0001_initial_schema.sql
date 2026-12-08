
-- =====================================================
-- Expense Intelligence Platform
-- Migration: 0001_initial_schema
-- Currency: INR (stored in paise)
-- =====================================================

-- -----------------------------------------------------
-- CATEGORIES
-- -----------------------------------------------------

CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,

    name TEXT NOT NULL COLLATE NOCASE UNIQUE,

    icon TEXT NOT NULL DEFAULT 'tag',

    is_system INTEGER NOT NULL DEFAULT 1
        CHECK (is_system IN (0, 1)),

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- -----------------------------------------------------
-- INCOME
-- -----------------------------------------------------

CREATE TABLE IF NOT EXISTS income (
    id TEXT PRIMARY KEY,

    source TEXT NOT NULL
        CHECK (length(trim(source)) > 0),

    amount_paise INTEGER NOT NULL
        CHECK (
            typeof(amount_paise) = 'integer'
            AND amount_paise > 0
        ),

    received_date TEXT NOT NULL
        CHECK (
            length(received_date) = 10
            AND date(received_date) IS NOT NULL
            AND date(received_date) = received_date
        ),

    description TEXT,

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- -----------------------------------------------------
-- EXPENSES
-- -----------------------------------------------------

CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY,

    category_id TEXT NOT NULL,

    product_name TEXT NOT NULL
        CHECK (length(trim(product_name)) > 0),

    amount_paise INTEGER NOT NULL
        CHECK (
            typeof(amount_paise) = 'integer'
            AND amount_paise > 0
        ),

    quantity INTEGER NOT NULL DEFAULT 1
        CHECK (
            typeof(quantity) = 'integer'
            AND quantity > 0
        ),

    merchant TEXT,

    payment_method TEXT NOT NULL DEFAULT 'other'
        CHECK (
            payment_method IN (
                'cash',
                'upi',
                'debit_card',
                'credit_card',
                'net_banking',
                'other'
            )
        ),

    expense_date TEXT NOT NULL
        CHECK (
            length(expense_date) = 10
            AND date(expense_date) IS NOT NULL
            AND date(expense_date) = expense_date
        ),

    notes TEXT,

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (category_id)
        REFERENCES categories(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);
