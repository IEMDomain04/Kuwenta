export const TIP_COPY = {
  transfer: 'Move money between your accounts without counting it as income or spending. An external source or destination changes just one account.',
  budgets: 'A budget is a spending limit, not money removed from your account. Choose all spending or a category, then a daily, weekly, monthly, or custom date limit.',
  goals: 'Link a savings account to a goal to track its balance against your target. Adding money uses a transfer.',
  quick: 'Type what happened, such as "Meals 120 from Cash". Review the amount, category, and account before saving.',
} as const;
export type TipId = keyof typeof TIP_COPY;
export const GETTING_STARTED_STEPS = ['activity', 'income', 'budget', 'payment', 'goal'] as const;
export type GettingStartedStep = typeof GETTING_STARTED_STEPS[number];
export type GettingStartedProgress = { dismissed: boolean; skipped: GettingStartedStep[]; balanceReviewed?: boolean };
export type Guidance = { version: 1; seenTips: TipId[]; reminderOfferSeen: boolean; gettingStarted?: GettingStartedProgress };
export function nextGettingStarted(data: { transactions: readonly { type: string }[]; budgets: readonly unknown[]; paymentsDue: readonly unknown[]; goals: readonly unknown[] }, progress?: GettingStartedProgress): GettingStartedStep | undefined {
  if (progress?.dismissed) return undefined;
  const complete = { activity: data.transactions.length > 0, income: data.transactions.some(row => row.type === 'INCOME'), budget: data.budgets.length > 0, payment: data.paymentsDue.length > 0, goal: data.goals.length > 0 };
  return GETTING_STARTED_STEPS.find(id => !complete[id] && !progress?.skipped.includes(id));
}
export const GUIDANCE_KEY = 'kuwenta.guidance';
export function readGuidance(value: unknown): Guidance {
  const state = value as Partial<Guidance> | null;
  if (state?.version !== 1) return { version: 1, seenTips: [], reminderOfferSeen: false };
  return { version: 1, seenTips: Array.isArray(state?.seenTips) ? [...new Set(state.seenTips.filter(id => Object.hasOwn(TIP_COPY, id)))] : [], reminderOfferSeen: state?.reminderOfferSeen === true, ...(state.gettingStarted ? { gettingStarted: { dismissed: state.gettingStarted.dismissed === true, ...(typeof state.gettingStarted.balanceReviewed === 'boolean' ? { balanceReviewed: state.gettingStarted.balanceReviewed } : {}), skipped: Array.isArray(state.gettingStarted.skipped) ? GETTING_STARTED_STEPS.filter(id => state.gettingStarted!.skipped.includes(id)) : [] } } : {}) };
}
export function loadGuidance(): Guidance {
  try { return readGuidance(JSON.parse(localStorage.getItem(GUIDANCE_KEY) || 'null')); } catch { return readGuidance(null); }
}
export function saveGuidance(value: Guidance) { localStorage.setItem(GUIDANCE_KEY, JSON.stringify(readGuidance(value))); }
