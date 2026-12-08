
import {
  apiRequest,
  type Category,
  type Expense,
  type PaginatedExpenses,
} from "./api";

export interface ExpensePayload {
  category_id: string;
  product_name: string;
  amount_paise: number;
  quantity: number;
  merchant: string | null;
  payment_method:
    | "cash"
    | "upi"
    | "debit_card"
    | "credit_card"
    | "net_banking"
    | "other";
  expense_date: string;
  notes: string | null;
}

export interface ExpenseFilters {
  limit?: number;
  offset?: number;
  category_id?: string;
  start_date?: string;
  end_date?: string;
}

export function getExpenses(
  filters: ExpenseFilters = {},
): Promise<PaginatedExpenses> {
  const params = new URLSearchParams();

  params.set("limit", String(filters.limit ?? 100));
  params.set("offset", String(filters.offset ?? 0));

  if (filters.category_id) params.set("category_id", filters.category_id);
  if (filters.start_date) params.set("start_date", filters.start_date);
  if (filters.end_date) params.set("end_date", filters.end_date);

  return apiRequest(`/api/expenses?${params.toString()}`);
}

export function getCategories(): Promise<Category[]> {
  return apiRequest("/api/categories");
}

export function createExpense(payload: ExpensePayload): Promise<Expense> {
  return apiRequest("/api/expenses", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateExpense(
  id: string,
  payload: ExpensePayload,
): Promise<Expense> {
  return apiRequest(`/api/expenses/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function deleteExpense(id: string) {
  return apiRequest<{ id: string; deleted: boolean }>(
    `/api/expenses/${id}`,
    { method: "DELETE" },
  );
}
