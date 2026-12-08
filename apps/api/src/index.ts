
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

export default app;
