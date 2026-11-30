export const PLANS_SECTIONS = [
  { id: 'budgets', label: 'Budgets', icon: 'pie-chart-outline', color: 'budget' },
  { id: 'savings', label: 'Savings & goals', icon: 'flag-outline', color: 'savings' },
  { id: 'income', label: 'Scheduled income', icon: 'cash-outline', color: 'expectedIncome' },
  { id: 'payments', label: 'Payments due', icon: 'calendar-outline', color: 'paymentsDue' },
  { id: 'debts', label: 'Debts', icon: 'people-outline', color: 'accentPressed' },
] as const;
export type PlansSection = typeof PLANS_SECTIONS[number]['id'];
export const PLANS_SECTION_KEY = 'kuwenta.plansSection';
export function plansSectionFromRoute(value: unknown): PlansSection | undefined {
  if (value === 'goals') return 'savings';
  if (value === 'scheduled-income') return 'income';
  if (value === 'payments-due') return 'payments';
  return PLANS_SECTIONS.find(section => section.id === value)?.id;
}
export function readPlansSection(value: unknown): PlansSection {
  return plansSectionFromRoute(value) ?? 'budgets';
}
