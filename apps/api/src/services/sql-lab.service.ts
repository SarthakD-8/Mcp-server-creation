import {
  executeSqlLabQuery,
  parseSqlLabQuestion,
} from "@expense/shared";

export async function askSqlLab(
  db: D1Database,
  question: string,
) {
  const intent = parseSqlLabQuestion(question);

  if (!intent) {
    return {
      supported: false as const,
      message: "I couldn't map that question to a supported financial report.",
      supportedTopics: [
        "expenses",
        "income",
        "category breakdown",
        "financial overview",
        "monthly trends",
        "budget status",
      ],
    };
  }

  const result = await executeSqlLabQuery(db, intent);

  return {
    supported: true as const,
    intent: {
      queryId: intent.queryId,
      period: intent.period,
      explanation: intent.explanation,
    },
    result,
  };
}