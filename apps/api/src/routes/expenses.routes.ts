import { Hono, type Context } from "hono";
import { z } from "zod";
import {
  createExpense,
  deleteExpense,
  getExpenseById,
  getExpenses,
  updateExpense,
} from "../services/expense.service";

type Bindings = {
  DB: D1Database;
};

const expenses = new Hono<{ Bindings: Bindings }>();

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value;
  }, "Invalid calendar date");

const expenseSchema = z.object({
  category_id: z.string().trim().min(1),
  product_name: z.string().trim().min(1).max(150),
  amount_paise: z.number().int().positive().safe(),
  quantity: z.number().int().positive().safe().default(1),
  merchant: z.string().trim().max(150).nullable().optional(),
  payment_method: z.enum([
    "cash",
    "upi",
    "debit_card",
    "credit_card",
    "net_banking",
    "other",
  ]),
  expense_date: dateSchema,
  notes: z.string().trim().max(1000).nullable().optional(),
});

function errorResponse(
  c: Context<{ Bindings: Bindings }>,
  message: string,
  status: 400 | 404 | 409 | 500,
  code: string,
) {
  return c.json(
    {
      success: false,
      error: {
        code,
        message,
      },
    },
    status,
  );
}

expenses.get("/", async (c) => {
  const limit = Math.min(
    Math.max(Number(c.req.query("limit") ?? 20), 1),
    100,
  );

  const offset = Math.max(
    Number(c.req.query("offset") ?? 0),
    0,
  );

  const category_id = c.req.query("category_id");
  const start_date = c.req.query("start_date");
  const end_date = c.req.query("end_date");

  if (
    (start_date && !dateSchema.safeParse(start_date).success) ||
    (end_date && !dateSchema.safeParse(end_date).success)
  ) {
    return errorResponse(
      c,
      "Invalid date filter.",
      400,
      "VALIDATION_ERROR",
    );
  }

  if (start_date && end_date && start_date > end_date) {
    return errorResponse(
      c,
      "start_date cannot be after end_date.",
      400,
      "INVALID_DATE_RANGE",
    );
  }

  const result = await getExpenses(c.env.DB, {
    category_id,
    start_date,
    end_date,
    limit,
    offset,
  });

  return c.json({
    success: true,
    data: result,
  });
});

expenses.get("/:id", async (c) => {
  const expense = await getExpenseById(
    c.env.DB,
    c.req.param("id"),
  );

  if (!expense) {
    return errorResponse(
      c,
      "Expense not found.",
      404,
      "EXPENSE_NOT_FOUND",
    );
  }

  return c.json({
    success: true,
    data: expense,
  });
});

expenses.post("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = expenseSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid expense data.",
          details: parsed.error.issues,
        },
      },
      400,
    );
  }

  try {
    const expense = await createExpense(
      c.env.DB,
      parsed.data,
    );

    return c.json(
      {
        success: true,
        data: expense,
      },
      201,
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (message.includes("FOREIGN KEY")) {
      return errorResponse(
        c,
        "The selected category does not exist.",
        400,
        "INVALID_CATEGORY",
      );
    }

    console.error("Create expense failed:", error);

    return errorResponse(
      c,
      "Unable to create expense.",
      500,
      "INTERNAL_ERROR",
    );
  }
});

expenses.put("/:id", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = expenseSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid expense data.",
          details: parsed.error.issues,
        },
      },
      400,
    );
  }

  try {
    const expense = await updateExpense(
      c.env.DB,
      c.req.param("id"),
      parsed.data,
    );

    if (!expense) {
      return errorResponse(
        c,
        "Expense not found.",
        404,
        "EXPENSE_NOT_FOUND",
      );
    }

    return c.json({
      success: true,
      data: expense,
    });
  } catch (error) {
    console.error("Update expense failed:", error);

    return errorResponse(
      c,
      "Unable to update expense.",
      500,
      "INTERNAL_ERROR",
    );
  }
});

expenses.delete("/:id", async (c) => {
  const deleted = await deleteExpense(
    c.env.DB,
    c.req.param("id"),
  );

  if (!deleted) {
    return errorResponse(
      c,
      "Expense not found.",
      404,
      "EXPENSE_NOT_FOUND",
    );
  }

  return c.json({
    success: true,
    data: {
      id: c.req.param("id"),
      deleted: true,
    },
  });
});

export default expenses;