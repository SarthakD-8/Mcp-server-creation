import { apiRequest } from "./api";

export interface SqlLabResponse {
  supported: boolean;
  message?: string;
  supportedTopics?: string[];
  intent?: {
    queryId: string;
    period: string;
    explanation: string;
  };
  result?: {
    queryId: string;
    explanation: string;
    period: string;
    rowCount: number;
    rows: Record<string, unknown>[];
    currency: "INR";
    moneyUnit: "paise";
  };
}

export function askSqlLab(question: string): Promise<SqlLabResponse> {
  return apiRequest("/api/sql-lab/ask", {
    method: "POST",
    body: JSON.stringify({ question }),
  });
}