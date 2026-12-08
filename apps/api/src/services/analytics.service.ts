export interface MonthlySummary {
  month: string;
  total_income_paise: number;
  total_expenses_paise: number;
  remaining_balance_paise: number;
  transaction_count: number;
}

export interface CategoryExpense {
  category_id: string;
  category_name: string;
  category_icon: string;
  total_paise: number;
  transaction_count: number;
}

export interface BudgetUtilization {
  budget_id: string;
  category_id: string;
  category_name: string;
  monthly_limit_paise: number;
  spent_paise: number;
  remaining_paise: number;
  utilization_percentage: number;
  status: "healthy" | "warning" | "exceeded";
}

function getMonthRange(month: string): {
  startDate: string;
  endDate: string;
} {
  const [year, monthNumber] = month.split("-").map(Number);

  const lastDay = new Date(
    Date.UTC(year, monthNumber, 0),
  ).getUTCDate();

  return {
    startDate: `${month}-01`,
    endDate: `${month}-${String(lastDay).padStart(2, "0")}`,
  };
}

export async function getMonthlySummary(
  db: D1Database,
  month: string,
): Promise<MonthlySummary> {
  const { startDate, endDate } = getMonthRange(month);

  const [incomeResult, expenseResult] = await Promise.all([
    db
      .prepare(
        `SELECT COALESCE(SUM(amount_paise), 0) AS total
        FROM income
        WHERE received_date BETWEEN ? AND ?`,
      )
      .bind(startDate, endDate)
      .first<{ total: number }>(),

    db
      .prepare(
        `SELECT
          COALESCE(SUM(amount_paise), 0) AS total,
          COUNT(*) AS transaction_count
        FROM expenses
        WHERE expense_date BETWEEN ? AND ?`,
      )
      .bind(startDate, endDate)
      .first<{
        total: number;
        transaction_count: number;
      }>(),
  ]);

  const totalIncome = incomeResult?.total ?? 0;
  const totalExpenses = expenseResult?.total ?? 0;

  return {
    month,
    total_income_paise: totalIncome,
    total_expenses_paise: totalExpenses,
    remaining_balance_paise: totalIncome - totalExpenses,
    transaction_count: expenseResult?.transaction_count ?? 0,
  };
}

export async function getCategoryExpenses(
  db: D1Database,
  month: string,
): Promise<CategoryExpense[]> {
  const { startDate, endDate } = getMonthRange(month);

  const result = await db
    .prepare(
      `SELECT
        c.id AS category_id,
        c.name AS category_name,
        c.icon AS category_icon,
        COALESCE(SUM(e.amount_paise), 0) AS total_paise,
        COUNT(e.id) AS transaction_count
      FROM categories c
      LEFT JOIN expenses e
        ON e.category_id = c.id
        AND e.expense_date BETWEEN ? AND ?
      GROUP BY c.id, c.name, c.icon
      ORDER BY total_paise DESC`,
    )
    .bind(startDate, endDate)
    .all<CategoryExpense>();

  return result.results ?? [];
}

export async function getMonthlyExpenditure(
  db: D1Database,
  year: number,
): Promise<
  {
    month: string;
    total_expenses_paise: number;
    total_income_paise: number;
  }[]
> {
  const result = await db
    .prepare(
      `WITH months AS (
        SELECT
          strftime('%Y-%m', expense_date) AS month,
          SUM(amount_paise) AS total
        FROM expenses
        WHERE expense_date >= ? AND expense_date < ?
        GROUP BY strftime('%Y-%m', expense_date)
      ),
      incomes AS (
        SELECT
          strftime('%Y-%m', received_date) AS month,
          SUM(amount_paise) AS total
        FROM income
        WHERE received_date >= ? AND received_date < ?
        GROUP BY strftime('%Y-%m', received_date)
      )
      SELECT
        COALESCE(months.month, incomes.month) AS month,
        COALESCE(months.total, 0) AS total_expenses_paise,
        COALESCE(incomes.total, 0) AS total_income_paise
      FROM months
      LEFT JOIN incomes ON months.month = incomes.month

      UNION ALL

      SELECT
        incomes.month,
        0 AS total_expenses_paise,
        incomes.total AS total_income_paise
      FROM incomes
      WHERE incomes.month NOT IN (SELECT month FROM months)

      ORDER BY month`,
    )
    .bind(
      `${year}-01-01`,
      `${year + 1}-01-01`,
      `${year}-01-01`,
      `${year + 1}-01-01`,
    )
    .all<{
      month: string;
      total_expenses_paise: number;
      total_income_paise: number;
    }>();

  return result.results ?? [];
}

export async function getBudgetUtilization(
  db: D1Database,
  month: string,
): Promise<BudgetUtilization[]> {
  const { startDate, endDate } = getMonthRange(month);

  const result = await db
    .prepare(
      `SELECT
        b.id AS budget_id,
        b.category_id,
        c.name AS category_name,
        b.monthly_limit_paise,
        COALESCE(SUM(e.amount_paise), 0) AS spent_paise
      FROM budgets b
      JOIN categories c ON c.id = b.category_id
      LEFT JOIN expenses e
        ON e.category_id = b.category_id
        AND e.expense_date BETWEEN ? AND ?
      WHERE b.month = ?
      GROUP BY
        b.id,
        b.category_id,
        c.name,
        b.monthly_limit_paise
      ORDER BY c.name`,
    )
    .bind(startDate, endDate, month)
    .all<{
      budget_id: string;
      category_id: string;
      category_name: string;
      monthly_limit_paise: number;
      spent_paise: number;
    }>();

  return (result.results ?? []).map((budget) => {
    const remaining =
      budget.monthly_limit_paise - budget.spent_paise;

    const percentage =
      (budget.spent_paise / budget.monthly_limit_paise) * 100;

    return {
      ...budget,
      remaining_paise: remaining,
      utilization_percentage: Number(percentage.toFixed(2)),
      status:
        percentage >= 100
          ? "exceeded"
          : percentage >= 80
            ? "warning"
            : "healthy",
    };
  });
}