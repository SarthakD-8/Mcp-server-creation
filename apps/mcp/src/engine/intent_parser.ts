import { parseDateRange } from "./date_parser";
import type { QueryId, QueryParameter } from "./query_registry";

export interface ParsedIntent {
  queryId: QueryId;
  parameters: Record<string, QueryParameter>;
  period: string;
  confidence: number;
}

export interface IntentParserOptions {
  now?: Date;
  defaultLimit?: number;
}

export function parseFinancialIntent(
  input: string,
  options: IntentParserOptions = {},
): ParsedIntent | null {
  const query = input.trim().toLowerCase();

  if (!query) {
    return null;
  }

  const parsedDates = parseDateRange(query, options.now);
  const { startDate, endDate } = parsedDates.range;

  const dateParameters = {
    startDate,
    endDate,
  };

  if (
    /\bbudget\b/.test(query) ||
    /\bspending\s+limit\b/.test(query) ||
    /\bbudget\s+utili[sz]ation\b/.test(query)
  ) {
    return {
      queryId: "budget_status",
      parameters: {
        month: startDate.slice(0, 7),
      },
      period: parsedDates.period,
      confidence: 0.95,
    };
  }

  if (
    /\bmonthly\s+trend/.test(query) ||
    /\bmonth(?:ly)?\s+(?:income|expense)\s+trend/.test(query) ||
    /\btrend(?:s)?\b/.test(query)
  ) {
    return {
      queryId: "monthly_trends",
      parameters: dateParameters,
      period: parsedDates.period,
      confidence: 0.9,
    };
  }

  if (
    /\bcategory\b/.test(query) ||
    /\bcategories\b/.test(query) ||
    /\bwhere\s+(?:did|do)\s+i\s+spend\b/.test(query) ||
    /\btop\s+(?:spending\s+)?categories\b/.test(query)
  ) {
    return {
      queryId: "category_breakdown",
      parameters: dateParameters,
      period: parsedDates.period,
      confidence: 0.95,
    };
  }

  if (/\bincome\b/.test(query) || /\bsalary\b/.test(query)) {
    return {
      queryId: "income_summary",
      parameters: dateParameters,
      period: parsedDates.period,
      confidence: 0.9,
    };
  }

  if (
    /\bfinancial\s+overview\b/.test(query) ||
    /\boverall\s+(?:financial|money)\s+summary\b/.test(query) ||
    /\bnet\s+balance\b/.test(query) ||
    /\bhow\s+am\s+i\s+doing\s+financially\b/.test(query)
  ) {
    return {
      queryId: "financial_overview",
      parameters: dateParameters,
      period: parsedDates.period,
      confidence: 0.9,
    };
  }

  if (
    /\bexpense\b/.test(query) ||
    /\bexpenses\b/.test(query) ||
    /\bspending\b/.test(query) ||
    /\btransactions\b/.test(query)
  ) {
    const requestedLimit = query.match(/\b(?:top|last|latest)\s+(\d{1,3})\b/);
    const parsedLimit = requestedLimit ? Number(requestedLimit[1]) : undefined;
    const defaultLimit = options.defaultLimit ?? 50;
    const limit = Math.min(
      Math.max(parsedLimit ?? defaultLimit, 1),
      100,
    );

    return {
      queryId: "expense_list",
      parameters: {
        ...dateParameters,
        limit,
      },
      period: parsedDates.period,
      confidence: 0.85,
    };
  }

  return null;
}