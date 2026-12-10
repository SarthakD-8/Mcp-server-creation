import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { executeApprovedQuery } from "../sql/query_executor";

export function registerIncomeTools(
  server: McpServer,
  db: D1Database,
): void {
  server.registerTool(
    "get_income",
    {
      description:
        "Summarize income grouped by source between two dates.",
      inputSchema: z.object({
        startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      }),
    },
    async ({ startDate, endDate }) => {
      try {
        const result = await executeApprovedQuery(db, "income_summary", {
          startDate,
          endDate,
        });

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                ...result,
                currency: "INR",
                moneyUnit: "paise",
              }),
            },
          ],
        };
      } catch {
        return {
          isError: true,
          content: [{ type: "text", text: "Could not retrieve income." }],
        };
      }
    },
  );
}