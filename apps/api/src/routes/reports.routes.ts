import { Hono } from "hono";
import {
  getBudgetUtilization,
  getCategoryExpenses,
  getMonthlyExpenditure,
  getMonthlySummary,
} from "../services/analytics.service";

type Bindings = {
  DB: D1Database;
};

const reports = new Hono<{ Bindings: Bindings }>();

function getMonth(c: {
  req: {
    query: (key: string) => string | undefined;
  };
}): string {
  return (
    c.req.query("month") ??
    new Date().toISOString().slice(0, 7)
  );
}

function validMonth(month: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
}

reports.get("/summary", async (c) => {
  const month = getMonth(c);

  if (!validMonth(month)) {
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

  const summary = await getMonthlySummary(
    c.env.DB,
    month,
  );

  return c.json({
    success: true,
    data: summary,
  });
});

reports.get("/categories", async (c) => {
  const month = getMonth(c);

  if (!validMonth(month)) {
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

  const result = await getCategoryExpenses(
    c.env.DB,
    month,
  );

  return c.json({
    success: true,
    data: result,
  });
});

reports.get("/monthly", async (c) => {
  const year = Number(
    c.req.query("year") ??
      new Date().getUTCFullYear(),
  );

  if (
    !Number.isInteger(year) ||
    year < 2000 ||
    year > 9999
  ) {
    return c.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "year must be a valid four-digit year.",
        },
      },
      400,
    );
  }

  const result = await getMonthlyExpenditure(
    c.env.DB,
    year,
  );

  return c.json({
    success: true,
    data: result,
  });
});

reports.get("/budget-utilization", async (c) => {
  const month = getMonth(c);

  if (!validMonth(month)) {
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

  const result = await getBudgetUtilization(
    c.env.DB,
    month,
  );

  return c.json({
    success: true,
    data: result,
  });
});

export default reports;