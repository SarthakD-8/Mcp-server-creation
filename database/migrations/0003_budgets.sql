-- SQL schema

-- =====================================================
-- Migration: 0003_budgets
-- Monthly category budgets
-- =====================================================

CREATE TABLE IF NOT EXISTS budgets (
    id TEXT PRIMARY KEY,

    category_id TEXT NOT NULL,

    month TEXT NOT NULL
        CHECK (
            length(month) = 7
            AND substr(month, 5, 1) = '-'
            AND date(month || '-01') IS NOT NULL
            AND strftime('%Y-%m', date(month || '-01')) = month
        ),

    monthly_limit_paise INTEGER NOT NULL
        CHECK (
            typeof(monthly_limit_paise) = 'integer'
            AND monthly_limit_paise > 0
        ),

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (category_id)
        REFERENCES categories(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    UNIQUE(category_id, month)
);

CREATE INDEX IF NOT EXISTS idx_budgets_month
ON budgets(month);

CREATE INDEX IF NOT EXISTS idx_budgets_category_month
ON budgets(category_id, month);
