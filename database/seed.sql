-- SQL schema

-- =====================================================
-- Expense Intelligence Platform
-- Initial category seed data
-- =====================================================

INSERT OR IGNORE INTO categories
(id, name, icon, is_system)
VALUES
('food', 'Food', 'utensils', 1),
('groceries', 'Groceries', 'shopping-basket', 1),
('transport', 'Transportation', 'car', 1),
('shopping', 'Shopping', 'shopping-bag', 1),
('education', 'Education', 'book-open', 1),
('entertainment', 'Entertainment', 'clapperboard', 1),
('healthcare', 'Healthcare', 'heart-pulse', 1),
('utilities', 'Utilities', 'zap', 1),
('housing', 'Rent & Housing', 'house', 1),
('personal-care', 'Personal Care', 'user', 1),
('travel', 'Travel', 'plane', 1),
('other', 'Other', 'tag', 1);
