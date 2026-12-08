
const API_BASE_URL = (
  import.meta.env.VITE_API_URL ?? "http://localhost:8787"
).replace(/\/$/, "");

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  is_system: number;
  created_at: string;
}

export interface Income {
  id: string;
  source: string;
  amount_paise: number;
  received_date: string;
  description: string | null;
  created_at: string;
}

export interface MonthlySummary {
  month: string;
  total_income_paise: number;
  total_expenses_paise: number;
  remaining_balance_paise: number;
  transaction_count: number;
}

export interface CategoryExpense {
  category_id: string;
  category_name: string;
  category_icon: string;
  total_paise: number;
  transaction_count: number;
}

export interface MonthlyTrend {
  month: string;
  total_expenses_paise: number;
  total_income_paise: number;
}

export interface BudgetUtilization {
  budget_id: string;
  category_id: string;
  category_name: string;
  monthly_limit_paise: number;
  spent_paise: number;
  remaining_paise: number;
  utilization_percentage: number;
  status: "healthy" | "warning" | "exceeded";
}

export interface Expense {
  id: string;
  category_id: string;
  category_name?: string;
  category_icon?: string;
  product_name: string;
  amount_paise: number;
  quantity: number;
  merchant: string | null;
  payment_method: PaymentMethod;
  expense_date: string;
  notes: string | null;
  created_at: string;
}

export interface PaginatedExpenses {
  items: Expense[];
  total: number;
  limit: number;
  offset: number;
}

export type PaymentMethod =
  | "cash"
  | "upi"
  | "debit_card"
  | "credit_card"
  | "net_banking"
  | "other";

export async function apiRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  const result = (await response.json()) as ApiResponse<T>;

  if (!response.ok || !result.success || result.data === undefined) {
    throw new Error(
      result.error?.message ?? `Request failed (${response.status})`,
    );
  }

  return result.data;
}

export const getMonthlySummary = (month: string) =>
  apiRequest<MonthlySummary>(`/api/reports/summary?month=${month}`);

export const getCategoryExpenses = (month: string) =>
  apiRequest<CategoryExpense[]>(`/api/reports/categories?month=${month}`);

export const getMonthlyTrend = (year: number) =>
  apiRequest<MonthlyTrend[]>(`/api/reports/monthly?year=${year}`);

export const getBudgetUtilization = (month: string) =>
  apiRequest<BudgetUtilization[]>(
    `/api/reports/budget-utilization?month=${month}`,
  );

export const getRecentExpenses = (limit = 6) =>
  apiRequest<PaginatedExpenses>(`/api/expenses?limit=${limit}&offset=0`);

export const formatINR = (amountPaise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amountPaise / 100);

export const formatDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export const todayLocal = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000)
    .toISOString()
    .slice(0, 10);
};