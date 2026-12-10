export type SqlLabQueryId =
  | "financial_overview"
  | "expense_list"
  | "category_breakdown"
  | "income_summary"
  | "monthly_trends"
  | "budget_status";

export type ApprovedQueryId = SqlLabQueryId;

export interface SqlLabIntent {
  queryId: SqlLabQueryId;
  parameters: Record<string, string | number>;
  period: string;
  explanation: string;
}

export interface SqlLabResult {
  queryId: SqlLabQueryId;
  explanation: string;
  period: string;
  rowCount: number;
  rows: Record<string, unknown>[];
  currency: "INR";
  moneyUnit: "paise";
}

const queries: Record<SqlLabQueryId, {
  sql: string;
  parameters: string[];
  maxRows: number;
}> = {
  financial_overview: {
    sql: `
      WITH date_range AS (SELECT ? AS start_date, ? AS end_date)
      SELECT
        (SELECT COALESCE(SUM(amount_paise), 0)
         FROM income, date_range
         WHERE received_date BETWEEN start_date AND end_date)
          AS total_income_paise,
        (SELECT COALESCE(SUM(amount_paise), 0)
         FROM expenses, date_range
         WHERE expense_date BETWEEN start_date AND end_date)
          AS total_expenses_paise,
        (SELECT COALESCE(SUM(amount_paise), 0)
         FROM income, date_range
         WHERE received_date BETWEEN start_date AND end_date)
        -
        (SELECT COALESCE(SUM(amount_paise), 0)
         FROM expenses, date_range
         WHERE expense_date BETWEEN start_date AND end_date)
          AS net_balance_paise
    `,
    parameters: ["startDate", "endDate"],
    maxRows: 1,
  },

  expense_list: {
    sql: `
      SELECT e.id, e.product_name, e.amount_paise, e.quantity,
             e.merchant, e.payment_method, e.expense_date,
             c.name AS category_name
      FROM expenses e
      INNER JOIN categories c ON c.id = e.category_id
      WHERE e.expense_date BETWEEN ? AND ?
      ORDER BY e.expense_date DESC, e.created_at DESC
      LIMIT ?
    `,
    parameters: ["startDate", "endDate", "limit"],
    maxRows: 100,
  },

  category_breakdown: {
    sql: `
      SELECT c.id AS category_id, c.name AS category_name,
             COUNT(e.id) AS transaction_count,
             SUM(e.amount_paise) AS total_amount_paise,
             AVG(e.amount_paise) AS average_amount_paise
      FROM expenses e
      INNER JOIN categories c ON c.id = e.category_id
      WHERE e.expense_date BETWEEN ? AND ?
      GROUP BY c.id, c.name
      ORDER BY total_amount_paise DESC
      LIMIT 50
    `,
    parameters: ["startDate", "endDate"],
    maxRows: 50,
  },

  income_summary: {
    sql: `
      SELECT source, COUNT(*) AS transaction_count,
             SUM(amount_paise) AS total_amount_paise,
             AVG(amount_paise) AS average_amount_paise
      FROM income
      WHERE received_date BETWEEN ? AND ?
      GROUP BY source
      ORDER BY total_amount_paise DESC
      LIMIT 50
    `,
    parameters: ["startDate", "endDate"],
    maxRows: 50,
  },

  monthly_trends: {
    sql: `
      WITH date_range AS (SELECT ? AS start_date, ? AS end_date),
      monthly_expenses AS (
        SELECT substr(expense_date, 1, 7) AS month,
               SUM(amount_paise) AS expenses_paise
        FROM expenses, date_range
        WHERE expense_date BETWEEN start_date AND end_date
        GROUP BY substr(expense_date, 1, 7)
      ),
      monthly_income AS (
        SELECT substr(received_date, 1, 7) AS month,
               SUM(amount_paise) AS income_paise
        FROM income, date_range
        WHERE received_date BETWEEN start_date AND end_date
        GROUP BY substr(received_date, 1, 7)
      ),
      all_months AS (
        SELECT month FROM monthly_expenses
        UNION
        SELECT month FROM monthly_income
      )
      SELECT all_months.month,
             COALESCE(monthly_income.income_paise, 0) AS income_paise,
             COALESCE(monthly_expenses.expenses_paise, 0) AS expenses_paise,
             COALESCE(monthly_income.income_paise, 0)
               - COALESCE(monthly_expenses.expenses_paise, 0)
               AS net_balance_paise
      FROM all_months
      LEFT JOIN monthly_income ON monthly_income.month = all_months.month
      LEFT JOIN monthly_expenses ON monthly_expenses.month = all_months.month
      ORDER BY all_months.month ASC
      LIMIT 24
    `,
    parameters: ["startDate", "endDate"],
    maxRows: 24,
  },

  budget_status: {
    sql: `
      SELECT b.id AS budget_id, b.month, c.id AS category_id,
             c.name AS category_name, b.monthly_limit_paise,
             COALESCE(SUM(e.amount_paise), 0) AS spent_paise,
             b.monthly_limit_paise - COALESCE(SUM(e.amount_paise), 0)
               AS remaining_paise
      FROM budgets b
      INNER JOIN categories c ON c.id = b.category_id
      LEFT JOIN expenses e
        ON e.category_id = b.category_id
        AND substr(e.expense_date, 1, 7) = b.month
      WHERE b.month = ?
      GROUP BY b.id, b.month, c.id, c.name, b.monthly_limit_paise
      ORDER BY spent_paise DESC
      LIMIT 50
    `,
    parameters: ["month"],
    maxRows: 50,
  },
};

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function resolvePeriod(question: string, now = new Date()) {
  const today = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  ));

  const currentMonthStart = new Date(Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    1,
  ));

  const currentMonthEnd = addDays(
    new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1)),
    -1,
  );

  if (/\btoday\b/.test(question)) {
    return { startDate: isoDate(today), endDate: isoDate(today), period: "today" };
  }

  if (/\byesterday\b/.test(question)) {
    const yesterday = addDays(today, -1);
    return {
      startDate: isoDate(yesterday),
      endDate: isoDate(yesterday),
      period: "yesterday",
    };
  }

  if (/\blast\s+7\s+days?\b|\bpast\s+week\b/.test(question)) {
    return {
      startDate: isoDate(addDays(today, -6)),
      endDate: isoDate(today),
      period: "last_7_days",
    };
  }

  if (/\blast\s+30\s+days?\b/.test(question)) {
    return {
      startDate: isoDate(addDays(today, -29)),
      endDate: isoDate(today),
      period: "last_30_days",
    };
  }

  if (/\blast\s+month\b/.test(question)) {
    const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1));
    const end = addDays(currentMonthStart, -1);
    return {
      startDate: isoDate(start),
      endDate: isoDate(end),
      period: "last_month",
    };
  }

  if (/\bthis\s+year\b/.test(question)) {
    return {
      startDate: `${today.getUTCFullYear()}-01-01`,
      endDate: isoDate(today),
      period: "this_year",
    };
  }

  if (/\bthis\s+week\b/.test(question)) {
    const day = today.getUTCDay();
    const daysSinceMonday = (day + 6) % 7;
    const monday = addDays(today, -daysSinceMonday);

    return {
      startDate: isoDate(monday),
      endDate: isoDate(today),
      period: "this_week",
    };
  }

  const explicitMonth = question.match(/\b(20\d{2})-(0[1-9]|1[0-2])\b/);
  if (explicitMonth) {
    const start = new Date(Date.UTC(Number(explicitMonth[1]), Number(explicitMonth[2]) - 1, 1));
    const end = addDays(
      new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1)),
      -1,
    );
    return {
      startDate: isoDate(start),
      endDate: isoDate(end),
      period: explicitMonth[0],
    };
  }

  if (/\bthis\s+month\b/.test(question) || !question) {
    return {
      startDate: isoDate(currentMonthStart),
      endDate: isoDate(today),
      period: "this_month",
    };
  }

  return {
    startDate: isoDate(currentMonthStart),
    endDate: isoDate(today),
    period: "this_month",
  };
}

export function parseSqlLabQuestion(
  rawQuestion: string,
  now = new Date(),
): SqlLabIntent | null {
  const question = rawQuestion.trim().toLowerCase();
  if (!question || question.length > 500) return null;

  const period = resolvePeriod(question, now);
  const dateParameters = {
    startDate: period.startDate,
    endDate: period.endDate,
  };

  if (/\bbudget\b|\bspending\s+limit\b|\bbudget\s+utili[sz]ation\b/.test(question)) {
    return {
      queryId: "budget_status",
      parameters: { month: period.startDate.slice(0, 7) },
      period: period.period,
      explanation: "Compare each category's monthly budget with recorded spending.",
    };
  }

  if (/\btrend|\bmonthly\s+comparison\b/.test(question)) {
    return {
      queryId: "monthly_trends",
      parameters: dateParameters,
      period: period.period,
      explanation: "Compare income, expenses, and net balance month by month.",
    };
  }

  if (/\bcategory\b|\bcategories\b|\bwhere\s+(did|do)\s+i\s+spend\b|\btop\s+spending\b/.test(question)) {
    return {
      queryId: "category_breakdown",
      parameters: dateParameters,
      period: period.period,
      explanation: "Group expenses by category and rank them by total spending.",
    };
  }

  if (/\bincome\b|\bsalary\b/.test(question)) {
    return {
      queryId: "income_summary",
      parameters: dateParameters,
      period: period.period,
      explanation: "Summarize recorded income grouped by source.",
    };
  }

  if (/\bfinancial\s+overview\b|\bnet\s+balance\b|\boverall\s+summary\b/.test(question)) {
    return {
      queryId: "financial_overview",
      parameters: dateParameters,
      period: period.period,
      explanation: "Calculate total income, total expenses, and net balance.",
    };
  }

  if (/\bexpense\b|\bexpenses\b|\bspending\b|\btransactions\b/.test(question)) {
    const limitMatch = question.match(/\b(?:top|last|latest)\s+(\d{1,3})\b/);
    const limit = Math.min(Math.max(Number(limitMatch?.[1] ?? 50), 1), 100);

    return {
      queryId: "expense_list",
      parameters: { ...dateParameters, limit },
      period: period.period,
      explanation: "List recorded expense transactions for the selected period.",
    };
  }

  return null;
}

function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && isoDate(date) === value;
}

function isValidMonth(value: unknown): value is string {
  return typeof value === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export async function executeSqlLabQuery(
  db: D1Database,
  intent: SqlLabIntent,
): Promise<SqlLabResult> {
  const definition = queries[intent.queryId];
  if (!definition) throw new Error("Unsupported query.");

  const suppliedKeys = Object.keys(intent.parameters).sort();
  const expectedKeys = [...definition.parameters].sort();

  if (
    suppliedKeys.length !== expectedKeys.length ||
    suppliedKeys.some((key, index) => key !== expectedKeys[index])
  ) {
    throw new Error("Invalid query parameters.");
  }

  const values = definition.parameters.map((key) => intent.parameters[key]);

  if (intent.queryId === "budget_status") {
    if (!isValidMonth(intent.parameters.month)) throw new Error("Invalid month.");
  } else {
    const startDate = intent.parameters.startDate;
    const endDate = intent.parameters.endDate;

    if (!isValidDate(startDate) || !isValidDate(endDate) || startDate > endDate) {
      throw new Error("Invalid date range.");
    }

    const days = (
      Date.parse(`${endDate}T00:00:00Z`) -
      Date.parse(`${startDate}T00:00:00Z`)
    ) / 86_400_000;

    if (days > 730) throw new Error("Date range exceeds 731 days.");
  }

  if (
    intent.queryId === "expense_list" &&
    (typeof intent.parameters.limit !== "number" ||
      !Number.isInteger(intent.parameters.limit) ||
      intent.parameters.limit < 1 ||
      intent.parameters.limit > 100)
  ) {
    throw new Error("Invalid result limit.");
  }

  const result = await db
    .prepare(definition.sql)
    .bind(...values)
    .all<Record<string, unknown>>();

  const rows = (result.results ?? []).slice(0, definition.maxRows);

  return {
    queryId: intent.queryId,
    explanation: intent.explanation,
    period: intent.period,
    rowCount: rows.length,
    rows,
    currency: "INR",
    moneyUnit: "paise",
  };
}

const QUERY_EXPLANATIONS: Record<ApprovedQueryId, string> = {
  financial_overview:
    "Calculate total income, total expenses, and net balance.",
  expense_list:
    "List recorded expense transactions for the selected period.",
  category_breakdown:
    "Group expenses by category and rank them by total spending.",
  income_summary:
    "Summarize recorded income grouped by source.",
  monthly_trends:
    "Compare income, expenses, and net balance month by month.",
  budget_status:
    "Compare each category's monthly budget with recorded spending.",
};

export async function executeApprovedSqlQuery(
  db: D1Database,
  queryId: ApprovedQueryId,
  parameters: Record<string, unknown>,
  period = "custom",
): Promise<SqlLabResult> {
  const safeParameters: Record<string, string | number> = {};

  for (const [key, value] of Object.entries(parameters)) {
    if (
      typeof value !== "string" &&
      (typeof value !== "number" || !Number.isFinite(value))
    ) {
      throw new Error(`Invalid value for query parameter: ${key}.`);
    }

    safeParameters[key] = value;
  }

  return executeSqlLabQuery(db, {
    queryId,
    parameters: safeParameters,
    period,
    explanation: QUERY_EXPLANATIONS[queryId],
  });
}