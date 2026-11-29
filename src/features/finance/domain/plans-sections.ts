export const PLANS_SECTIONS = [
  { id: 'budgets', label: 'Budgets', icon: 'pie-chart-outline' },
  { id: 'savings', label: 'Savings & goals', icon: 'flag-outline' },
  { id: 'income', label: 'Scheduled income', icon: 'cash-outline' },
  { id: 'payments', label: 'Payments due', icon: 'calendar-outline' },
  { id: 'debts', label: 'Debts', icon: 'people-outline' },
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
