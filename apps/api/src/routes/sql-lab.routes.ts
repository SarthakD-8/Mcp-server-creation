import { Hono } from "hono";
import { z } from "zod";
import { askSqlLab } from "../services/sql-lab.service";

interface Env {
  DB: D1Database;
}

const sqlLab = new Hono<{ Bindings: Env }>();

const requestSchema = z.object({
  question: z.string().trim().min(1).max(500),
});

sqlLab.post("/ask", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Enter a question between 1 and 500 characters.",
        },
      },
      400,
    );
  }

  try {
    const data = await askSqlLab(c.env.DB, parsed.data.question);

    if (!data.supported) {
      return c.json({
        success: true,
        data,
      });
    }

    return c.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("SQL Lab request failed:", error);

    return c.json(
      {
        success: false,
        error: {
          code: "SQL_LAB_ERROR",
          message: "Unable to generate this financial report.",
        },
      },
      500,
    );
  }
});

export default sqlLab;