
import { apiRequest, type BudgetUtilization } from "./api";

export interface Budget {
  id: string;
  category_id: string;
  category_name: string;
  month: string;
  monthly_limit_paise: number;
  created_at: string;
  updated_at: string;
}

export interface BudgetPayload {
  category_id: string;
  month: string;
  monthly_limit_paise: number;
}

export function getBudgets(month: string): Promise<Budget[]> {
  return apiRequest(`/api/budgets?month=${encodeURIComponent(month)}`);
}

export function getBudgetUtilizationForMonth(
  month: string,
): Promise<BudgetUtilization[]> {
  return apiRequest(
    `/api/reports/budget-utilization?month=${encodeURIComponent(month)}`,
  );
}

export function saveBudget(payload: BudgetPayload): Promise<Budget> {
  return apiRequest("/api/budgets", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function deleteBudget(id: string) {
  return apiRequest<{ id: string; deleted: boolean }>(
    `/api/budgets/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}
