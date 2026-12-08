
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  CalendarDays,
  CreditCard,
  MoreHorizontal,
  RefreshCw,
  Wallet,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  Receipt,
  Search,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface FinancialSummary {
  total_income_paise: number;
  total_expenses_paise: number;
  remaining_balance_paise: number;
  transaction_count: number;
}

export interface FinancialCategory {
  category_id: string;
  category_name: string;
  category_icon: string;
  total_paise: number;
  transaction_count: number;
}

export interface FinancialTrend {
  month: string;
  total_income_paise: number;
  total_expenses_paise: number;
}

export interface BudgetStatus {
  budget_id: string;
  category_name: string;
  monthly_limit_paise: number;
  spent_paise: number;
  remaining_paise: number;
  utilization_percentage: number;
  status: "healthy" | "warning" | "exceeded";
}

export interface RecentTransaction {
  id: string;
  product_name: string;
  category_name?: string;
  category_icon?: string;
  amount_paise: number;
  expense_date: string;
  payment_method: string;
  merchant?: string | null;
}

interface DashboardProps {
  summary: FinancialSummary;
  categories: FinancialCategory[];
  trend: FinancialTrend[];
  budgets: BudgetStatus[];
  transactions: RecentTransaction[];
  onRefresh?: () => void;
  refreshing?: boolean;
}

const formatINR = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);

const formatMonth = (month: string) =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString("en-IN", {
    month: "short",
  });

const paymentLabel = (method: string) =>
  ({
    cash: "Cash",
    upi: "UPI",
    debit_card: "Debit card",
    credit_card: "Credit card",
    net_banking: "Net banking",
    other: "Other",
  })[method] ?? method;

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Wallet;
  tone: "green" | "blue" | "red" | "violet";
}) {
  return (
    <article className="finance-card metric-card">
      <div className="metric-top">
        <span className="metric-label">{label}</span>
        <span className={`metric-icon ${tone}`}>
          <Icon size={18} />
        </span>
      </div>
      <p className="metric-value">{value}</p>
      <p className="metric-detail">{detail}</p>
    </article>
  );
}

export function ExpenseIntelligenceDashboard({
  summary,
  categories,
  trend,
  budgets,
  transactions,
  onRefresh,
  refreshing = false,
}: DashboardProps) {
  const chartData = trend.map((item) => ({
    month: formatMonth(item.month),
    income: item.total_income_paise / 100,
    expenses: item.total_expenses_paise / 100,
  }));

  const totalCategorySpend = categories.reduce(
    (total, item) => total + item.total_paise,
    0,
  );

  const topCategories = categories
    .filter((item) => item.total_paise > 0)
    .slice(0, 5);

  const exceededBudgets = budgets.filter(
    (budget) => budget.status === "exceeded",
  ).length;

  const warningBudgets = budgets.filter(
    (budget) => budget.status === "warning",
  ).length;

  return (
    <div className="dashboard-content">
      <div className="dashboard-heading">
        <div>
          <p className="eyebrow">YOUR FINANCIAL OVERVIEW</p>
          <h1>Good to see you.</h1>
          <p className="page-description">
            Here's what's happening with your money this month.
          </p>
        </div>

        <div className="dashboard-actions">
          <span className="date-chip">
            <CalendarDays size={15} />
            {new Date().toLocaleDateString("en-IN", {
              month: "long",
              year: "numeric",
            })}
          </span>
          <button
            className="icon-button"
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            aria-label="Refresh dashboard"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
          </button>
        </div>
      </div>

      <section className="metrics-grid" aria-label="Financial summary">
        <MetricCard
          label="Available balance"
          value={formatINR(summary.remaining_balance_paise)}
          detail="Income minus expenses"
          icon={Wallet}
          tone="green"
        />
        <MetricCard
          label="Total income"
          value={formatINR(summary.total_income_paise)}
          detail="Money received this month"
          icon={ArrowDownRight}
          tone="blue"
        />
        <MetricCard
          label="Total expenses"
          value={formatINR(summary.total_expenses_paise)}
          detail={`${summary.transaction_count} transactions this month`}
          icon={ArrowUpRight}
          tone="red"
        />
        <MetricCard
          label="Budget alerts"
          value={`${exceededBudgets + warningBudgets}`}
          detail={`${exceededBudgets} exceeded · ${warningBudgets} near limit`}
          icon={AlertTriangle}
          tone="violet"
        />
      </section>

      <section className="dashboard-main-grid">
        <article className="finance-card chart-card">
          <div className="section-heading">
            <div>
              <h2>Cash flow</h2>
              <p>Income and expenses throughout the year</p>
            </div>
            <span className="subtle-label">THIS YEAR</span>
          </div>

          <div className="chart-legend">
            <span><i className="legend-dot income-dot" /> Income</span>
            <span><i className="legend-dot expense-dot" /> Expenses</span>
          </div>

          {chartData.length > 0 ? (
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  
                  <defs>
                    <linearGradient id="incomeGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="var(--overview-income)"
                        stopOpacity={0.3}
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--overview-income)"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  
                    <linearGradient id="expenseGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="var(--overview-expense)"
                        stopOpacity={0.24}
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--overview-expense)"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  
                  <CartesianGrid
                    stroke="var(--overview-card-border)"
                    vertical={false}
                  />
                  
                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--overview-muted)", fontSize: 11 }}
                  />
                  
                  <YAxis
                    width={48}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--overview-muted)", fontSize: 10 }}
                    tickFormatter={(value: number) =>
                      value >= 100000
                        ? `₹${(value / 100000).toFixed(1)}L`
                        : `₹${Math.round(value / 1000)}k`
                    }
                  />
                  
                  <Tooltip
                    contentStyle={{
                      background: "var(--overview-tooltip)",
                      border: "1px solid var(--overview-tooltip-border)",
                      borderRadius: 12,
                      color: "var(--overview-heading)",
                      boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
                    }}
                    labelStyle={{ color: "var(--overview-heading)" }}
                    formatter={(value) => formatINR(Number(value) * 100)}
                  />
                  
                  <Area
                    type="monotone"
                    dataKey="income"
                    name="Income"
                    stroke="var(--overview-income)"
                    strokeWidth={2.5}
                    fill="url(#incomeGradient)"
                  />
                  
                  <Area
                    type="monotone"
                    dataKey="expenses"
                    name="Expenses"
                    stroke="var(--overview-expense)"
                    strokeWidth={2.5}
                    fill="url(#expenseGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-state">
              <TrendingUp size={24} />
              <p>No cash-flow history yet.</p>
              <span>Your monthly activity will appear here.</span>
            </div>
          )}
        </article>

        <article className="finance-card category-card">
          <div className="section-heading">
            <div>
              <h2>Spending breakdown</h2>
              <p>Where your money is going</p>
            </div>
            <MoreHorizontal size={18} className="muted-icon" />
          </div>

          <div className="category-total">
            <span>Total spent</span>
            <strong>{formatINR(totalCategorySpend)}</strong>
          </div>

          <div className="category-list">
            {topCategories.length > 0 ? (
              topCategories.map((category, index) => {
                const percentage =
                  totalCategorySpend > 0
                    ? (category.total_paise / totalCategorySpend) * 100
                    : 0;

                return (
                  <div className="category-item" key={category.category_id}>
                    <div className="category-line">
                      <span className="category-name">
                        <i className={`category-dot category-${index}`} />
                        {category.category_name}
                      </span>
                      <strong>{formatINR(category.total_paise)}</strong>
                    </div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill category-fill-${index}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="empty-state compact">
                <Receipt size={22} />
                <p>No expenses recorded yet.</p>
              </div>
            )}
          </div>
        </article>
      </section>

      <section className="dashboard-bottom-grid">
        <article className="finance-card budget-card">
          <div className="section-heading">
            <div>
              <h2>Budget health</h2>
              <p>Monthly category limits</p>
            </div>
            <span className="subtle-label">{budgets.length} TRACKED</span>
          </div>

          {budgets.length > 0 ? (
            <div className="budget-list">
              {budgets.slice(0, 5).map((budget) => {
                const percentage = Math.min(
                  budget.utilization_percentage,
                  100,
                );

                return (
                  <div className="budget-item" key={budget.budget_id}>
                    <div className="budget-line">
                      <span>{budget.category_name}</span>
                      <strong>{Math.round(budget.utilization_percentage)}%</strong>
                    </div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill budget-${budget.status}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <div className="budget-meta">
                      <span>{formatINR(budget.spent_paise)} spent</span>
                      <span>of {formatINR(budget.monthly_limit_paise)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-state compact">
              <CheckCircle2 size={22} />
              <p>No budgets configured for this month.</p>
            </div>
          )}
        </article>

        <article className="finance-card transactions-card">
          <div className="section-heading">
            <div>
              <h2>Recent transactions</h2>
              <p>Your latest expenses</p>
            </div>
            <MoreHorizontal size={18} className="muted-icon" />
          </div>

          {transactions.length > 0 ? (
            <div className="transaction-list">
              {transactions.slice(0, 6).map((transaction) => (
                <div className="transaction-item" key={transaction.id}>
                  <span className="transaction-icon">
                    <CreditCard size={17} />
                  </span>
                  <div className="transaction-info">
                    <strong>{transaction.product_name}</strong>
                    <span>
                      {transaction.category_name ?? "Uncategorized"} ·{" "}
                      {paymentLabel(transaction.payment_method)}
                    </span>
                  </div>
                  <div className="transaction-amount">
                    <strong>-{formatINR(transaction.amount_paise)}</strong>
                    <span>
                      {new Date(`${transaction.expense_date}T00:00:00`)
                        .toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                        })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state compact">
              <Receipt size={22} />
              <p>Your transactions will appear here.</p>
            </div>
          )}
        </article>
      </section>
    </div>
  );
}

export default ExpenseIntelligenceDashboard;
