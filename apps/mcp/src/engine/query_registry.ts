export const QUERY_IDS = [
  "financial_overview",
  "expense_list",
  "category_breakdown",
  "income_summary",
  "monthly_trends",
  "budget_status",
] as const;

export type QueryId = (typeof QUERY_IDS)[number];

export type QueryParameter = string | number;

export interface QueryDefinition {
  id: QueryId;
  description: string;
  parameters: readonly string[];
  maxRows: number;
}

export const QUERY_REGISTRY: Record<QueryId, QueryDefinition> = {
  financial_overview: {
    id: "financial_overview",
    description: "Summarize income, expenses, and net balance for a date range.",
    parameters: ["startDate", "endDate"],
    maxRows: 1,
  },

  expense_list: {
    id: "expense_list",
    description: "List expenses within a date range.",
    parameters: ["startDate", "endDate", "limit"],
    maxRows: 100,
  },

  category_breakdown: {
    id: "category_breakdown",
    description: "Aggregate expenses by category within a date range.",
    parameters: ["startDate", "endDate"],
    maxRows: 50,
  },

  income_summary: {
    id: "income_summary",
    description: "Summarize income by source within a date range.",
    parameters: ["startDate", "endDate"],
    maxRows: 50,
  },

  monthly_trends: {
    id: "monthly_trends",
    description: "Compare monthly income and expenses.",
    parameters: ["startDate", "endDate"],
    maxRows: 24,
  },

  budget_status: {
    id: "budget_status",
    description: "Compare category spending with the selected month's budgets.",
    parameters: ["month"],
    maxRows: 50,
  },
};

export function getQueryDefinition(
  queryId: string,
): QueryDefinition | undefined {
  if (!Object.hasOwn(QUERY_REGISTRY, queryId)) {
    return undefined;
  }

  return QUERY_REGISTRY[queryId as QueryId];
}

export function isQueryId(value: string): value is QueryId {
  return Object.hasOwn(QUERY_REGISTRY, value);
}