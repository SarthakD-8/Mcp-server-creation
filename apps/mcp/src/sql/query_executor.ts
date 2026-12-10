// import type { QueryId } from "../engine/query_registry";
// import { QUERY_TEMPLATES } from "./query_templates";
// import { validateQuery } from "./query_validator";
import {
  executeApprovedSqlQuery,
  type ApprovedQueryId,
} from "@expense/shared";

export interface QueryExecutionResult<T = Record<string, unknown>,> {
  queryId: ApprovedQueryId;
  rowCount: number;
  rows: T[];
}

export class QueryExecutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QueryExecutionError";
  }
}

export async function executeApprovedQuery<
  T = Record<string, unknown>,
>(
  db: D1Database,
  queryId: ApprovedQueryId,
  parameters: Record<string, unknown>,
): Promise<QueryExecutionResult<T>> {
  try {
    const result = await executeApprovedSqlQuery(
      db,
      queryId,
      parameters,
    );

    return {
      queryId: result.queryId,
      rowCount: result.rowCount,
      rows: result.rows as T[],
    };
  } catch (error) {
    console.error("Shared approved query execution failed:", {
      queryId,
      error,
    });

    throw new QueryExecutionError(
      error instanceof Error
        ? error.message
        : "The reporting query could not be executed.",
    );
  }
}