import type { QueryId } from "../engine/query_registry";

export const QUERY_TEMPLATES: Record<QueryId, string> = {
  financial_overview: `
    SELECT
      (
        SELECT COALESCE(SUM(amount_paise), 0)
        FROM income
        WHERE received_date >= ?
          AND received_date <= ?
      ) AS total_income_paise,
      (
        SELECT COALESCE(SUM(amount_paise), 0)
        FROM expenses
        WHERE expense_date >= ?
          AND expense_date <= ?
      ) AS total_expenses_paise,
      (
        SELECT COALESCE(SUM(amount_paise), 0)
        FROM income
        WHERE received_date >= ?
          AND received_date <= ?
      ) -
      (
        SELECT COALESCE(SUM(amount_paise), 0)
        FROM expenses
        WHERE expense_date >= ?
          AND expense_date <= ?
      ) AS net_balance_paise
  `,

  expense_list: `
    SELECT
      e.id,
      e.product_name,
      e.amount_paise,
      e.quantity,
      e.merchant,
      e.payment_method,
      e.expense_date,
      c.name AS category_name
    FROM expenses e
    INNER JOIN categories c
      ON c.id = e.category_id
    WHERE e.expense_date >= ?
      AND e.expense_date <= ?
    ORDER BY e.expense_date DESC, e.created_at DESC
    LIMIT ?
  `,

  category_breakdown: `
    SELECT
      c.id AS category_id,
      c.name AS category_name,
      COUNT(e.id) AS transaction_count,
      COALESCE(SUM(e.amount_paise), 0) AS total_amount_paise,
      COALESCE(AVG(e.amount_paise), 0) AS average_amount_paise
    FROM categories c
    INNER JOIN expenses e
      ON e.category_id = c.id
    WHERE e.expense_date >= ?
      AND e.expense_date <= ?
    GROUP BY c.id, c.name
    ORDER BY total_amount_paise DESC
    LIMIT 50
  `,

  income_summary: `
    SELECT
      source,
      COUNT(*) AS transaction_count,
      SUM(amount_paise) AS total_amount_paise,
      AVG(amount_paise) AS average_amount_paise
    FROM income
    WHERE received_date >= ?
      AND received_date <= ?
    GROUP BY source
    ORDER BY total_amount_paise DESC
    LIMIT 50
  `,

  monthly_trends: `
    WITH monthly_expenses AS (
      SELECT
        substr(expense_date, 1, 7) AS month,
        SUM(amount_paise) AS expenses_paise
      FROM expenses
      WHERE expense_date >= ?
        AND expense_date <= ?
      GROUP BY substr(expense_date, 1, 7)
    ),
    monthly_income AS (
      SELECT
        substr(received_date, 1, 7) AS month,
        SUM(amount_paise) AS income_paise
      FROM income
      WHERE received_date >= ?
        AND received_date <= ?
      GROUP BY substr(received_date, 1, 7)
    ),
    all_months AS (
      SELECT month FROM monthly_expenses
      UNION
      SELECT month FROM monthly_income
    )
    SELECT
      all_months.month,
      COALESCE(monthly_income.income_paise, 0) AS income_paise,
      COALESCE(monthly_expenses.expenses_paise, 0) AS expenses_paise,
      COALESCE(monthly_income.income_paise, 0)
        - COALESCE(monthly_expenses.expenses_paise, 0)
        AS net_balance_paise
    FROM all_months
    LEFT JOIN monthly_income
      ON monthly_income.month = all_months.month
    LEFT JOIN monthly_expenses
      ON monthly_expenses.month = all_months.month
    ORDER BY all_months.month ASC
    LIMIT 24
  `,

  budget_status: `
    SELECT
      b.id AS budget_id,
      b.month,
      c.id AS category_id,
      c.name AS category_name,
      b.monthly_limit_paise,
      COALESCE(SUM(e.amount_paise), 0) AS spent_paise,
      b.monthly_limit_paise - COALESCE(SUM(e.amount_paise), 0)
        AS remaining_paise
    FROM budgets b
    INNER JOIN categories c
      ON c.id = b.category_id
    LEFT JOIN expenses e
      ON e.category_id = b.category_id
      AND substr(e.expense_date, 1, 7) = b.month
    WHERE b.month = ?
    GROUP BY
      b.id,
      b.month,
      c.id,
      c.name,
      b.monthly_limit_paise
    ORDER BY spent_paise DESC
    LIMIT 50
  `,
};