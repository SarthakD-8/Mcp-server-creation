export interface IncomeInput {
  source: string;
  amount_paise: number;
  received_date: string;
  description?: string | null;
}

export interface IncomeRecord extends IncomeInput {
  id: string;
  description: string | null;
  created_at: string;
}

export async function createIncome(
  db: D1Database,
  input: IncomeInput,
): Promise<IncomeRecord> {
  const id = crypto.randomUUID();

  await db
    .prepare(
      `INSERT INTO income (
        id,
        source,
        amount_paise,
        received_date,
        description
      ) VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      input.source.trim(),
      input.amount_paise,
      input.received_date,
      input.description?.trim() || null,
    )
    .run();

  const record = await getIncomeById(db, id);

  if (!record) {
    throw new Error("Income was created but could not be retrieved.");
  }

  return record;
}

export async function getIncomeById(
  db: D1Database,
  id: string,
): Promise<IncomeRecord | null> {
  return db
    .prepare("SELECT * FROM income WHERE id = ?")
    .bind(id)
    .first<IncomeRecord>();
}

export async function getIncome(
  db: D1Database,
  startDate?: string,
  endDate?: string,
): Promise<IncomeRecord[]> {
  const conditions: string[] = [];
  const values: string[] = [];

  if (startDate) {
    conditions.push("received_date >= ?");
    values.push(startDate);
  }

  if (endDate) {
    conditions.push("received_date <= ?");
    values.push(endDate);
  }

  const where =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const result = await db
    .prepare(
      `SELECT *
      FROM income
      ${where}
      ORDER BY received_date DESC, created_at DESC`,
    )
    .bind(...values)
    .all<IncomeRecord>();

  return result.results ?? [];
}

export async function updateIncome(
  db: D1Database,
  id: string,
  input: IncomeInput,
): Promise<IncomeRecord | null> {
  const result = await db
    .prepare(
      `UPDATE income
      SET
        source = ?,
        amount_paise = ?,
        received_date = ?,
        description = ?
      WHERE id = ?`,
    )
    .bind(
      input.source.trim(),
      input.amount_paise,
      input.received_date,
      input.description?.trim() || null,
      id,
    )
    .run();

  if (result.meta.changes === 0) {
    return null;
  }

  return getIncomeById(db, id);
}

export async function deleteIncome(
  db: D1Database,
  id: string,
): Promise<boolean> {
  const result = await db
    .prepare("DELETE FROM income WHERE id = ?")
    .bind(id)
    .run();

  return result.meta.changes > 0;
}