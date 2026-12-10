
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  CircleAlert,
  PiggyBank,
  RefreshCw,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatINR,
  getBudgetUtilization,
  getCategoryExpenses,
  getMonthlySummary,
  getMonthlyTrend,
  type BudgetUtilization,
  type CategoryExpense,
  type MonthlySummary,
  type MonthlyTrend,
} from "../services/api";

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const CHART_COLORS = [
  "#8b7cf6",
  "#42b8a5",
  "#e7a65b",
  "#e77991",
  "#6da8e8",
  "#b18ce5",
  "#78b7c9",
  "#b6a36b",
  "#df8b65",
  "#7e9d87",
  "#b17d9b",
  "#8c98ac",
];

function getLocalMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function getMonthLabel(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return `${MONTH_NAMES[monthNumber - 1]} ${year}`;
}

function formatCompactINR(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function formatPercentage(value: number): string {
  return `${value.toFixed(1)}%`;
}

function buildAnnualTrend(
  records: MonthlyTrend[],
  year: number,
) {
  const byMonth = new Map(
    records.map((record) => [record.month, record]),
  );

  return MONTH_NAMES.map((label, index) => {
    const month = `${year}-${String(index + 1).padStart(2, "0")}`;
    const record = byMonth.get(month);

    return {
      month,
      label,
      income: (record?.total_income_paise ?? 0) / 100,
      expenses: (record?.total_expenses_paise ?? 0) / 100,
    };
  });
}

function getBudgetStatus(budget: BudgetUtilization): string {
  if (budget.status === "exceeded") return "Over budget";
  if (budget.status === "warning") return "Near limit";
  return "On track";
}

function getBudgetTone(status: BudgetUtilization["status"]): string {
  if (status === "exceeded") return "danger";
  if (status === "warning") return "warning";
  return "healthy";
}

interface ReportsData {
  summary: MonthlySummary;
  categories: CategoryExpense[];
  trend: MonthlyTrend[];
  budgets: BudgetUtilization[];
}

function ChartEmptyState({ message }: { message: string }) {
  return (
    <div className="reports-chart-empty">
      <Activity size={22} />
      <p>{message}</p>
    </div>
  );
}

function ReportsLoading() {
  return (
    <div className="reports-loading">
      <div className="loading-spinner" />
      <p>Preparing your financial reports...</p>
    </div>
  );
}

export default function Reports() {
  const [selectedMonth, setSelectedMonth] = useState(getLocalMonth);
  const [selectedYear, setSelectedYear] = useState(
    () => new Date().getFullYear(),
  );

  const reportQuery = useQuery<ReportsData>({
    queryKey: ["reports", selectedMonth, selectedYear],
    queryFn: async () => {
      const [summary, categories, trend, budgets] = await Promise.all([
        getMonthlySummary(selectedMonth),
        getCategoryExpenses(selectedMonth),
        getMonthlyTrend(selectedYear),
        getBudgetUtilization(selectedMonth),
      ]);

      return { summary, categories, trend, budgets };
    },
    staleTime: 30_000,
    refetchOnMount: "always",
  });

  const annualTrend = useMemo(
    () => buildAnnualTrend(reportQuery.data?.trend ?? [], selectedYear),
    [reportQuery.data?.trend, selectedYear],
  );

  const categoryData = useMemo(
    () =>
      (reportQuery.data?.categories ?? [])
        .filter((category) => category.total_paise > 0)
        .map((category, index) => ({
          ...category,
          value: category.total_paise / 100,
          color: CHART_COLORS[index % CHART_COLORS.length],
        })),
    [reportQuery.data?.categories],
  );

  const categoryTotalPaise = useMemo(
    () => categoryData.reduce((total, item) => total + item.total_paise, 0),
    [categoryData],
  );

  const insights = useMemo(() => {
    const data = reportQuery.data;
    if (!data) return [];

    const { summary, budgets } = data;
    const highestCategory = [...data.categories]
      .filter((item) => item.total_paise > 0)
      .sort((a, b) => b.total_paise - a.total_paise)[0];

    const exceeded = budgets.filter((item) => item.status === "exceeded");
    const warning = budgets.filter((item) => item.status === "warning");
    const results: {
      icon: "category" | "budget" | "cashflow";
      title: string;
      description: string;
      tone: string;
    }[] = [];

    if (highestCategory) {
      results.push({
        icon: "category",
        title: `${highestCategory.category_name} is your top category`,
        description: `${formatINR(highestCategory.total_paise)} across ${highestCategory.transaction_count} transactions this month.`,
        tone: "violet",
      });
    }

    if (exceeded.length > 0) {
      results.push({
        icon: "budget",
        title: `${exceeded.length} budget${exceeded.length === 1 ? "" : "s"} exceeded`,
        description: "Review the categories that have crossed their monthly limits.",
        tone: "danger",
      });
    } else if (warning.length > 0) {
      results.push({
        icon: "budget",
        title: `${warning.length} budget${warning.length === 1 ? "" : "s"} nearing the limit`,
        description: "A few categories are approaching their allocated spending limits.",
        tone: "warning",
      });
    } else if (budgets.length > 0) {
      results.push({
        icon: "budget",
        title: "Your budgets are on track",
        description: "None of your configured budgets are currently in warning or exceeded status.",
        tone: "healthy",
      });
    }

    if (summary.total_income_paise > 0) {
      const savingsRate =
        (summary.remaining_balance_paise / summary.total_income_paise) * 100;

      results.push({
        icon: "cashflow",
        title: savingsRate >= 0
          ? `${formatPercentage(savingsRate)} net balance rate`
          : "Expenses are above income",
        description: savingsRate >= 0
          ? "This is the share of recorded monthly income remaining after recorded expenses."
          : "Your recorded expenses are higher than your recorded income for this month.",
        tone: savingsRate >= 0 ? "healthy" : "danger",
      });
    }

    return results;
  }, [reportQuery.data]);

  const summary = reportQuery.data?.summary;
  const totalIncome = summary?.total_income_paise ?? 0;
  const totalExpenses = summary?.total_expenses_paise ?? 0;
  const remaining = summary?.remaining_balance_paise ?? 0;
  const savingsRate = totalIncome > 0
    ? (remaining / totalIncome) * 100
    : null;

  const years = Array.from(
    { length: 6 },
    (_, index) => new Date().getFullYear() - index,
  );

  if (reportQuery.isPending) {
    return (
      <div className="feature-page">
        <ReportsLoading />
      </div>
    );
  }

  if (reportQuery.isError || !reportQuery.data) {
    return (
      <motion.div
        className="feature-page"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="reports-error">
          <CircleAlert size={28} />
          <h2>Couldn't load your reports</h2>
          <p>{reportQuery.error?.message ?? "No report data is available."}</p>
          <button
            className="glass-primary-button"
            onClick={() => void reportQuery.refetch()}
          >
            <RefreshCw size={16} /> Try again
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="feature-page reports-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      <div className="feature-heading reports-heading">
        <div>
          <span className="page-kicker">FINANCIAL INTELLIGENCE</span>
          <h1>Reports</h1>
          <p>Understand your cash flow, spending patterns, and budget health.</p>
        </div>

        <div className="reports-period-control">
          <CalendarDays size={17} />
          <input
            aria-label="Select report month"
            type="month"
            value={selectedMonth}
            onChange={(event) => {
              if (event.target.value) {
                setSelectedMonth(event.target.value);
              }
            }}
          />
          <span className={`reports-refresh ${reportQuery.isFetching ? "is-refreshing" : ""}`}>
            <RefreshCw size={15} />
          </span>
        </div>
      </div>

      <div className="reports-context-line">
        <span>Monthly overview</span>
        <strong>{getMonthLabel(selectedMonth)}</strong>
      </div>

      <section className="feature-stats reports-kpis">
        <motion.article
          className="glass-panel feature-stat"
          whileHover={{ y: -3 }}
          transition={{ duration: 0.18 }}
        >
          <span className="stat-icon green"><ArrowDownRight size={18} /></span>
          <span className="stat-caption">Total income</span>
          <strong>{formatINR(totalIncome)}</strong>
          <small>Money recorded as received</small>
        </motion.article>

        <motion.article
          className="glass-panel feature-stat"
          whileHover={{ y: -3 }}
          transition={{ duration: 0.18 }}
        >
          <span className="stat-icon red"><ArrowUpRight size={18} /></span>
          <span className="stat-caption">Total expenses</span>
          <strong>{formatINR(totalExpenses)}</strong>
          <small>{summary?.transaction_count ?? 0} recorded transactions</small>
        </motion.article>

        <motion.article
          className="glass-panel feature-stat"
          whileHover={{ y: -3 }}
          transition={{ duration: 0.18 }}
        >
          <span className={`stat-icon ${remaining >= 0 ? "blue" : "red"}`}>
            <Wallet size={18} />
          </span>
          <span className="stat-caption">Net balance</span>
          <strong className={remaining < 0 ? "reports-negative" : ""}>
            {formatINR(remaining)}
          </strong>
          <small>Income minus expenses</small>
        </motion.article>

        <motion.article
          className="glass-panel feature-stat"
          whileHover={{ y: -3 }}
          transition={{ duration: 0.18 }}
        >
          <span className="stat-icon violet"><PiggyBank size={18} /></span>
          <span className="stat-caption">Net balance rate</span>
          <strong>{savingsRate === null ? "—" : formatPercentage(savingsRate)}</strong>
          <small>
            {savingsRate === null
              ? "Add income to calculate this rate"
              : "Based on recorded income"}
          </small>
        </motion.article>
      </section>

      <section className="reports-main-grid">
        <motion.article
          className="glass-panel reports-panel reports-trend-panel"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.04, duration: 0.3 }}
        >
          <div className="reports-panel-heading">
            <div>
              <span className="reports-eyebrow">CASH FLOW</span>
              <h2>Income vs. expenses</h2>
              <p>Monthly movement across the selected year</p>
            </div>

            <label className="reports-year-select">
              <span className="sr-only">Trend year</span>
              <select
                value={selectedYear}
                onChange={(event) => setSelectedYear(Number(event.target.value))}
              >
                {years.map((year) => (
                  <option value={year} key={year}>{year}</option>
                ))}
              </select>
            </label>
          </div>

          {annualTrend.some((item) => item.income > 0 || item.expenses > 0) ? (
            <div className="reports-trend-chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={annualTrend}
                  margin={{ top: 12, right: 8, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="incomeGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#42b8a5" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#42b8a5" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id="expenseGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#e77991" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#e77991" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(130,140,160,0.14)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "var(--reports-muted)", fontSize: 11 }}
                    dy={9}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={68}
                    tick={{ fill: "var(--reports-muted)", fontSize: 10 }}
                    tickFormatter={formatCompactINR}
                  />
                  <Tooltip
                    formatter={(value) => formatINR(Number(value) * 100)}
                    labelFormatter={(label) => `${label} ${selectedYear}`}
                    contentStyle={{
                      background: "var(--reports-tooltip-bg)",
                      border: "1px solid var(--reports-border)",
                      borderRadius: 12,
                      color: "var(--reports-text)",
                      boxShadow: "0 12px 32px rgba(0,0,0,0.12)",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="income"
                    name="Income"
                    stroke="#42b8a5"
                    strokeWidth={2.5}
                    fill="url(#incomeGradient)"
                    activeDot={{ r: 5, strokeWidth: 0 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="expenses"
                    name="Expenses"
                    stroke="#e77991"
                    strokeWidth={2.5}
                    fill="url(#expenseGradient)"
                    activeDot={{ r: 5, strokeWidth: 0 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <ChartEmptyState message={`No income or expenses recorded in ${selectedYear}.`} />
          )}

          <div className="reports-chart-legend">
            <span><i className="legend-dot income-dot" /> Income</span>
            <span><i className="legend-dot expense-dot" /> Expenses</span>
          </div>
        </motion.article>

        <motion.article
          className="glass-panel reports-panel reports-category-panel"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.3 }}
        >
          <div className="reports-panel-heading">
            <div>
              <span className="reports-eyebrow">SPENDING MIX</span>
              <h2>Category breakdown</h2>
              <p>Where your money went this month</p>
            </div>
          </div>

          {categoryData.length > 0 ? (
            <>
              <div className="reports-donut-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="category_name"
                      innerRadius="62%"
                      outerRadius="88%"
                      paddingAngle={3}
                      stroke="none"
                    >
                      {categoryData.map((item) => (
                        <Cell key={item.category_id} fill={item.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatINR(Number(value) * 100)}
                      contentStyle={{
                        background: "var(--reports-tooltip-bg)",
                        border: "1px solid var(--reports-border)",
                        borderRadius: 12,
                        color: "var(--reports-text)",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="reports-donut-center">
                  <span>Total spent</span>
                  <strong>{formatCompactINR(categoryTotalPaise / 100)}</strong>
                </div>
              </div>

              <div className="reports-category-list">
                {categoryData.slice(0, 6).map((item) => {
                  const share = categoryTotalPaise > 0
                    ? (item.total_paise / categoryTotalPaise) * 100
                    : 0;

                  return (
                    <div className="reports-category-row" key={item.category_id}>
                      <span
                        className="reports-category-swatch"
                        style={{ background: item.color }}
                      />
                      <div className="reports-category-name">
                        <strong>{item.category_name}</strong>
                        <span>{item.transaction_count} transactions</span>
                      </div>
                      <div className="reports-category-value">
                        <strong>{formatINR(item.total_paise)}</strong>
                        <span>{formatPercentage(share)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <ChartEmptyState message="No expenses recorded for this month yet." />
          )}
        </motion.article>
      </section>

      <section className="reports-secondary-grid">
        <motion.article
          className="glass-panel reports-panel reports-budget-panel"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.14, duration: 0.3 }}
        >
          <div className="reports-panel-heading">
            <div>
              <span className="reports-eyebrow">BUDGET CONTROL</span>
              <h2>Budget performance</h2>
              <p>Actual spending against configured monthly limits</p>
            </div>
            <ChartNoAxesCombined size={19} className="reports-heading-icon" />
          </div>

          {reportQuery.data.budgets.length > 0 ? (
            <div className="reports-budget-list">
              {reportQuery.data.budgets.map((budget) => {
                const percentage = Math.max(0, budget.utilization_percentage);
                const tone = getBudgetTone(budget.status);

                return (
                  <div className="reports-budget-item" key={budget.budget_id}>
                    <div className="reports-budget-topline">
                      <div>
                        <strong>{budget.category_name}</strong>
                        <span className={`reports-status ${tone}`}>
                          {getBudgetStatus(budget)}
                        </span>
                      </div>
                      <strong>{formatPercentage(percentage)}</strong>
                    </div>

                    <div className="reports-progress-track">
                      <motion.div
                        className={`reports-progress-fill ${tone}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(percentage, 100)}%` }}
                        transition={{ duration: 0.65, ease: "easeOut" }}
                      />
                    </div>

                    <div className="reports-budget-foot">
                      <span>{formatINR(budget.spent_paise)} spent</span>
                      <span>{formatINR(budget.monthly_limit_paise)} limit</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <ChartEmptyState message="No budgets configured for this month. Add budgets to track category limits here." />
          )}
        </motion.article>

        <motion.article
          className="glass-panel reports-panel reports-insights-panel"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18, duration: 0.3 }}
        >
          <div className="reports-panel-heading">
            <div>
              <span className="reports-eyebrow">YOUR MONEY SIGNALS</span>
              <h2>Insights</h2>
              <p>Observations from your recorded financial activity</p>
            </div>
            <Activity size={19} className="reports-heading-icon" />
          </div>

          {insights.length > 0 ? (
            <div className="reports-insights-list">
              {insights.map((insight, index) => (
                <motion.div
                  className={`reports-insight ${insight.tone}`}
                  key={`${insight.title}-${index}`}
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.22 + index * 0.06 }}
                >
                  <span className="reports-insight-icon">
                    {insight.icon === "budget"
                      ? <PiggyBank size={17} />
                      : insight.icon === "cashflow"
                        ? <Wallet size={17} />
                        : <ChartNoAxesCombined size={17} />}
                  </span>
                  <div>
                    <strong>{insight.title}</strong>
                    <p>{insight.description}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <ChartEmptyState message="Add income or expenses to unlock your financial insights." />
          )}
        </motion.article>
      </section>

      <div className="reports-footer-note">
        <Activity size={14} />
        Reports are calculated from transactions and budgets saved in Moneta.
        They do not include unrecorded cash activity.
      </div>
    </motion.div>
  );
}
