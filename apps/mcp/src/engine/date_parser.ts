export interface DateRange {
  startDate: string;
  endDate: string;
}

export interface ParsedDateRange {
  range: DateRange;
  period:
    | "today"
    | "yesterday"
    | "this_week"
    | "last_7_days"
    | "last_30_days"
    | "this_month"
    | "last_month"
    | "this_year"
    | "explicit_month"
    | "default_month";
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function startOfMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function endOfMonth(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  );
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function getMonday(date: Date): Date {
  const result = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );

  const day = result.getUTCDay();
  const daysSinceMonday = (day + 6) % 7;

  result.setUTCDate(result.getUTCDate() - daysSinceMonday);
  return result;
}

function createResult(
  start: Date,
  end: Date,
  period: ParsedDateRange["period"],
): ParsedDateRange {
  return {
    range: {
      startDate: toIsoDate(start),
      endDate: toIsoDate(end),
    },
    period,
  };
}

export function parseDateRange(
  input: string,
  now: Date = new Date(),
): ParsedDateRange {
  const query = input.toLowerCase();
  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );

  if (/\btoday\b/.test(query)) {
    return createResult(today, today, "today");
  }

  if (/\byesterday\b/.test(query)) {
    const yesterday = addDays(today, -1);
    return createResult(yesterday, yesterday, "yesterday");
  }

  if (/\blast\s+7\s+days?\b/.test(query) || /\bpast\s+week\b/.test(query)) {
    return createResult(addDays(today, -6), today, "last_7_days");
  }

  if (/\blast\s+30\s+days?\b/.test(query) || /\bpast\s+30\s+days?\b/.test(query)) {
    return createResult(addDays(today, -29), today, "last_30_days");
  }

  if (/\bthis\s+week\b/.test(query)) {
    return createResult(getMonday(today), today, "this_week");
  }

  if (/\bthis\s+month\b/.test(query)) {
    return createResult(startOfMonth(today), today, "this_month");
  }

  if (/\blast\s+month\b/.test(query)) {
    const previousMonth = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1),
    );

    return createResult(
      startOfMonth(previousMonth),
      endOfMonth(previousMonth),
      "last_month",
    );
  }

  if (/\bthis\s+year\b/.test(query)) {
    const start = new Date(Date.UTC(today.getUTCFullYear(), 0, 1));
    return createResult(start, today, "this_year");
  }

  const explicitMonth = query.match(/\b(20\d{2})-(0[1-9]|1[0-2])\b/);

  if (explicitMonth) {
    const year = Number(explicitMonth[1]);
    const month = Number(explicitMonth[2]) - 1;
    const selectedMonth = new Date(Date.UTC(year, month, 1));

    return createResult(
      startOfMonth(selectedMonth),
      endOfMonth(selectedMonth),
      "explicit_month",
    );
  }

  return createResult(startOfMonth(today), today, "default_month");
}