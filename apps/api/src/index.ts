import { Hono } from "hono";
import { cors } from "hono/cors";
import sqlLab from "./routes/sql-lab.routes";
import expenses from "./routes/expenses.routes";
import income from "./routes/income.routes";
import categories from "./routes/categories.routes";
import budgets from "./routes/budgets.routes";
import reports from "./routes/reports.routes";

export interface Env {
  DB: D1Database;
}

const app = new Hono<{ Bindings: Env }>();

app.use(
  "/api/*",
  cors({
    origin: ["http://localhost:5173"],
    allowMethods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],
    allowHeaders: [
      "Content-Type",
      "Authorization",
    ],
  }),
);

app.get("/", (c) => {
  return c.json({
    name: "Expense Intelligence API",
    version: "1.0.0",
    status: "running",
  });
});

app.get("/api/health", (c) => {
  return c.json({
    success: true,
    data: {
      status: "healthy",
      service: "api",
      timestamp: new Date().toISOString(),
    },
  });
});

app.get("/api/health/db", async (c) => {
  try {
    const result = await c.env.DB
      .prepare("SELECT 1 AS ok")
      .first<{ ok: number }>();

    if (result?.ok !== 1) {
      throw new Error("Database connectivity check failed");
    }

    return c.json({
      success: true,
      data: {
        status: "healthy",
        database: "connected",
        provider: "Cloudflare D1",
      },
    });
  } catch (error) {
    console.error("Database health check failed:", error);

    return c.json(
      {
        success: false,
        error: {
          code: "DATABASE_UNAVAILABLE",
          message: "Unable to connect to the database.",
        },
      },
      503,
    );
  }
});

// Financial CRUD routes
app.route("/api/expenses", expenses);
app.route("/api/income", income);
app.route("/api/categories", categories);
app.route("/api/budgets", budgets);
app.route("/api/reports", reports);
app.route("/api/sql-lab", sqlLab);

app.notFound((c) => {
  return c.json(
    {
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "API endpoint not found.",
      },
    },
    404,
  );
});

app.onError((error, c) => {
  console.error("Unhandled API error:", error);

  return c.json(
    {
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred.",
      },
    },
    500,
  );
});

export default app;