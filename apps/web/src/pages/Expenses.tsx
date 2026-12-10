
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus, Search, Pencil, Trash2, X, Receipt,
  CalendarDays, Wallet, SlidersHorizontal,
} from "lucide-react";
import { z } from "zod";
import {
  formatDate,
  formatINR,
  todayLocal,
  type Expense,
  type PaymentMethod,
} from "../services/api";
import {
  createExpense,
  deleteExpense,
  getCategories,
  getExpenses,
  updateExpense,
  type ExpensePayload,
} from "../services/expense.service";

const expenseSchema = z.object({
  category_id: z.string().min(1, "Choose a category."),
  product_name: z.string().trim().min(1, "Enter an item name.").max(150),
  amount: z.coerce.number().finite().positive("Enter an amount greater than zero."),
  quantity: z.coerce.number().int().positive("Quantity must be at least one."),
  merchant: z.string().max(150),
  payment_method: z.enum([
    "cash", "upi", "debit_card", "credit_card", "net_banking", "other",
  ]),
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date."),
  notes: z.string().max(1000),
});

type ExpenseForm = {
  category_id: string;
  product_name: string;
  amount: string;
  quantity: string;
  merchant: string;
  payment_method: PaymentMethod;
  expense_date: string;
  notes: string;
};

const emptyForm = (): ExpenseForm => ({
  category_id: "",
  product_name: "",
  amount: "",
  quantity: "1",
  merchant: "",
  payment_method: "upi",
  expense_date: todayLocal(),
  notes: "",
});

const paymentOptions: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "debit_card", label: "Debit card" },
  { value: "credit_card", label: "Credit card" },
  { value: "net_banking", label: "Net banking" },
  { value: "other", label: "Other" },
];

function toPayload(form: ExpenseForm): ExpensePayload {
  const parsed = expenseSchema.safeParse(form);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid expense details.");
  }

  return {
    category_id: parsed.data.category_id,
    product_name: parsed.data.product_name,
    amount_paise: Math.round(parsed.data.amount * 100),
    quantity: parsed.data.quantity,
    merchant: parsed.data.merchant.trim() || null,
    payment_method: parsed.data.payment_method,
    expense_date: parsed.data.expense_date,
    notes: parsed.data.notes.trim() || null,
  };
}

function ExpenseDialog({
  initial,
  categories,
  saving,
  errors,
  onClose,
  onSave,
}: {
  initial: ExpenseForm;
  categories: { id: string; name: string }[];
  saving: boolean;
  errors: string;
  onClose: () => void;
  onSave: (form: ExpenseForm) => void;
}) {
  const [form, setForm] = useState<ExpenseForm>(initial);
  const [error, setError] = useState("");

  const change = (key: keyof ExpenseForm, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
  };

  
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      toPayload(form);
      onSave(form);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check your details.");
    }
  };

  return (
    <motion.div
      className="glass-modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.section
        className="glass-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="expense-dialog-title"
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.98 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
      >
        <div className="dialog-heading">
          <div>
            <span className="dialog-eyebrow">TRANSACTION</span>
            <h2 id="expense-dialog-title">
              {initial.product_name ? "Edit expense" : "Add expense"}
            </h2>
            <p>Record where your money went.</p>
          </div>
          <button className="glass-icon-button" type="button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form className="glass-form" onSubmit={submit}>
          <label className="field">
            <span>Item or description</span>
            <input
              autoFocus
              value={form.product_name}
              onChange={(e) => change("product_name", e.target.value)}
              placeholder="e.g. Weekly groceries"
              maxLength={150}
              required
            />
          </label>

          <div className="form-two-columns">
            <label className="field">
              <span>Amount (₹)</span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={(e) => change("amount", e.target.value)}
                placeholder="0.00"
                required
              />
            </label>
            <label className="field">
              <span>Quantity</span>
              <input
                type="number"
                min="1"
                step="1"
                value={form.quantity}
                onChange={(e) => change("quantity", e.target.value)}
                required
              />
            </label>
          </div>

          <div className="form-two-columns">
            <label className="field">
              <span>Category</span>
              <select
                value={form.category_id}
                onChange={(e) => change("category_id", e.target.value)}
                required
              >
                <option value="">Select category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Payment method</span>
              <select
                value={form.payment_method}
                onChange={(e) => change("payment_method", e.target.value)}
              >
                {paymentOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="form-two-columns">
            <label className="field">
              <span>Date</span>
              <input
                type="date"
                value={form.expense_date}
                onChange={(e) => change("expense_date", e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Merchant <small>Optional</small></span>
              <input
                value={form.merchant}
                onChange={(e) => change("merchant", e.target.value)}
                placeholder="Store or merchant"
              />
            </label>
          </div>

          <label className="field">
            <span>Notes <small>Optional</small></span>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => change("notes", e.target.value)}
              placeholder="Additional details..."
            />
          </label>

          {(error || errors) && (
            <p className="form-error">{error || errors}</p>
          )}

          <div className="dialog-actions">
            <button className="glass-secondary-button" type="button" onClick={onClose}>
              Cancel
            </button>
            <button className="glass-primary-button" type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save expense"}
            </button>
          </div>
        </form>
      </motion.section>
    </motion.div>
  );
}

export default function Expenses() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [formError, setFormError] = useState("");

  const expensesQuery = useQuery({
    queryKey: ["expenses"],
    queryFn: () => getExpenses({ limit: 100, offset: 0 }),
  });

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
    staleTime: 5 * 60_000,
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["expenses"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const createMutation = useMutation({
    mutationFn: createExpense,
    onSuccess: () => {
      refresh();
      setDialogOpen(false);
      setEditing(null);
      setFormError("");
    },
    onError: (error) => setFormError(error.message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ExpensePayload }) =>
      updateExpense(id, payload),
    onSuccess: () => {
      refresh();
      setDialogOpen(false);
      setEditing(null);
      setFormError("");
    },
    onError: (error) => setFormError(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteExpense,
    onSuccess: refresh,
  });

  const expenses = useMemo(
    () => expensesQuery.data?.items ?? [],
    [expensesQuery.data?.items]
  );
  
  const categories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data]
  );

  const filteredExpenses = useMemo(() => {
    const term = search.trim().toLowerCase();
    return expenses.filter((expense) => {
      const matchesSearch =
        !term ||
        expense.product_name.toLowerCase().includes(term) ||
        expense.category_name?.toLowerCase().includes(term) ||
        expense.merchant?.toLowerCase().includes(term);

      const matchesCategory =
        categoryFilter === "all" || expense.category_id === categoryFilter;

      return matchesSearch && matchesCategory;
    });
  }, [expenses, search, categoryFilter]);

  const totalSpent = expenses.reduce((sum, item) => sum + item.amount_paise, 0);

  const openCreate = () => {
    setEditing(null);
    setFormError("");
    setDialogOpen(true);
  };

  const openEdit = (expense: Expense) => {
    setEditing(expense);
    setFormError("");
    setDialogOpen(true);
  };

  const saveExpense = (form: ExpenseForm) => {
    try {
      const payload = toPayload(form);
      if (editing) {
        updateMutation.mutate({ id: editing.id, payload });
      } else {
        createMutation.mutate(payload);
      }
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Invalid expense.");
    }
  };

  const saving = createMutation.isPending || updateMutation.isPending;

  if (expensesQuery.isPending || categoriesQuery.isPending) {
    return <div className="glass-loading">Loading your expenses...</div>;
  }

  if (expensesQuery.isError || categoriesQuery.isError) {
    return (
      <div className="glass-error">
        <h2>Couldn't load expenses</h2>
        <p>{expensesQuery.error?.message ?? categoriesQuery.error?.message}</p>
        <button className="glass-primary-button" onClick={() => {
          void expensesQuery.refetch();
          void categoriesQuery.refetch();
        }}>Try again</button>
      </div>
    );
  }

  return (
    <motion.div
      className="feature-page"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
    >
      <div className="feature-heading">
        <div>
          <span className="page-kicker">MONEY OUT</span>
          <h1>Expenses</h1>
          <p>Keep every purchase visible and under control.</p>
        </div>
        <button className="glass-primary-button" onClick={openCreate}>
          <Plus size={17} /> Add expense
        </button>
      </div>

      <section className="feature-stats">
        <motion.article className="glass-panel feature-stat" whileHover={{ y: -3 }}>
          <span className="stat-icon red"><Wallet size={18} /></span>
          <span className="stat-caption">Total recorded</span>
          <strong>{formatINR(totalSpent)}</strong>
          <small>Across {expenses.length} transactions</small>
        </motion.article>
        <motion.article className="glass-panel feature-stat" whileHover={{ y: -3 }}>
          <span className="stat-icon blue"><Receipt size={18} /></span>
          <span className="stat-caption">Average transaction</span>
          <strong>{formatINR(expenses.length ? totalSpent / expenses.length : 0)}</strong>
          <small>Based on recorded expenses</small>
        </motion.article>
        <motion.article className="glass-panel feature-stat" whileHover={{ y: -3 }}>
          <span className="stat-icon violet"><SlidersHorizontal size={18} /></span>
          <span className="stat-caption">Categories used</span>
          <strong>{new Set(expenses.map((item) => item.category_id)).size}</strong>
          <small>Distinct spending categories</small>
        </motion.article>
      </section>

      <section className="glass-panel records-panel">
        <div className="records-toolbar">
          <div>
            <h2>All expenses</h2>
            <p>{filteredExpenses.length} matching transactions</p>
          </div>
          <div className="records-filters">
            <label className="search-control">
              <Search size={16} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search expenses..."
              />
            </label>
            <select
              className="filter-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
            >
              <option value="all">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </div>
        </div>

        {filteredExpenses.length ? (
          <div className="expense-record-list">
            <AnimatePresence initial={false}>
              {filteredExpenses.map((expense) => (
                <motion.article
                  className="expense-record"
                  key={expense.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.18 }}
                >
                  <div className="record-leading-icon">
                    <Receipt size={18} />
                  </div>
                  <div className="record-main">
                    <strong>{expense.product_name}</strong>
                    <span>
                      {expense.category_name ?? "Category"} · {expense.merchant || "No merchant"}
                    </span>
                  </div>
                  <div className="record-date">
                    <CalendarDays size={13} />
                    {formatDate(expense.expense_date)}
                  </div>
                  <div className="record-payment">{expense.payment_method.replaceAll("_", " ")}</div>
                  <strong className="record-amount">−{formatINR(expense.amount_paise)}</strong>
                  <div className="record-actions">
                    <button className="glass-icon-button" onClick={() => openEdit(expense)} aria-label="Edit expense">
                      <Pencil size={15} />
                    </button>
                    <button
                      className="glass-icon-button danger"
                      onClick={() => {
                        if (window.confirm(`Delete "${expense.product_name}"?`)) {
                          deleteMutation.mutate(expense.id);
                        }
                      }}
                      aria-label="Delete expense"
                      disabled={deleteMutation.isPending}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </motion.article>
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <div className="glass-empty">
            <Receipt size={28} />
            <h3>{expenses.length ? "No matching expenses" : "No expenses yet"}</h3>
            <p>
              {expenses.length
                ? "Try changing your search or category filter."
                : "Add your first expense to start understanding your spending."}
            </p>
            {!expenses.length && (
              <button className="glass-primary-button" onClick={openCreate}>
                <Plus size={16} /> Add your first expense
              </button>
            )}
          </div>
        )}
      </section>

      <AnimatePresence>
        {dialogOpen && (
          <ExpenseDialog
            key={editing?.id ?? "new-expense"}
            initial={editing ? {
              category_id: editing.category_id,
              product_name: editing.product_name,
              amount: (editing.amount_paise / 100).toFixed(2),
              quantity: String(editing.quantity),
              merchant: editing.merchant ?? "",
              payment_method: editing.payment_method,
              expense_date: editing.expense_date,
              notes: editing.notes ?? "",
            } : {
              ...emptyForm(),
              category_id: categories[0]?.id ?? "",
            }}
            categories={categories}
            saving={saving}
            errors={formError}
            onClose={() => {
              if (!saving) {
                setDialogOpen(false);
                setEditing(null);
                setFormError("");
              }
            }}
            onSave={saveExpense}
          />
        )}
      </AnimatePresence>
      {formError && !dialogOpen && <p className="form-error">{formError}</p>}
    </motion.div>
  );
}
