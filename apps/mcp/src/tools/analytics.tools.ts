import type { McpServer } from "@modelcontextprotocol/server";
import {
  parseSqlLabQuestion,
  type ApprovedQueryId,
} from "@expense/shared";
import * as z from "zod/v4";
import { executeApprovedQuery } from "../sql/query_executor";

const dateRangeSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

async function runReport(
  db: D1Database,
  queryId: ApprovedQueryId,
  parameters: Record<string, unknown>,
) {
  const result = await executeApprovedQuery(
    db,
    queryId,
    parameters,
  );

  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify({
          ...result,
          currency: "INR",
          moneyUnit: "paise",
        }),
      },
    ],
  };
}

export function registerAnalyticsTools(
  server: McpServer,
  db: D1Database,
): void {
  server.registerTool(
    "get_financial_overview",
    {
      description:
        "Get total income, total expenses, and net balance for a date range.",
      inputSchema: dateRangeSchema,
    },
    async ({ startDate, endDate }) => {
      try {
        return await runReport(
          db,
          "financial_overview",
          { startDate, endDate },
        );
      } catch {
        return {
          isError: true,
          content: [
            { type: "text", text: "Could not generate overview." },
          ],
        };
      }
    },
  );

  server.registerTool(
    "get_monthly_trends",
    {
      description:
        "Compare monthly income, expenses, and net balance for a date range.",
      inputSchema: dateRangeSchema,
    },
    async ({ startDate, endDate }) => {
      try {
        return await runReport(
          db,
          "monthly_trends",
          { startDate, endDate },
        );
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "Could not generate monthly trends.",
            },
          ],
        };
      }
    },
  );

  server.registerTool(
    "get_budget_status",
    {
      description:
        "Compare spending against category budgets for a given month.",
      inputSchema: z.object({
        month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
      }),
    },
    async ({ month }) => {
      try {
        return await runReport(
          db,
          "budget_status",
          { month },
        );
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "Could not retrieve budget status.",
            },
          ],
        };
      }
    },
  );

  server.registerTool(
    "ask_financial_question",
    {
      description:
        "Ask a question about personal income, expenses, categories, monthly trends, or budgets. Uses approved deterministic reporting queries.",
      inputSchema: z.object({
        question: z.string().trim().min(1, "Question cannot be empty.").max(500, "Question cannot exceed 500 characters."),
      }),
    },
    async ({ question }) => {
      const intent = parseSqlLabQuestion(question);

      if (!intent) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: JSON.stringify({
                error: "unsupported_question",
                message:
                  "I could not map that question to a supported financial report.",
                supportedTopics: [
                  "expenses",
                  "income",
                  "category breakdown",
                  "financial overview",
                  "monthly trends",
                  "budget status",
                ],
              }),
            },
          ],
        };
      }

      try {
        const result = await executeApprovedQuery(
          db,
          intent.queryId,
          intent.parameters,
        );

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                question,
                queryId: result.queryId,
                period: intent.period,
                explanation: intent.explanation,
                rowCount: result.rowCount,
                rows: result.rows,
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
            {
              type: "text",
              text: "The financial report could not be generated.",
            },
          ],
        };
      }
    },
  );
}