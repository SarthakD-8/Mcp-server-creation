import { Hono } from "hono";
import { z } from "zod";
import {
  createIncome,
  deleteIncome,
  getIncome,
  getIncomeById,
  updateIncome,
} from "../services/income.service";

type Bindings = {
  DB: D1Database;
};

const income = new Hono<{ Bindings: Bindings }>();

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value;
  }, "Invalid calendar date");

const incomeSchema = z.object({
  source: z.string().trim().min(1).max(150),
  amount_paise: z.number().int().positive().safe(),
  received_date: dateSchema,
  description: z.string().trim().max(1000).nullable().optional(),
});

income.get("/", async (c) => {
  const startDate = c.req.query("start_date");
  const endDate = c.req.query("end_date");

  if (
    (startDate && !dateSchema.safeParse(startDate).success) ||
    (endDate && !dateSchema.safeParse(endDate).success)
  ) {
    return c.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid date filter.",
        },
      },
      400,
    );
  }

  if (startDate && endDate && startDate > endDate) {
    return c.json(
      {
        success: false,
        error: {
          code: "INVALID_DATE_RANGE",
          message: "start_date cannot be after end_date.",
        },
      },
      400,
    );
  }

  const records = await getIncome(
    c.env.DB,
    startDate,
    endDate,
  );

  return c.json({
    success: true,
    data: records,
  });
});

income.get("/:id", async (c) => {
  const record = await getIncomeById(
    c.env.DB,
    c.req.param("id"),
  );

  if (!record) {
    return c.json(
      {
        success: false,
        error: {
          code: "INCOME_NOT_FOUND",
          message: "Income record not found.",
        },
      },
      404,
    );
  }

  return c.json({
    success: true,
    data: record,
  });
});

income.post("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = incomeSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid income data.",
          details: parsed.error.issues,
        },
      },
      400,
    );
  }

  const record = await createIncome(
    c.env.DB,
    parsed.data,
  );

  return c.json(
    {
      success: true,
      data: record,
    },
    201,
  );
});

income.put("/:id", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = incomeSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid income data.",
          details: parsed.error.issues,
        },
      },
      400,
    );
  }

  const record = await updateIncome(
    c.env.DB,
    c.req.param("id"),
    parsed.data,
  );

  if (!record) {
    return c.json(
      {
        success: false,
        error: {
          code: "INCOME_NOT_FOUND",
          message: "Income record not found.",
        },
      },
      404,
    );
  }

  return c.json({
    success: true,
    data: record,
  });
});

income.delete("/:id", async (c) => {
  const deleted = await deleteIncome(
    c.env.DB,
    c.req.param("id"),
  );

  if (!deleted) {
    return c.json(
      {
        success: false,
        error: {
          code: "INCOME_NOT_FOUND",
          message: "Income record not found.",
        },
      },
      404,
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

export default income;