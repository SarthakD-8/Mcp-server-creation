
import { apiRequest, type Income } from "./api";

export interface IncomePayload {
  source: string;
  amount_paise: number;
  received_date: string;
  description: string | null;
}

export function getIncome(): Promise<Income[]> {
  return apiRequest("/api/income");
}

export function createIncome(payload: IncomePayload): Promise<Income> {
  return apiRequest("/api/income", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateIncome(
  id: string,
  payload: IncomePayload,
): Promise<Income> {
  return apiRequest(`/api/income/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function deleteIncome(id: string) {
  return apiRequest<{ id: string; deleted: boolean }>(
    `/api/income/${id}`,
    { method: "DELETE" },
  );
}
