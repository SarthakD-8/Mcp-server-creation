export interface ExpenseInput {
  category_id: string;
  product_name: string;
  amount_paise: number;
  quantity: number;
  merchant?: string | null;
  payment_method:
    | "cash"
    | "upi"
    | "debit_card"
    | "credit_card"
    | "net_banking"
    | "other";
  expense_date: string;
  notes?: string | null;
}

export interface ExpenseFilters {
  category_id?: string;
  start_date?: string;
  end_date?: string;
  limit: number;
  offset: number;
}

export interface ExpenseRecord extends ExpenseInput {
  id: string;
  merchant: string | null;
  notes: string | null;
  created_at: string;
  category_name?: string;
  category_icon?: string;
}

export async function createExpense(
  db: D1Database,
  input: ExpenseInput,
): Promise<ExpenseRecord> {
  const id = crypto.randomUUID();

  await db
    .prepare(
      `INSERT INTO expenses (
        id,
        category_id,
        product_name,
        amount_paise,
        quantity,
        merchant,
        payment_method,
        expense_date,
        notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      input.category_id,
      input.product_name.trim(),
      input.amount_paise,
      input.quantity,
      input.merchant?.trim() || null,
      input.payment_method,
      input.expense_date,
      input.notes?.trim() || null,
    )
    .run();

  const expense = await getExpenseById(db, id);

  if (!expense) {
    throw new Error("Expense was created but could not be retrieved.");
  }

  return expense;
}

export async function getExpenseById(
  db: D1Database,
  id: string,
): Promise<ExpenseRecord | null> {
  return db
    .prepare(
      `SELECT
        e.*,
        c.name AS category_name,
        c.icon AS category_icon
      FROM expenses e
      JOIN categories c ON c.id = e.category_id
      WHERE e.id = ?`,
    )
    .bind(id)
    .first<ExpenseRecord>();
}

export async function getExpenses(
  db: D1Database,
  filters: ExpenseFilters,
): Promise<{
  items: ExpenseRecord[];
  total: number;
  limit: number;
  offset: number;
}> {
  const conditions: string[] = [];
  const values: (string | number)[] = [];

  if (filters.category_id) {
    conditions.push("e.category_id = ?");
    values.push(filters.category_id);
  }

  if (filters.start_date) {
    conditions.push("e.expense_date >= ?");
    values.push(filters.start_date);
  }

  if (filters.end_date) {
    conditions.push("e.expense_date <= ?");
    values.push(filters.end_date);
  }

  const where =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const countResult = await db
    .prepare(`SELECT COUNT(*) AS total FROM expenses e ${where}`)
    .bind(...values)
    .first<{ total: number }>();

  const items = await db
    .prepare(
      `SELECT
        e.*,
        c.name AS category_name,
        c.icon AS category_icon
      FROM expenses e
      JOIN categories c ON c.id = e.category_id
      ${where}
      ORDER BY e.expense_date DESC, e.created_at DESC
      LIMIT ? OFFSET ?`,
    )
    .bind(...values, filters.limit, filters.offset)
    .all<ExpenseRecord>();

  return {
    items: items.results ?? [],
    total: countResult?.total ?? 0,
    limit: filters.limit,
    offset: filters.offset,
  };
}

export async function updateExpense(
  db: D1Database,
  id: string,
  input: ExpenseInput,
): Promise<ExpenseRecord | null> {
  const result = await db
    .prepare(
      `UPDATE expenses
      SET
        category_id = ?,
        product_name = ?,
        amount_paise = ?,
        quantity = ?,
        merchant = ?,
        payment_method = ?,
        expense_date = ?,
        notes = ?
      WHERE id = ?`,
    )
    .bind(
      input.category_id,
      input.product_name.trim(),
      input.amount_paise,
      input.quantity,
      input.merchant?.trim() || null,
      input.payment_method,
      input.expense_date,
      input.notes?.trim() || null,
      id,
    )
    .run();

  if (result.meta.changes === 0) {
    return null;
  }

  return getExpenseById(db, id);
}

export async function deleteExpense(
  db: D1Database,
  id: string,
): Promise<boolean> {
  const result = await db
    .prepare("DELETE FROM expenses WHERE id = ?")
    .bind(id)
    .run();

  return result.meta.changes > 0;
}