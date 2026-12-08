
-- =====================================================
-- Migration: 0002_expense_indexes
-- Query optimization
-- =====================================================

-- Expense date filtering
CREATE INDEX IF NOT EXISTS idx_expenses_date
ON expenses(expense_date DESC);

-- Category-based reports
CREATE INDEX IF NOT EXISTS idx_expenses_category_date
ON expenses(category_id, expense_date DESC);

-- Product-based reports
CREATE INDEX IF NOT EXISTS idx_expenses_product
ON expenses(product_name);

-- Merchant analytics
CREATE INDEX IF NOT EXISTS idx_expenses_merchant
ON expenses(merchant);

-- Income history
CREATE INDEX IF NOT EXISTS idx_income_received_date
ON income(received_date DESC);

-- Income source analytics
CREATE INDEX IF NOT EXISTS idx_income_source
ON income(source);
