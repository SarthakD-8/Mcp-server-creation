import type { QueryId } from "../engine/query_registry";
import { QUERY_TEMPLATES } from "./query_templates";
import { validateQuery } from "./query_validator";

export interface QueryExecutionResult<T = Record<string, unknown>> {
  queryId: QueryId;
  rowCount: number;
  rows: T[];
}

export class QueryExecutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QueryExecutionError";
  }
}

export async function executeApprovedQuery<T = Record<string, unknown>>(
  db: D1Database,
  queryId: string,
  parameters: Record<string, unknown>,
): Promise<QueryExecutionResult<T>> {
  const validation = validateQuery(queryId, parameters);

  if (!validation.valid || !validation.result) {
    throw new QueryExecutionError(
      validation.error ?? "Query validation failed.",
    );
  }

  const { queryId: approvedId, sqlParameters } = validation.result;
  const sql = QUERY_TEMPLATES[approvedId];

  if (!sql) {
    throw new QueryExecutionError("Approved SQL template was not found.");
  }

  try {
    const result = await db
      .prepare(sql)
      .bind(...sqlParameters)
      .all<T>();

    const rows = (result.results ?? []).slice(0, validation.result.maxRows);

    return {
      queryId: approvedId,
      rowCount: rows.length,
      rows,
    };
  } catch (error) {
    console.error("Approved query execution failed:", {
      queryId: approvedId,
      error,
    });

    throw new QueryExecutionError(
      "The reporting query could not be executed.",
    );
  }
}