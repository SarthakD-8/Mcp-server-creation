import {
  createMcpHandler,
  McpServer,
} from "@modelcontextprotocol/server";
import { Hono } from "hono";
import * as z from "zod/v4";
import { registerAnalyticsTools } from "./tools/analytics.tools";
import { registerExpenseTools } from "./tools/expense.tools";
import { registerIncomeTools } from "./tools/income.tools";

export interface Env {
  DB: D1Database;
  MCP_ALLOWED_HOSTS?: string;
  MCP_ALLOWED_ORIGINS?: string;
}

const app = new Hono<{ Bindings: Env }>();

const LOCAL_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
]);

const LOCAL_ORIGIN_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
]);

function parseCsv(value?: string): string[] {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function isAllowedHost(request: Request, env: Env): boolean {
  const url = new URL(request.url);
  const requestHost = request.headers.get("host");

  if (
    requestHost &&
    requestHost.toLowerCase() !== url.host.toLowerCase()
  ) {
    return false;
  }

  const hostname = url.hostname.toLowerCase();
  const configuredHosts = parseCsv(env.MCP_ALLOWED_HOSTS);

  return (
    LOCAL_HOSTS.has(hostname) ||
    hostname.endsWith(".workers.dev") ||
    configuredHosts.includes(hostname)
  );
}

function isAllowedOrigin(request: Request, env: Env): boolean {
  const origin = request.headers.get("origin");

  // Non-browser MCP clients commonly omit Origin.
  if (!origin) {
    return true;
  }

  try {
    const originUrl = new URL(origin);

    if (
      originUrl.protocol !== "http:" &&
      originUrl.protocol !== "https:"
    ) {
      return false;
    }

    const hostname = originUrl.hostname.toLowerCase();

    if (LOCAL_ORIGIN_HOSTS.has(hostname)) {
      return true;
    }

    const configuredOrigins = parseCsv(env.MCP_ALLOWED_ORIGINS);
    const normalizedOrigin = originUrl.origin.toLowerCase();

    return configuredOrigins.some((allowedOrigin) => {
      try {
        return new URL(allowedOrigin).origin.toLowerCase() === normalizedOrigin;
      } catch {
        return false;
      }
    });
  } catch {
    return false;
  }
}

function createServer(db: D1Database): McpServer {
  const server = new McpServer({
    name: "expense-intelligence",
    version: "1.0.0",
  });

  server.registerTool(
    "check_server_status",
    {
      description:
        "Check whether the Moneta Financial Intelligence MCP server is running.",
      inputSchema: z.object({}),
    },
    async () => ({
      content: [
        {
          type: "text",
          text: JSON.stringify({
            status: "healthy",
            service: "expense-intelligence-mcp",
            version: "1.0.0",
            transport: "streamable-http",
          }),
        },
      ],
    }),
  );

  server.registerTool(
    "check_database_connection",
    {
      description:
        "Check whether the MCP server can connect to its Cloudflare D1 database.",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        const result = await db
          .prepare("SELECT 1 AS ok")
          .first<{ ok: number }>();

        if (result?.ok !== 1) {
          throw new Error("Database health check returned an unexpected result.");
        }

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                status: "healthy",
                database: "connected",
                provider: "Cloudflare D1",
              }),
            },
          ],
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "The MCP server could not connect to its D1 database.",
            },
          ],
        };
      }
    },
  );
  registerAnalyticsTools(server, db);
  registerExpenseTools(server, db);
  registerIncomeTools(server, db);
  return server;
}

app.get("/", (c) => {
  return c.json({
    name: "Moneta Financial Intelligence MCP Server",
    status: "running",
    endpoint: "/mcp",
    health: "/health",
  });
});

app.get("/health", (c) => {
  return c.json({
    status: "healthy",
    service: "expense-intelligence-mcp",
    protocol: "MCP",
    transport: "Streamable HTTP",
  });
});

app.get("/health/db", async (c) => {
  try {
    const result = await c.env.DB
      .prepare("SELECT 1 AS ok")
      .first<{ ok: number }>();

    if (result?.ok !== 1) {
      throw new Error("D1 health check failed.");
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

app.all("/mcp", async (c) => {
  if (!isAllowedHost(c.req.raw, c.env)) {
    return c.json(
      { error: "Host is not allowed." },
      403,
    );
  }

  if (!isAllowedOrigin(c.req.raw, c.env)) {
    return c.json(
      { error: "Origin is not allowed." },
      403,
    );
  }

  // Create a request-scoped handler so the server factory
  // receives the D1 binding without sharing mutable state.
  const handler = createMcpHandler(
    () => createServer(c.env.DB),
  );

  return handler.fetch(c.req.raw);
});

app.notFound((c) => {
  return c.json(
    {
      error: "Route not found.",
      availableEndpoints: [
        "/",
        "/health",
        "/health/db",
        "/mcp",
      ],
    },
    404,
  );
});

app.onError((error, c) => {
  console.error("MCP Worker error:", error);

  return c.json(
    {
      error: "An unexpected MCP server error occurred.",
    },
    500,
  );
});

export default app;
