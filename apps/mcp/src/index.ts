import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";

function createServer() {
  const server = new McpServer({
    name: "expense-intelligence",
    version: "1.0.0",
  });

  server.registerTool(
    "check_server_status",
    {
      description: "Check whether the Expense Intelligence MCP server is running.",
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
          }),
        },
      ],
    }),
  );

  return server;
}


export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return Response.json({
        status: "healthy",
        service: "expense-intelligence-mcp",
        protocol: "MCP",
      });
    }

    return Response.json({
      name: "Expense Intelligence MCP Server",
      status: "initialized",
      message: "MCP transport will be configured in Stage 6.",
    });
  },
};
