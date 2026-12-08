
import { useQuery } from "@tanstack/react-query";
import {
  getBudgetUtilization,
  getCategoryExpenses,
  getMonthlySummary,
  getMonthlyTrend,
  getRecentExpenses,
} from "../services/api";
import ExpenseIntelligenceDashboard from "../components/ui/expense-intelligence-dashboard";

const getCurrentMonth = () => new Date().toISOString().slice(0, 7);
const getCurrentYear = () => new Date().getFullYear();

export default function Dashboard() {
  const month = getCurrentMonth();
  const year = getCurrentYear();

  const dashboardQuery = useQuery({
    queryKey: ["dashboard", month, year],
    queryFn: async () => {
      const [
        summary,
        categories,
        trend,
        budgets,
        recentExpenses,
      ] = await Promise.all([
        getMonthlySummary(month),
        getCategoryExpenses(month),
        getMonthlyTrend(year),
        getBudgetUtilization(month),
        getRecentExpenses(6),
      ]);

      return {
        summary,
        categories,
        trend,
        budgets,
        transactions: recentExpenses.items,
      };
    },
    staleTime: 30_000,
  });

  if (dashboardQuery.isPending) {
    return (
      <div className="dashboard-content">
        <div className="loading-panel">
          <div className="loading-spinner" />
          <p>Loading your financial overview...</p>
        </div>
      </div>
    );
  }

  if (dashboardQuery.isError) {
    return (
      <div className="dashboard-content">
        <div className="error-panel">
          <h2>Unable to load your dashboard</h2>
          <p>{dashboardQuery.error.message}</p>
          <button
            className="primary-button"
            onClick={() => void dashboardQuery.refetch()}
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <ExpenseIntelligenceDashboard
      {...dashboardQuery.data}
      refreshing={dashboardQuery.isFetching}
      onRefresh={() => void dashboardQuery.refetch()}
    />
  );
}
