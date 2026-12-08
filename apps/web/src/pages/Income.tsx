
import { useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus, Search, Pencil, Trash2, X, Wallet,
  CalendarDays, TrendingUp, IndianRupee, ArrowDownLeft,
} from "lucide-react";
import { z } from "zod";
import { formatDate, formatINR, todayLocal, type Income } from "../services/api";
import {
  createIncome,
  deleteIncome,
  getIncome,
  updateIncome,
  type IncomePayload,
} from "../services/income.service";

const incomeSchema = z.object({
  source: z.string().trim().min(1, "Enter an income source.").max(150),
  amount: z.coerce.number().finite().positive("Enter an amount greater than zero."),
  received_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date."),
  description: z.string().max(1000),
});

type IncomeForm = {
  source: string;
  amount: string;
  received_date: string;
  description: string;
};

const emptyForm = (): IncomeForm => ({
  source: "",
  amount: "",
  received_date: todayLocal(),
  description: "",
});

function toPayload(form: IncomeForm): IncomePayload {
  const parsed = incomeSchema.safeParse(form);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid income details.");
  }

  return {
    source: parsed.data.source,
    amount_paise: Math.round(parsed.data.amount * 100),
    received_date: parsed.data.received_date,
    description: parsed.data.description.trim() || null,
  };
}

function IncomeDialog({
  initial,
  saving,
  error,
  onClose,
  onSave,
}: {
  initial: IncomeForm;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSave: (form: IncomeForm) => void;
}) {
  const [form, setForm] = useState(initial);
  const [validationError, setValidationError] = useState("");

  const change = (key: keyof IncomeForm, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setValidationError("");
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      toPayload(form);
      onSave(form);
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : "Check your details.");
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
        aria-labelledby="income-dialog-title"
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.98 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
      >
        <div className="dialog-heading">
          <div>
            <span className="dialog-eyebrow">MONEY IN</span>
            <h2 id="income-dialog-title">
              {initial.source ? "Edit income" : "Add income"}
            </h2>
            <p>Record salary, freelance payments or other receipts.</p>
          </div>
          <button className="glass-icon-button" type="button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form className="glass-form" onSubmit={submit}>
          <label className="field">
            <span>Income source</span>
            <input
              autoFocus
              value={form.source}
              onChange={(e) => change("source", e.target.value)}
              placeholder="e.g. Monthly salary"
              maxLength={150}
              required
            />
          </label>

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
            <span>Received date</span>
            <input
              type="date"
              value={form.received_date}
              onChange={(e) => change("received_date", e.target.value)}
              required
            />
          </label>

          <label className="field">
            <span>Description <small>Optional</small></span>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => change("description", e.target.value)}
              placeholder="Add a note about this receipt..."
              maxLength={1000}
            />
          </label>

          {(validationError || error) && (
            <p className="form-error">{validationError || error}</p>
          )}

          <div className="dialog-actions">
            <button className="glass-secondary-button" type="button" onClick={onClose}>
              Cancel
            </button>
            <button className="glass-primary-button" type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save income"}
            </button>
          </div>
        </form>
      </motion.section>
    </motion.div>
  );
}

export default function Income() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Income | null>(null);
  const [mutationError, setMutationError] = useState("");

  const incomeQuery = useQuery({
    queryKey: ["income"],
    queryFn: getIncome,
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["income"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const createMutation = useMutation({
    mutationFn: createIncome,
    onSuccess: () => {
      refresh();
      setDialogOpen(false);
      setEditing(null);
      setMutationError("");
    },
    onError: (error) => setMutationError(error.message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: IncomePayload }) =>
      updateIncome(id, payload),
    onSuccess: () => {
      refresh();
      setDialogOpen(false);
      setEditing(null);
      setMutationError("");
    },
    onError: (error) => setMutationError(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteIncome,
    onSuccess: refresh,
  });

  const records = useMemo(
    () => incomeQuery.data ?? [],
    [incomeQuery.data]
  );
  const totalIncome = records.reduce((sum, item) => sum + item.amount_paise, 0);
  const currentMonth = todayLocal().slice(0, 7);

  const currentMonthIncome = records
    .filter((item) => item.received_date.startsWith(currentMonth))
    .reduce((sum, item) => sum + item.amount_paise, 0);

  const filteredRecords = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return records;
    return records.filter((item) =>
      item.source.toLowerCase().includes(term) ||
      item.description?.toLowerCase().includes(term),
    );
  }, [records, search]);

  const openCreate = () => {
    setEditing(null);
    setMutationError("");
    setDialogOpen(true);
  };

  const openEdit = (record: Income) => {
    setEditing(record);
    setMutationError("");
    setDialogOpen(true);
  };

  const saveIncome = (form: IncomeForm) => {
    try {
      const payload = toPayload(form);
      if (editing) {
        updateMutation.mutate({ id: editing.id, payload });
      } else {
        createMutation.mutate(payload);
      }
    } catch (error) {
      setMutationError(error instanceof Error ? error.message : "Invalid income.");
    }
  };

  const saving = createMutation.isPending || updateMutation.isPending;

  if (incomeQuery.isPending) {
    return <div className="glass-loading">Loading your income...</div>;
  }

  if (incomeQuery.isError) {
    return (
      <div className="glass-error">
        <h2>Couldn't load income</h2>
        <p>{incomeQuery.error.message}</p>
        <button className="glass-primary-button" onClick={() => void incomeQuery.refetch()}>
          Try again
        </button>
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
          <span className="page-kicker">MONEY IN</span>
          <h1>Income</h1>
          <p>Track every source of money coming into your account.</p>
        </div>
        <button className="glass-primary-button" onClick={openCreate}>
          <Plus size={17} /> Add income
        </button>
      </div>

      <section className="feature-stats">
        <motion.article className="glass-panel feature-stat" whileHover={{ y: -3 }}>
          <span className="stat-icon green"><Wallet size={18} /></span>
          <span className="stat-caption">Total recorded income</span>
          <strong>{formatINR(totalIncome)}</strong>
          <small>Across {records.length} receipts</small>
        </motion.article>
        <motion.article className="glass-panel feature-stat" whileHover={{ y: -3 }}>
          <span className="stat-icon blue"><CalendarDays size={18} /></span>
          <span className="stat-caption">Received this month</span>
          <strong>{formatINR(currentMonthIncome)}</strong>
          <small>{new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</small>
        </motion.article>
        <motion.article className="glass-panel feature-stat" whileHover={{ y: -3 }}>
          <span className="stat-icon violet"><TrendingUp size={18} /></span>
          <span className="stat-caption">Average receipt</span>
          <strong>{formatINR(records.length ? totalIncome / records.length : 0)}</strong>
          <small>Per recorded income entry</small>
        </motion.article>
      </section>

      <section className="glass-panel records-panel">
        <div className="records-toolbar">
          <div>
            <h2>Income history</h2>
            <p>{filteredRecords.length} matching receipts</p>
          </div>
          <label className="search-control">
            <Search size={16} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search income..."
            />
          </label>
        </div>

        {filteredRecords.length ? (
          <div className="expense-record-list">
            <AnimatePresence initial={false}>
              {filteredRecords.map((record) => (
                <motion.article
                  className="expense-record"
                  key={record.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.18 }}
                >
                  <div className="record-leading-icon income-record-icon">
                    <ArrowDownLeft size={18} />
                  </div>
                  <div className="record-main">
                    <strong>{record.source}</strong>
                    <span>{record.description || "Income received"}</span>
                  </div>
                  <div className="record-date">
                    <CalendarDays size={13} />
                    {formatDate(record.received_date)}
                  </div>
                  <strong className="record-amount income-amount">
                    +{formatINR(record.amount_paise)}
                  </strong>
                  <div className="record-actions">
                    <button className="glass-icon-button" onClick={() => openEdit(record)} aria-label="Edit income">
                      <Pencil size={15} />
                    </button>
                    <button
                      className="glass-icon-button danger"
                      onClick={() => {
                        if (window.confirm(`Delete income from "${record.source}"?`)) {
                          deleteMutation.mutate(record.id);
                        }
                      }}
                      aria-label="Delete income"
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
            <IndianRupee size={28} />
            <h3>{records.length ? "No matching income" : "No income recorded yet"}</h3>
            <p>
              {records.length
                ? "Try another search term."
                : "Add your salary, freelance payments or other receipts."}
            </p>
            {!records.length && (
              <button className="glass-primary-button" onClick={openCreate}>
                <Plus size={16} /> Add your first income
              </button>
            )}
          </div>
        )}
      </section>

      <AnimatePresence>
        {dialogOpen && (
          <IncomeDialog
            key={editing?.id ?? "new-income"}
            initial={editing ? {
              source: editing.source,
              amount: (editing.amount_paise / 100).toFixed(2),
              received_date: editing.received_date,
              description: editing.description ?? "",
            } : emptyForm()}
            saving={saving}
            error={mutationError}
            onClose={() => {
              if (!saving) {
                setDialogOpen(false);
                setEditing(null);
                setMutationError("");
              }
            }}
            onSave={saveIncome}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
