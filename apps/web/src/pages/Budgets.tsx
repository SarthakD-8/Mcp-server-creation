
import { useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  PiggyBank,
  Wallet,
  TrendingUp,
  CircleAlert,
  CalendarDays,
  CheckCircle2,
  Gauge,
} from "lucide-react";

import {
  formatINR,
  type Category,
  type BudgetUtilization,
} from "../services/api";

import { getCategories } from "../services/expense.service";

import {
  getBudgets,
  getBudgetUtilizationForMonth,
  saveBudget,
  deleteBudget,
  type Budget,
  type BudgetPayload,
} from "../services/budgets.service";

const getLocalMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const formatMonth = (month: string) => {
  const [year, monthNumber] = month.split("-").map(Number);

  return new Date(year, monthNumber - 1, 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
};

type BudgetForm = {
  category_id: string;
  amount: string;
};

const emptyForm = (): BudgetForm => ({
  category_id: "",
  amount: "",
});

const getStatus = (percentage: number) => {
  if (percentage >= 100) {
    return {
      label: "Exceeded",
      className: "exceeded",
      description: "You've crossed this category's limit.",
    };
  }

  if (percentage >= 80) {
    return {
      label: "Near limit",
      className: "warning",
      description: "You're approaching your monthly limit.",
    };
  }

  return {
    label: "On track",
    className: "healthy",
    description: "Spending is within your planned limit.",
  };
};

function BudgetDialog({
  categories,
  initial,
  saving,
  error,
  onClose,
  onSave,
}: {
  categories: Category[];
  initial: BudgetForm;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSave: (form: BudgetForm) => void;
}) {
  const [form, setForm] = useState(initial);
  const [validationError, setValidationError] = useState("");

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const amount = Number(form.amount);

    if (!form.category_id) {
      setValidationError("Please select a category.");
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setValidationError("Enter a valid monthly budget.");
      return;
    }

    if (!Number.isSafeInteger(Math.round(amount * 100))) {
      setValidationError("The amount is too large.");
      return;
    }

    setValidationError("");
    onSave(form);
  };

  return (
    <motion.div
      className="glass-modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <motion.section
        className="glass-dialog budget-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="budget-dialog-title"
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        transition={{ duration: 0.22 }}
      >
        <div className="dialog-heading">
          <div>
            <span className="page-kicker">MONTHLY PLANNING</span>
            <h2 id="budget-dialog-title">
              {initial.category_id ? "Update budget" : "Create budget"}
            </h2>
            <p>Set a spending limit for a category this month.</p>
          </div>

          <button
            className="glass-icon-button"
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        <form className="glass-form" onSubmit={submit}>
          <label>
            <span>Category</span>
            <select
              value={form.category_id}
              onChange={(event) =>
                setForm({ ...form, category_id: event.target.value })
              }
              disabled={saving || Boolean(initial.category_id)}
              required
            >
              <option value="">Select category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Monthly limit (₹)</span>
            <div className="budget-amount-input">
              <span>₹</span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                placeholder="e.g. 5000"
                value={form.amount}
                onChange={(event) =>
                  setForm({ ...form, amount: event.target.value })
                }
                disabled={saving}
                required
              />
            </div>
          </label>

          {(validationError || error) && (
            <p className="form-error">{validationError || error}</p>
          )}

          <div className="budget-dialog-actions">
            <button
              type="button"
              className="glass-secondary-button"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="glass-primary-button"
              disabled={saving}
            >
              {saving ? "Saving..." : "Save budget"}
            </button>
          </div>
        </form>
      </motion.section>
    </motion.div>
  );
}

function BudgetCard({
  budget,
  onEdit,
  onDelete,
  deleting,
}: {
  budget: BudgetUtilization;
  onEdit: () => void;
  onDelete: () => void;
  deleting: boolean;
}) {
  const status = getStatus(budget.utilization_percentage);
  const percentage = Math.max(0, budget.utilization_percentage);
  const progress = Math.min(percentage, 100);

  return (
    <motion.article
      className="glass-panel budget-card"
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.22 }}
    >
      <div className="budget-card-top">
        <div className="budget-category-icon">
          <PiggyBank size={19} />
        </div>

        <div className={`budget-status ${status.className}`}>
          <span />
          {status.label}
        </div>
      </div>

      <div className="budget-category-heading">
        <div>
          <h3>{budget.category_name}</h3>
          <p>{status.description}</p>
        </div>

        <div className="budget-card-actions">
          <button
            className="glass-icon-button"
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${budget.category_name} budget`}
          >
            <Pencil size={15} />
          </button>

          <button
            className="glass-icon-button danger"
            type="button"
            onClick={onDelete}
            disabled={deleting}
            aria-label={`Delete ${budget.category_name} budget`}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="budget-amount-row">
        <div>
          <span>Spent</span>
          <strong>{formatINR(budget.spent_paise)}</strong>
        </div>

        <div className="budget-limit-value">
          <span>Monthly limit</span>
          <strong>{formatINR(budget.monthly_limit_paise)}</strong>
        </div>
      </div>

      <div
        className="budget-progress-track"
        role="progressbar"
        aria-label={`${budget.category_name} budget usage`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(percentage, 100)}
      >
        <motion.div
          className={`budget-progress-fill ${status.className}`}
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.75, ease: "easeOut" }}
        />
      </div>

      <div className="budget-footer">
        <span>{percentage.toFixed(1)}% used</span>

        <strong className={budget.remaining_paise < 0 ? "negative" : ""}>
          {budget.remaining_paise < 0
            ? `${formatINR(Math.abs(budget.remaining_paise))} over`
            : `${formatINR(budget.remaining_paise)} left`}
        </strong>
      </div>
    </motion.article>
  );
}

export default function Budgets() {
  const queryClient = useQueryClient();

  const [month, setMonth] = useState(getLocalMonth);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [formError, setFormError] = useState("");

  const budgetsQuery = useQuery({
    queryKey: ["budgets", month],
    queryFn: () => getBudgets(month),
  });

  const utilizationQuery = useQuery({
    queryKey: ["budget-utilization", month],
    queryFn: () => getBudgetUtilizationForMonth(month),
  });

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
  });

  const budgets = useMemo(
    () => budgetsQuery.data ?? [],
    [budgetsQuery.data]
  );
  
  const utilization = useMemo(
    () => utilizationQuery.data ?? [],
    [utilizationQuery.data]
  );
  
  const categories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data]
  );

  const budgetMap = useMemo(
    () => new Map(budgets.map((budget) => [budget.category_id, budget])),
    [budgets],
  );

  const totalLimit = utilization.reduce(
    (total, budget) => total + budget.monthly_limit_paise,
    0,
  );

  const totalSpent = utilization.reduce(
    (total, budget) => total + budget.spent_paise,
    0,
  );

  const totalRemaining = totalLimit - totalSpent;

  const exceededCount = utilization.filter(
    (budget) => budget.status === "exceeded",
  ).length;

  const warningCount = utilization.filter(
    (budget) => budget.status === "warning",
  ).length;

  const saveMutation = useMutation({
    mutationFn: saveBudget,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["budgets"] }),
        queryClient.invalidateQueries({ queryKey: ["budget-utilization"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);

      setDialogOpen(false);
      setEditing(null);
      setFormError("");
    },
    onError: (error: Error) => setFormError(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteBudget,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["budgets"] }),
        queryClient.invalidateQueries({ queryKey: ["budget-utilization"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
  });

  const openCreate = () => {
    setEditing(null);
    setFormError("");
    setDialogOpen(true);
  };

  const openEdit = (budget: BudgetUtilization) => {
    const original = budgetMap.get(budget.category_id);

    if (!original) return;

    setEditing(original);
    setFormError("");
    setDialogOpen(true);
  };

  const handleSave = (form: BudgetForm) => {
    const amount = Number(form.amount);

    const payload: BudgetPayload = {
      category_id: form.category_id,
      month,
      monthly_limit_paise: Math.round(amount * 100),
    };

    setFormError("");
    saveMutation.mutate(payload);
  };

  const saving = saveMutation.isPending;

  const loading =
    budgetsQuery.isPending ||
    utilizationQuery.isPending ||
    categoriesQuery.isPending;

  const hasError =
    budgetsQuery.isError ||
    utilizationQuery.isError ||
    categoriesQuery.isError;

  const errorMessage =
    budgetsQuery.error?.message ??
    utilizationQuery.error?.message ??
    categoriesQuery.error?.message;

  const refetchAll = () => {
    void budgetsQuery.refetch();
    void utilizationQuery.refetch();
    void categoriesQuery.refetch();
  };

  if (loading) {
    return (
      <motion.div
        className="glass-loading"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        Loading your budgets...
      </motion.div>
    );
  }

  if (hasError) {
    return (
      <motion.div
        className="glass-error"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h2>Couldn't load your budgets</h2>
        <p>{errorMessage}</p>
        <button className="glass-primary-button" onClick={refetchAll}>
          Try again
        </button>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="feature-page budgets-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
    >
      <div className="feature-heading">
        <div>
          <span className="page-kicker">MONEY MANAGEMENT</span>
          <h1>Budgets</h1>
          <p>Give every rupee a purpose. Stay ahead of your spending.</p>
        </div>

        <button
          className="glass-primary-button"
          onClick={openCreate}
          disabled={categories.length === 0}
        >
          <Plus size={17} />
          Create budget
        </button>
      </div>

      <div className="budget-period-bar glass-panel">
        <div className="budget-period-label">
          <CalendarDays size={17} />
          <span>Budget period</span>
        </div>

        <input
          className="budget-month-input"
          type="month"
          value={month}
          onChange={(event) => setMonth(event.target.value)}
          aria-label="Select budget month"
        />

        <span className="budget-period-caption">
          {formatMonth(month)}
        </span>
      </div>

      <section className="feature-stats budget-stats">
        <motion.article
          className="glass-panel feature-stat"
          whileHover={{ y: -3 }}
        >
          <span className="stat-icon violet">
            <PiggyBank size={18} />
          </span>
          <span className="stat-caption">Total allocated</span>
          <strong>{formatINR(totalLimit)}</strong>
          <small>{budgets.length} category budgets</small>
        </motion.article>

        <motion.article
          className="glass-panel feature-stat"
          whileHover={{ y: -3 }}
        >
          <span className="stat-icon red">
            <TrendingUp size={18} />
          </span>
          <span className="stat-caption">Total spent</span>
          <strong>{formatINR(totalSpent)}</strong>
          <small>Across budgeted categories</small>
        </motion.article>

        <motion.article
          className="glass-panel feature-stat"
          whileHover={{ y: -3 }}
        >
          <span className="stat-icon green">
            <Wallet size={18} />
          </span>
          <span className="stat-caption">Remaining budget</span>
          <strong className={totalRemaining < 0 ? "negative" : ""}>
            {formatINR(totalRemaining)}
          </strong>
          <small>
            {totalRemaining < 0 ? "Above allocated limit" : "Available to spend"}
          </small>
        </motion.article>

        <motion.article
          className="glass-panel feature-stat"
          whileHover={{ y: -3 }}
        >
          <span className="stat-icon blue">
            <Gauge size={18} />
          </span>
          <span className="stat-caption">Budget health</span>
          <strong>
            {exceededCount + warningCount === 0
              ? "Healthy"
              : `${exceededCount + warningCount} alerts`}
          </strong>
          <small>
            {exceededCount} exceeded · {warningCount} near limit
          </small>
        </motion.article>
      </section>

      <div className="budget-section-heading">
        <div>
          <h2>Category allocations</h2>
          <p>Track actual expenses against each monthly limit.</p>
        </div>

        <span className="budget-count">
          {utilization.length} active budgets
        </span>
      </div>

      {utilization.length > 0 ? (
        <motion.section
          className="budget-grid"
          layout
        >
          <AnimatePresence mode="popLayout">
            {utilization.map((budget) => (
              <BudgetCard
                key={budget.budget_id}
                budget={budget}
                onEdit={() => openEdit(budget)}
                onDelete={() => {
                  if (
                    window.confirm(
                      `Delete the ${budget.category_name} budget for ${formatMonth(month)}?`,
                    )
                  ) {
                    deleteMutation.mutate(budget.budget_id);
                  }
                }}
                deleting={deleteMutation.isPending}
              />
            ))}
          </AnimatePresence>
        </motion.section>
      ) : (
        <motion.section
          className="glass-panel budget-empty-state"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="budget-empty-icon">
            <PiggyBank size={28} />
          </div>

          <h3>No budgets for this month</h3>
          <p>
            Start by setting a spending limit for a category. Your actual
            expenses will automatically be measured against it.
          </p>

          <button className="glass-primary-button" onClick={openCreate}>
            <Plus size={17} />
            Create your first budget
          </button>
        </motion.section>
      )}

      {exceededCount > 0 && (
        <motion.div
          className="budget-insight-panel exceeded"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <CircleAlert size={19} />
          <div>
            <strong>{exceededCount} budget(s) exceeded</strong>
            <p>
              Review these categories and consider adjusting your spending
              for the rest of the month.
            </p>
          </div>
        </motion.div>
      )}

      {utilization.length > 0 && exceededCount === 0 && warningCount === 0 && (
        <motion.div
          className="budget-insight-panel healthy"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <CheckCircle2 size={19} />
          <div>
            <strong>You're on track</strong>
            <p>Your budgeted categories are currently within their limits.</p>
          </div>
        </motion.div>
      )}

      <AnimatePresence>
        {dialogOpen && (
          <BudgetDialog
            key={editing?.id ?? "new-budget"}
            categories={categories}
            initial={
              editing
                ? {
                    category_id: editing.category_id,
                    amount: (editing.monthly_limit_paise / 100).toFixed(2),
                  }
                : emptyForm()
            }
            saving={saving}
            error={formError}
            onClose={() => {
              if (!saving) {
                setDialogOpen(false);
                setEditing(null);
                setFormError("");
              }
            }}
            onSave={handleSave}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
