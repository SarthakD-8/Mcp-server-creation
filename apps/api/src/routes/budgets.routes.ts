import { Hono } from "hono";
import { z } from "zod";

type Bindings = {
  DB: D1Database;
};

const budgets = new Hono<{ Bindings: Bindings }>();

const budgetSchema = z.object({
  category_id: z.string().trim().min(1),
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  monthly_limit_paise: z.number().int().positive().safe(),
});

interface BudgetRecord {
  id: string;
  category_id: string;
  category_name: string;
  month: string;
  monthly_limit_paise: number;
  created_at: string;
  updated_at: string;
}

budgets.get("/", async (c) => {
  const month =
    c.req.query("month") ??
    new Date().toISOString().slice(0, 7);

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return c.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "month must use YYYY-MM format.",
        },
      },
      400,
    );
  }

  const result = await c.env.DB
    .prepare(
      `SELECT
        b.id,
        b.category_id,
        c.name AS category_name,
        b.month,
        b.monthly_limit_paise,
        b.created_at,
        b.updated_at
      FROM budgets b
      JOIN categories c ON c.id = b.category_id
      WHERE b.month = ?
      ORDER BY c.name`,
    )
    .bind(month)
    .all<BudgetRecord>();

  return c.json({
    success: true,
    data: result.results ?? [],
  });
});

budgets.put("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = budgetSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid budget data.",
          details: parsed.error.issues,
        },
      },
      400,
    );
  }

  const { category_id, month, monthly_limit_paise } =
    parsed.data;

  const existing = await c.env.DB
    .prepare(
      `SELECT id FROM budgets
      WHERE category_id = ? AND month = ?`,
    )
    .bind(category_id, month)
    .first<{ id: string }>();

  const id = existing?.id ?? crypto.randomUUID();

  try {
    await c.env.DB
      .prepare(
        `INSERT INTO budgets (
          id,
          category_id,
          month,
          monthly_limit_paise
        )
        VALUES (?, ?, ?, ?)
        ON CONFLICT(category_id, month)
        DO UPDATE SET
          monthly_limit_paise = excluded.monthly_limit_paise,
          updated_at = CURRENT_TIMESTAMP`,
      )
      .bind(
        id,
        category_id,
        month,
        monthly_limit_paise,
      )
      .run();

    const budget = await c.env.DB
      .prepare(
        `SELECT
          b.*,
          c.name AS category_name
        FROM budgets b
        JOIN categories c ON c.id = b.category_id
        WHERE b.id = ?`,
      )
      .bind(id)
      .first<BudgetRecord>();

    return c.json(
      {
        success: true,
        data: budget,
      },
      existing ? 200 : 201,
    );
  } catch (error) {
    console.error("Save budget failed:", error);

    return c.json(
      {
        success: false,
        error: {
          code: "INVALID_CATEGORY",
          message:
            "Unable to save budget. Check that the category exists.",
        },
      },
      400,
    );
  }
});

budgets.delete("/:id", async (c) => {
  const id = c.req.param("id");

  const result = await c.env.DB
    .prepare("DELETE FROM budgets WHERE id = ?")
    .bind(id)
    .run();

  if (result.meta.changes === 0) {
    return c.json(
      {
        success: false,
        error: {
          code: "BUDGET_NOT_FOUND",
          message: "Budget not found.",
        },
      },
      404,
    );
  }

  return c.json({
    success: true,
    data: {
      id,
      deleted: true,
    },
  });
});

export default budgets;