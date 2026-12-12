import type { FinanceDatabase } from "../storage/database";

export const HOME_VISUALIZATIONS = [
  { id: "activity", icon: "calendar-outline", group: "Spending", label: "Spending activity tiles", description: "See which days had more spending." },
  { id: "summary", icon: "swap-vertical-outline", group: "Income", label: "Income and expense summary", description: "See income, expenses, and their difference for the selected period." },
  { id: "balances", icon: "wallet-outline", group: "Accounts", label: "Where your money is", description: "See where your money is held across your accounts." },
  { id: "income-sources", icon: "cash-outline", group: "Income", label: "Income by source", description: "See where recorded income comes from and view its transactions." },
  { id: "categories", icon: "grid-outline", group: "Spending", label: "Spending by category chart", description: "Explore spending by category and view its transactions." },
  { id: "next-income", icon: "arrow-down-circle-outline", group: "Planning", label: "Next income", description: "See the next expected income date and amount, including overdue income." },
  { id: "upcoming-payments", icon: "receipt-outline", group: "Planning", label: "Upcoming payments", description: "See the next three unpaid bills, with overdue payments first." },
  { id: "debts", icon: "people-outline", group: "Planning", label: "Debt overview", description: "See money owed to you, money you owe, and repayment progress." },
  { id: "budgets", icon: "pie-chart-outline", group: "Planning", label: "Budget overview", description: "Track spending against your current budget limits." },
  { id: "daily-spending", icon: "bar-chart-outline", group: "Spending", label: "Daily spending bar chart", description: "Compare spending amounts by day." },
  { id: "trend", icon: "trending-up-outline", group: "Spending", label: "Spending pace", description: "Compare accumulated spending with the same days in the previous period." },
] as const;
export type HomeVisualization = (typeof HOME_VISUALIZATIONS)[number]["id"];
export const VISUALIZATION_PRESETS: { name: string; visuals: HomeVisualization[] }[] = [
  { name: 'Simple', visuals: ['summary', 'categories', 'balances'] },
  { name: 'Budget-focused', visuals: ['summary', 'categories', 'budgets', 'upcoming-payments', 'trend'] },
  { name: 'Debt-focused', visuals: ['summary', 'balances', 'debts', 'next-income', 'upcoming-payments'] },
];
export const DEFAULT_HOME_VISUALIZATIONS: HomeVisualization[] = [];
export function validateHomeVisualizations(
  value: unknown,
): HomeVisualization[] {
  if (
    !Array.isArray(value) ||
    new Set(value).size !== value.length ||
    value.some((id) => id !== "comparison" && !HOME_VISUALIZATIONS.some((option) => option.id === id))
  )
    throw new Error("Choose valid Home visualizations.");
  // Old backups and saved selections retain their summary when the duplicate is merged.
  const selected = value.map(id => id === "comparison" ? "summary" : id);
  return [...new Set(selected)] as HomeVisualization[];
}
// Arrays saved before custom ordering used the fixed dashboard layout.
export function legacyVisualizationOrder(value: unknown): HomeVisualization[] {
  const selected = validateHomeVisualizations(value);
  return (['activity', 'summary', 'balances', 'debts', 'income-sources', 'categories', 'daily-spending', 'trend', 'next-income', 'upcoming-payments', 'budgets'] as HomeVisualization[]).filter(id => selected.includes(id));
}
export function encodeHomeVisualizations(selected: readonly HomeVisualization[]): string {
  return JSON.stringify({ version: 1, visuals: validateHomeVisualizations(selected) });
}
export function readHomeVisualizations(value?: string): HomeVisualization[] {
  try {
    if (value === undefined) return [...DEFAULT_HOME_VISUALIZATIONS];
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) return legacyVisualizationOrder(parsed);
    if (parsed && typeof parsed === 'object' && 'version' in parsed && parsed.version === 1 && 'visuals' in parsed) return validateHomeVisualizations(parsed.visuals);
    return [...DEFAULT_HOME_VISUALIZATIONS];
  } catch {
    return [...DEFAULT_HOME_VISUALIZATIONS];
  }
}

export async function loadHomeVisualizations(
  db: FinanceDatabase,
): Promise<HomeVisualization[]> {
  const saved = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM preferences WHERE key = 'homeVisualizations'",
  );
  return readHomeVisualizations(saved?.value);
}
export async function saveHomeVisualizations(
  db: FinanceDatabase,
  selected: readonly HomeVisualization[],
): Promise<void> {
  const value = encodeHomeVisualizations(selected);
  await db.runAsync(
    "INSERT INTO preferences(key, value) VALUES ('homeVisualizations', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    value,
  );
}
