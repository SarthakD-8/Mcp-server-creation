import { useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Clock3,
  Database,
  Loader2,
  MessageSquareText,
  Sparkles,
  Terminal,
  Wallet,
} from "lucide-react";
import { askSqlLab, type SqlLabResponse } from "../services/sql-lab.service";
import { formatINR } from "../services/api";

const suggestions = [
  {
    icon: Wallet,
    title: "Financial overview",
    question: "Give me my financial overview this month",
  },
  {
    icon: BarChart3,
    title: "Category breakdown",
    question: "Where did I spend the most this month?",
  },
  {
    icon: Activity,
    title: "Monthly trends",
    question: "Show my monthly trends this year",
  },
  {
    icon: Database,
    title: "Budget status",
    question: "Show my budget status this month",
  },
];

const historyKey = "moneta-sql-lab-history";

interface HistoryItem {
  question: string;
  queryId: string;
  createdAt: string;
}

function formatCell(value: unknown, key: string): string {
  if (value === null || value === undefined) return "—";

  if (
    typeof value === "number" &&
    (key.includes("paise") || key.includes("amount"))
  ) {
    return formatINR(value);
  }

  if (typeof value === "number") {
    return new Intl.NumberFormat("en-IN").format(value);
  }

  return String(value);
}

const SQLLab: React.FC = () => {
  const [question, setQuestion] = useState("");
  const [response, setResponse] = useState<SqlLabResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [history, setHistory] = useState<HistoryItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(historyKey) ?? "[]") as HistoryItem[];
    } catch {
      return [];
    }
  });

  const submitQuestion = async (value = question) => {
    const trimmed = value.trim();
    if (!trimmed || loading) return;

    setQuestion(trimmed);
    setLoading(true);
    setError("");
    setResponse(null);

    try {
      const result = await askSqlLab(trimmed);
      setResponse(result);

      if (result.supported && result.intent) {
        const nextHistory = [
          {
            question: trimmed,
            queryId: result.intent.queryId,
            createdAt: new Date().toISOString(),
          },
          ...history.filter((item) => item.question !== trimmed),
        ].slice(0, 12);

        setHistory(nextHistory);
        localStorage.setItem(historyKey, JSON.stringify(nextHistory));
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while generating the report.",
      );
    } finally {
      setLoading(false);
    }
  };

  const result = response?.result;
  const columns = result?.rows?.length
    ? Object.keys(result.rows[0])
    : [];

  return (
    <div className="page-container sql-lab-page">
      <motion.section
        className="glass-panel sql-lab-hero"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        <div className="sql-lab-hero-copy">
          <span className="sql-lab-eyebrow">
            <Sparkles size={14} />
            MONETA INTELLIGENCE
          </span>

          <h1>Ask your finances anything.</h1>
          <p>
            Explore your income, expenses, categories, and budgets using
            natural-language financial questions.
          </p>
        </div>

        <div className="sql-lab-hero-icon">
          <Terminal size={30} />
        </div>
      </motion.section>

      <motion.section
        className="glass-panel sql-lab-composer"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.08, duration: 0.35 }}
      >
        <div className="sql-lab-section-heading">
          <div>
            <span className="sql-lab-eyebrow">QUERY WORKSPACE</span>
            <h2>What would you like to know?</h2>
          </div>
          <span className="sql-lab-secure-label">
            <Database size={13} />
            Approved reports only
          </span>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submitQuestion();
          }}
        >
          <div className="sql-lab-input-wrap">
            <MessageSquareText size={19} />
            <input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="e.g. Where did I spend the most last month?"
              maxLength={500}
              aria-label="Ask a financial question"
            />
            <span>{question.length}/500</span>
          </div>

          <button
            type="submit"
            className="sql-lab-submit"
            disabled={!question.trim() || loading}
          >
            {loading ? (
              <>
                <Loader2 size={17} className="sql-lab-spinner" />
                Analysing
              </>
            ) : (
              <>
                Run analysis
                <ArrowRight size={17} />
              </>
            )}
          </button>
        </form>

        <div className="sql-lab-suggestions">
          <span>TRY ASKING</span>
          <div>
            {suggestions.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  type="button"
                  key={item.title}
                  onClick={() => void submitQuestion(item.question)}
                  disabled={loading}
                >
                  <Icon size={14} />
                  {item.title}
                </button>
              );
            })}
          </div>
        </div>
      </motion.section>

      {error && (
        <motion.div
          className="glass-panel sql-lab-error"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {error}
        </motion.div>
      )}

      {response && !response.supported && (
        <motion.section
          className="glass-panel sql-lab-empty-result"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <MessageSquareText size={22} />
          <h3>That question isn't supported yet</h3>
          <p>{response.message}</p>
          <span>Try expenses, income, categories, trends, overview, or budgets.</span>
        </motion.section>
      )}

      {result && response?.intent && (
        <motion.section
          className="glass-panel sql-lab-results"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div className="sql-lab-result-header">
            <div>
              <span className="sql-lab-eyebrow">ANALYSIS RESULT</span>
              <h2>{response.intent.queryId.replaceAll("_", " ")}</h2>
              <p>{response.intent.explanation}</p>
            </div>
            <span className="sql-lab-row-count">
              {result.rowCount} {result.rowCount === 1 ? "row" : "rows"}
            </span>
          </div>

          <div className="sql-lab-result-meta">
            <span>
              <Clock3 size={14} />
              {result.period.replaceAll("_", " ")}
            </span>
            <span>
              <Database size={14} />
              Read-only report
            </span>
          </div>

          {result.rows.length === 0 ? (
            <div className="sql-lab-no-rows">
              No records were found for this period.
            </div>
          ) : (
            <div className="sql-lab-table-wrap">
              <table className="sql-lab-table">
                <thead>
                  <tr>
                    {columns.map((column) => (
                      <th key={column}>{column.replaceAll("_", " ")}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row, index) => (
                    <tr key={String(row.id ?? row.category_id ?? row.month ?? index)}>
                      {columns.map((column) => (
                        <td key={column}>{formatCell(row[column], column)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </motion.section>
      )}

      <motion.section
        className="glass-panel sql-lab-history"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.12, duration: 0.3 }}
      >
        <div className="sql-lab-section-heading">
          <div>
            <span className="sql-lab-eyebrow">RECENT ACTIVITY</span>
            <h2>Query history</h2>
          </div>
          <Clock3 size={18} />
        </div>

        {history.length === 0 ? (
          <p className="sql-lab-history-empty">
            Your completed queries will appear here.
          </p>
        ) : (
          <div className="sql-lab-history-list">
            {history.map((item, index) => (
              <button
                type="button"
                key={`${item.createdAt}-${index}`}
                onClick={() => void submitQuestion(item.question)}
                disabled={loading}
              >
                <span className="sql-lab-history-icon">
                  <Terminal size={16} />
                </span>
                <span className="sql-lab-history-copy">
                  <strong>{item.question}</strong>
                  <small>
                    {item.queryId.replaceAll("_", " ")} ·{" "}
                    {new Date(item.createdAt).toLocaleString("en-IN")}
                  </small>
                </span>
                <ArrowRight size={16} />
              </button>
            ))}
          </div>
        )}
      </motion.section>
    </div>
  );
};

export default SQLLab;