
import { describe, expect, it, vi } from "vitest";
import {
  executeSqlLabQuery,
  parseSqlLabQuestion,
  type SqlLabIntent,
} from "./sql-engine";

const fixedNow = new Date("2026-12-10T12:00:00.000Z");

describe("parseSqlLabQuestion", () => {
  it("parses a financial overview question", () => {
    const result = parseSqlLabQuestion(
      "Show my financial overview this month",
      fixedNow,
    );

    expect(result?.queryId).toBe("financial_overview");
    expect(result?.parameters).toEqual({
      startDate: "2026-12-01",
      endDate: "2026-12-10",
    });
  });

  it("parses an expense list question", () => {
    const result = parseSqlLabQuestion(
      "Show my latest 10 expenses",
      fixedNow,
    );

    expect(result?.queryId).toBe("expense_list");
    expect(result?.parameters.limit).toBe(10);
  });

  it("parses category breakdown questions", () => {
    const result = parseSqlLabQuestion(
      "Show my category breakdown",
      fixedNow,
    );

    expect(result?.queryId).toBe("category_breakdown");
  });

  it("parses income questions", () => {
    const result = parseSqlLabQuestion(
      "Summarize my income",
      fixedNow,
    );

    expect(result?.queryId).toBe("income_summary");
  });

  it("parses budget questions", () => {
    const result = parseSqlLabQuestion(
      "Show my budget status",
      fixedNow,
    );

    expect(result?.queryId).toBe("budget_status");
    expect(result?.parameters).toEqual({ month: "2026-12" });
  });

  it("parses this week starting Monday", () => {
    const result = parseSqlLabQuestion(
      "Show my expenses this week",
      fixedNow,
    );

    expect(result?.queryId).toBe("expense_list");
    expect(result?.period).toBe("this_week");
    expect(result?.parameters.startDate).toBe("2026-12-07");
    expect(result?.parameters.endDate).toBe("2026-12-10");
  });

  it("returns null for unsupported questions", () => {
    expect(
      parseSqlLabQuestion("What is the weather today?", fixedNow),
    ).toBeNull();
  });

  it("returns null for empty or excessively long questions", () => {
    expect(parseSqlLabQuestion("   ", fixedNow)).toBeNull();
    expect(parseSqlLabQuestion("a".repeat(501), fixedNow)).toBeNull();
  });

  it("clamps requested expense limits to the approved range", () => {
    const tooLarge = parseSqlLabQuestion(
      "Show latest 500 expenses",
      fixedNow,
    );

    const tooSmall = parseSqlLabQuestion(
      "Show latest 0 expenses",
      fixedNow,
    );

    expect(tooLarge?.parameters.limit).toBe(100);
    expect(tooSmall?.parameters.limit).toBe(1);
  });
});

describe("executeSqlLabQuery validation", () => {
  const createIntent = (
    overrides: Partial<SqlLabIntent> = {},
  ): SqlLabIntent => ({
    queryId: "expense_list",
    parameters: {
      startDate: "2026-12-01",
      endDate: "2026-12-10",
      limit: 50,
    },
    period: "this_month",
    explanation: "Test query",
    ...overrides,
  });

  const unusedDb = {} as never;

  it("rejects missing parameters", async () => {
    const intent = createIntent({
      parameters: {
        startDate: "2026-12-01",
        endDate: "2026-12-10",
      },
    });

    await expect(
      executeSqlLabQuery(unusedDb, intent),
    ).rejects.toThrow("Invalid query parameters.");
  });

  it("rejects unexpected parameters", async () => {
    const intent = createIntent({
      parameters: {
        startDate: "2026-12-01",
        endDate: "2026-12-10",
        limit: 50,
        unexpected: "value",
      },
    });

    await expect(
      executeSqlLabQuery(unusedDb, intent),
    ).rejects.toThrow("Invalid query parameters.");
  });

  it("rejects invalid calendar dates", async () => {
    const intent = createIntent({
      parameters: {
        startDate: "2026-02-30",
        endDate: "2026-12-10",
        limit: 50,
      },
    });

    await expect(
      executeSqlLabQuery(unusedDb, intent),
    ).rejects.toThrow("Invalid date range.");
  });

  it("rejects reversed date ranges", async () => {
    const intent = createIntent({
      parameters: {
        startDate: "2026-12-10",
        endDate: "2026-12-01",
        limit: 50,
      },
    });

    await expect(
      executeSqlLabQuery(unusedDb, intent),
    ).rejects.toThrow("Invalid date range.");
  });

  it("rejects date ranges longer than 731 calendar days", async () => {
    const intent = createIntent({
      parameters: {
        startDate: "2024-01-01",
        endDate: "2026-01-02",
        limit: 50,
      },
    });

    await expect(
      executeSqlLabQuery(unusedDb, intent),
    ).rejects.toThrow("Date range exceeds 731 days.");
  });

  it("rejects expense limits outside 1 to 100", async () => {
    const intent = createIntent({
      parameters: {
        startDate: "2026-12-01",
        endDate: "2026-12-10",
        limit: 101,
      },
    });

    await expect(
      executeSqlLabQuery(unusedDb, intent),
    ).rejects.toThrow("Invalid result limit.");
  });

  it("rejects invalid budget months", async () => {
    const intent = createIntent({
      queryId: "budget_status",
      parameters: { month: "2026-13" },
    });

    await expect(
      executeSqlLabQuery(unusedDb, intent),
    ).rejects.toThrow("Invalid month.");
  });
});

describe("executeSqlLabQuery execution", () => {
  it("binds parameters and caps returned rows", async () => {
    const rows = Array.from({ length: 150 }, (_, index) => ({
      id: `expense-${index}`,
    }));

    const all = vi.fn().mockResolvedValue({ results: rows });
    const bind = vi.fn().mockReturnValue({ all });
    const prepare = vi.fn().mockReturnValue({ bind });

    const db = { prepare } as never;

    const result = await executeSqlLabQuery(db, {
      queryId: "expense_list",
      parameters: {
        startDate: "2026-12-01",
        endDate: "2026-12-10",
        limit: 100,
      },
      period: "this_month",
      explanation: "Test expense query",
    });

    expect(prepare).toHaveBeenCalledTimes(1);
    expect(bind).toHaveBeenCalledWith(
      "2026-12-01",
      "2026-12-10",
      100,
    );
    expect(result.rowCount).toBe(100);
    expect(result.rows).toHaveLength(100);
    expect(result.currency).toBe("INR");
    expect(result.moneyUnit).toBe("paise");
  });
});
