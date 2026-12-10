
import {
  getQueryDefinition,
  type QueryId,
  type QueryParameter,
} from "../engine/query_registry";

export interface ValidatedQuery {
  queryId: QueryId;
  sqlParameters: QueryParameter[];
  maxRows: number;
}

export interface QueryValidationResult {
  valid: boolean;
  result?: ValidatedQuery;
  error?: string;
}

function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== "string") {
    return false;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function isValidMonth(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}-01T00:00:00.000Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 7) === value
  );
}

export function validateQuery(
  queryId: string,
  parameters: Record<string, unknown>,
): QueryValidationResult {
  const definition = getQueryDefinition(queryId);

  if (!definition) {
    return {
      valid: false,
      error: "This query is not in the approved query registry.",
    };
  }

  const suppliedKeys = Object.keys(parameters).sort();
  const expectedKeys = [...definition.parameters].sort();

  if (
    suppliedKeys.length !== expectedKeys.length ||
    suppliedKeys.some((key, index) => key !== expectedKeys[index])
  ) {
    return {
      valid: false,
      error: "The query parameters do not match the approved definition.",
    };
  }

  if (definition.id === "budget_status") {
    if (!isValidMonth(parameters.month)) {
      return {
        valid: false,
        error: "The month parameter must use YYYY-MM format.",
      };
    }
  } else {
    if (
      !isValidIsoDate(parameters.startDate) ||
      !isValidIsoDate(parameters.endDate)
    ) {
      return {
        valid: false,
        error: "Date parameters must use valid YYYY-MM-DD dates.",
      };
    }

    if (parameters.startDate > parameters.endDate) {
      return {
        valid: false,
        error: "The start date cannot be after the end date.",
      };
    }

    // Maximum date-span validation (730 days)
    const start = new Date(`${parameters.startDate}T00:00:00.000Z`);
    const end = new Date(`${parameters.endDate}T00:00:00.000Z`);
    const daySpan = Math.floor(
      (end.getTime() - start.getTime()) / 86_400_000,
    );

    if (daySpan > 730) {
      return {
        valid: false,
        error: "Date ranges cannot exceed 731 days.",
      };
    }
  }

  if (definition.id === "expense_list") {
    const limit = parameters.limit;

    if (
      typeof limit !== "number" ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > definition.maxRows
    ) {
      return {
        valid: false,
        error: `The result limit must be an integer between 1 and ${definition.maxRows}.`,
      };
    }
  }

  const sqlParameters = definition.parameters.map(
    (key) => parameters[key] as QueryParameter,
  );

  return {
    valid: true,
    result: {
      queryId: definition.id,
      sqlParameters,
      maxRows: definition.maxRows,
    },
  };
}
