import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { executeApprovedQuery } from "../sql/query_executor";

const dateRangeSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export function registerExpenseTools(
  server: McpServer,
  db: D1Database,
): void {
  server.registerTool(
    "get_expenses",
    {
      description:
        "List expense transactions between two dates. Returns at most 100 rows.",
      inputSchema: dateRangeSchema.extend({
        limit: z.number().int().min(1).max(100).default(50),
      }),
    },
    async ({ startDate, endDate, limit }) => {
      try {
        const result = await executeApprovedQuery(db, "expense_list", {
          startDate,
          endDate,
          limit,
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
          content: [{ type: "text", text: "Could not retrieve expenses." }],
        };
      }
    },
  );

  server.registerTool(
    "get_category_breakdown",
    {
      description:
        "Summarize expense totals and transaction counts grouped by category for a date range.",
      inputSchema: dateRangeSchema,
    },
    async ({ startDate, endDate }) => {
      try {
        const result = await executeApprovedQuery(
          db,
          "category_breakdown",
          { startDate, endDate },
        );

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
          content: [
            { type: "text", text: "Could not generate category breakdown." },
          ],
        };
      }
    },
  );
}