
import { Hono } from "hono";
import { cors } from "hono/cors";

export interface Env {
  DB: D1Database;
}

const app = new Hono<{ Bindings: Env }>();

app.use(
  "/api/*",
  cors({
    origin: ["http://localhost:5173"],
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowHeaders: ["Content-Type", "Authorization"],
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
    status: "healthy",
    service: "api",
    timestamp: new Date().toISOString(),
  });
});

// Verify actual D1 connectivity
app.get("/api/health/db", async (c) => {
  try {
    const result = await c.env.DB
      .prepare("SELECT 1 AS ok")
      .first<{ ok: number }>();

    if (result?.ok !== 1) {
      throw new Error("Database connectivity check failed");
    }

    return c.json({
      status: "healthy",
      database: "connected",
      provider: "Cloudflare D1",
    });
  } catch {
    return c.json(
      {
        status: "unhealthy",
        database: "unavailable",
      },
      503,
    );
  }
});

export default app;
