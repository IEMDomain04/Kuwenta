const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cash, record } = require('./fixtures.cjs');
const { monthlyRecap, defaultRecapMonth, shareableRecap, DEFAULT_RECAP_SHARE_OPTIONS, recapMonths, monthlyRecapInsights } = require('../../.expo/finance-tests/reporting/monthly-recap.js');
const { exchangeDraft, exchangeRecords } = require('../../.expo/finance-tests/domain/exchanges.js');
const bank = { ...cash, id: 'bank', name: 'Private bank', purpose: 'savings', includedInAvailable: false, openingBalance: 0 };
const stamp = '2026-10-01T04:00:00.000Z';
function recap(rows = [], goals = [], debts = [], payments = [], month = '2026-10', today = '2026-12-01') {
  return monthlyRecap([cash, bank], rows, goals, debts, payments, month, today);
}
function exchange(id, kind, paid, received) {
  return exchangeRecords(id, exchangeDraft('cash', { kind, paid, received, receivedAccountId: 'bank', extraAccountId: paid > received ? 'cash' : 'bank', earningsConfirmed: true }, '2026-10-20', '12:00:00'), stamp);
}
test('recap defaults to the last completed month, including year boundaries', () => {
  assert.equal(defaultRecapMonth('2026-12-01'), '2026-11');
  assert.equal(defaultRecapMonth('2026-01-01'), '2025-12');
  assert.equal(defaultRecapMonth('1900-01-01'), '1900-01');
  assert.throws(() => defaultRecapMonth('2026-02-30'));
});
test('income, spending and top category are exact and exclude transfers and external movements', () => {
  const rows = [record({ id: 'income', type: 'INCOME', category: 'Salary', amount: 500001 }),
    record({ id: 'one', category: 'Meals', amount: 9500 }), record({ id: 'two', category: 'Meals', amount: 2500 }),
    record({ id: 'fee', category: 'Fees', amount: 4000 }),
    record({ id: 'transfer', type: 'TRANSFER', category: 'Transfer', amount: 10000, destinationAccountId: 'bank' }),
    record({ id: 'external', type: 'EXTERNAL', category: 'External transfer', externalName: 'Private source', amount: 10000, adjustmentDirection: 'increase' }),
    record({ id: 'previous', transactionDate: '2026-09-30', amount: 2000 }), record({ id: 'future', transactionDate: '2026-11-01', amount: 3000 })];
  const copy = JSON.stringify(rows);
  const result = recap(rows);
  assert.equal(result.income, 500001); assert.equal(result.expenses, 16000); assert.equal(result.difference, 484001);
  assert.deepEqual(result.topCategory, { category: 'Meals', amount: 12000 }); assert.equal(result.fees, 4000);
  assert.equal(result.start, '2026-10-01'); assert.equal(result.end, '2026-10-31');
  assert.equal(JSON.stringify(rows), copy);
});
test('cash exchange principal is excluded and only fees or earnings affect totals', () => {
  const result = recap([...exchange('fee', 'E-bank Cash-in', 204000, 200000), ...exchange('earning', 'Service sale', 9500, 10000), ...exchange('loss', 'Service sale', 10000, 9500)]);
  assert.equal(result.income, 500); assert.equal(result.expenses, 4500); assert.equal(result.fees, 4000);
});
test('current month is labelled and excludes future dates, with leap month boundaries correct', () => {
  const rows = [record({ amount: 1234, transactionDate: '2026-12-01' }), record({ id: 'tomorrow', amount: 8888, transactionDate: '2026-12-02' })];
  const result = recap(rows, [], [], [], '2026-12', '2026-12-01');
  assert.equal(result.periodLabel, 'Month so far'); assert.equal(result.end, '2026-12-01'); assert.equal(result.expenses, 1234);
  assert.equal(recap([], [], [], [], '2024-02').end, '2024-02-29');
  assert.throws(() => recap([], [], [], [], '2027-01'));
});
test('goal balances stop at month end and omit goals created later', () => {
  const goal = { id: 'goal', name: 'Private goal', accountId: 'bank', targetAmount: 100000, createdAt: stamp, updatedAt: stamp };
  const result = recap([record({ accountId: 'bank', type: 'INCOME', category: 'Salary', amount: 20000 }), record({ id: 'future', accountId: 'bank', type: 'INCOME', category: 'Salary', amount: 80000, transactionDate: '2026-11-01' })], [goal, { ...goal, id: 'later', createdAt: '2026-11-01T00:00:00Z' }]);
  assert.equal(result.goals.length, 1); assert.equal(result.goals[0].balance, 20000); assert.equal(result.goals[0].remaining, 80000);
  assert.equal(result.goals[0].achieved, false);
});
test('debt repayments are separated by direction and do not become ordinary income or spending', () => {
  const debts = ['owe', 'owed'].map(kind => ({ id: kind, name: 'Private person', kind, amount: 50000, transactionDate: '2026-09-01', transactionTime: '12:00:00', createdAt: stamp, updatedAt: stamp }));
  const payments = [{ id: 'repay', debtId: 'owe', accountId: 'cash', amount: 12000, transactionDate: '2026-10-04' },
    { id: 'returned', debtId: 'owed', accountId: 'cash', amount: 15000, transactionDate: '2026-10-05' },
    { id: 'later', debtId: 'owed', accountId: 'cash', amount: 3000, transactionDate: '2026-11-01' }];
  const result = recap([], [], debts, payments);
  assert.equal(result.repaid, 12000); assert.equal(result.receivedBack, 15000);
  assert.equal(result.income, 0); assert.equal(result.expenses, 0);
  assert.throws(() => recap([], [], debts, [{ ...payments[0], amount: Number.MAX_SAFE_INTEGER }, payments[0]]), /supported range/);
});
test('sharing shows amounts by default, supports masking and excludes private details', () => {
  const result = recap([record({ notes: 'PRIVATE NOTE', amount: 9876, category: 'Meals' })]);
  result.goals = [{ name: 'PRIVATE GOAL' }]; result.accountName = 'PRIVATE BANK'; result.personName = 'PRIVATE PERSON';
  const visible = shareableRecap(result, DEFAULT_RECAP_SHARE_OPTIONS);
  assert.equal(visible.expenses, '\u20b198.76');
  const shared = shareableRecap(result, { ...DEFAULT_RECAP_SHARE_OPTIONS, amounts: false });
  assert.equal(shared.expenses, '\u2022\u2022\u2022\u2022'); assert.equal(shared.income, '\u2022\u2022\u2022\u2022');
  assert.deepEqual(shared.spendingCategories, []); assert.deepEqual(shared.incomeSources, []);
  assert.ok(!JSON.stringify(shared).includes('PRIVATE')); assert.ok(!JSON.stringify(shared).includes('9876'));
  const optedIn = shareableRecap(result, { income: false, expenses: true, amounts: true, category: true });
  assert.equal(optedIn.income, undefined); assert.equal(optedIn.expenses, '\u20b198.76');
  assert.deepEqual(optedIn.spendingCategories, [{ label: 'Meals', amount: '\u20b198.76' }]);
  assert.equal(Object.keys(optedIn).length, 7); assert.equal(optedIn.counts, undefined);
});
test('an empty month has a truthful empty state rather than a made-up largest category', () => {
  const result = recap(); assert.equal(result.hasActivity, false); assert.equal(result.topCategory, null);
  assert.deepEqual(shareableRecap(result, { ...DEFAULT_RECAP_SHARE_OPTIONS, category: true }).spendingCategories, []);
});


test('recap counts recorded income and expenses without counting transfer principals twice', () => {
  const result = recap([
    ...exchange('fee', 'E-bank Cash-in', 204000, 200000),
    ...exchange('earning', 'Service sale', 9500, 10000),
    ...exchange('equal', 'E-bank Cash-out', 10000, 10000),
    record({ id: 'meals', category: 'Meals', amount: 100 }),
    record({ id: 'meals2', category: 'Meals', amount: 200 }),
    record({ id: 'lastmonth', transactionDate: '2026-09-30' }),
  ]);
  assert.equal(result.incomeCount, 1); assert.equal(result.expenseCount, 3);
  assert.equal(result.categoryCount, 2);
  assert.deepEqual(result.topCategories, [{ category: 'Fees', amount: 4000 }, { category: 'Meals', amount: 300 }]);
  const shared = shareableRecap(result, { ...DEFAULT_RECAP_SHARE_OPTIONS, counts: true, income: false, amounts: false });
  assert.equal(shared.counts.income, undefined);
  assert.equal(shared.counts.expenses, 3); assert.equal(shared.counts.categories, 2);
  assert.equal(shared.expenses, '\u2022\u2022\u2022\u2022');
});

test('category highlights are limited without changing the number of categories or total spending', () => {
  const result = recap(['Meals', 'Transport', 'Drinks', 'Bills', 'Fees'].map((category, i) => record({ id: 'category-' + i, category, amount: (i + 1) * 100 })));
  assert.equal(result.topCategories.length, 3); assert.equal(result.categoryCount, 5);
  assert.equal(result.topCategories[0].category, 'Fees'); assert.equal(result.expenses, 1500);
  assert.equal(result.expenseCount, 5);
});


test('income sources merge retired labels, rank exact amounts and never include future income or transfers', () => {
  const rows = [
    record({ id: 'gift', type: 'INCOME', category: 'Gift', amount: 30000 }),
    record({ id: 'gifts', type: 'INCOME', category: 'Gifts', amount: 30000 }),
    record({ id: 'salary', type: 'INCOME', category: 'Salary', amount: 100001 }),
    record({ id: 'allowance', type: 'INCOME', category: 'Allowance', amount: 20000 }),
    record({ id: 'interest', type: 'INCOME', category: 'Savings Interest', amount: 500 }),
    ...exchange('move', 'E-bank Cash-in', 10000, 10000),
    record({ id: 'future', type: 'INCOME', category: 'Business', amount: 900000, transactionDate: '2026-11-01' }),
  ];
  const result = recap(rows);
  assert.deepEqual(result.topIncomeSources, [{ category: 'Salary', amount: 100001 }, { category: 'Gifts', amount: 60000 }, { category: 'Allowance', amount: 20000 }]);
  assert.equal(result.income, 180501); assert.equal(result.incomeCount, 5);
  const masked = shareableRecap(result, { ...DEFAULT_RECAP_SHARE_OPTIONS, incomeSources: true, amounts: false });
  assert.equal(masked.incomeSources.length, 3); assert.ok(masked.incomeSources.every(row => row.amount === '\u2022\u2022\u2022\u2022'));
  assert.deepEqual(masked.spendingCategories, []);
  const visible = shareableRecap(result, { ...DEFAULT_RECAP_SHARE_OPTIONS, incomeSources: true, amounts: true });
  assert.equal(visible.incomeSources[0].amount, '\u20b11,000.01');
});

test('recap availability excludes empty, future and transfer-only months and defaults to a month with data', () => {
  const today = '2026-12-01';
  assert.deepEqual(recapMonths([], [], today), []);
  const equal = exchange('move', 'E-bank Cash-in', 10000, 10000);
  assert.deepEqual(recapMonths(equal, [], today), []); assert.equal(recap(equal).hasActivity, false);
  const rows = [record({ transactionDate: '2026-10-09' }), record({ id: 'now', type: 'INCOME', category: 'Salary', transactionDate: today }), record({ id: 'future', transactionDate: '2026-12-02' })];
  const months = recapMonths(rows, [{ transactionDate: '2026-09-01' }], today);
  assert.deepEqual(months, ['2026-10', '2026-09']);
  assert.equal(defaultRecapMonth(today, months), '2026-10');
  assert.equal(defaultRecapMonth(today, ['2026-12']), '2026-11');
  assert.deepEqual(recapMonths([rows[2]], [], today), []);
});

test('recap insights explain actual income and spending without counting fees twice or suggesting purchases', () => {
  const result = recap([record({ type: 'INCOME', category: 'Salary', amount: 10000 }), record({ id: 'meals', category: 'Meals', amount: 3000 }), record({ id: 'fees', category: 'Fees', amount: 1000 })]);
  const insights = monthlyRecapInsights(result);
  assert.ok(insights.some(row => row.kind === 'income' && /Salary/.test(row.title) && /100%/.test(row.detail)));
  assert.ok(insights.some(row => row.kind === 'spending' && /Meals/.test(row.title) && /75%/.test(row.detail)));
  assert.ok(insights.some(row => /fees/.test(row.detail) && /already included/.test(row.detail)));
  assert.deepEqual(monthlyRecapInsights(recap()), []);
});


test('a partial first month becomes available on the first of the next month without daily entries', () => {
 const rows=[record({id:'first',transactionDate:'2026-12-20',amount:9500}),record({id:'last',transactionDate:'2026-12-28',amount:500})];
 assert.deepEqual(recapMonths(rows,[],'2026-12-20'),[]);
 assert.deepEqual(recapMonths(rows,[],'2026-12-31'),[]);
 assert.deepEqual(recapMonths(rows,[],'2027-01-01'),['2026-12']);
 assert.equal(defaultRecapMonth('2027-01-01',recapMonths(rows,[],'2027-01-01')),'2026-12');
 const result=recap(rows,[],[],[],'2026-12','2027-01-01');
 assert.equal(result.recordedFrom,'2026-12-20');
 assert.equal(result.end,'2026-12-31');
 assert.equal(result.expenses,10000);
 const withEarlierRecord=recap([record({id:'earlier',transactionDate:'2026-11-15'}),...rows],[],[],[],'2026-12','2027-01-01');
 assert.equal(withEarlierRecord.recordedFrom,'2026-12-01');
 assert.deepEqual(recapMonths([],[{transactionDate:'2026-12-20'}],'2026-12-31'),[]);
 assert.deepEqual(recapMonths([],[{transactionDate:'2026-12-20'}],'2027-01-01'),['2026-12']);
});
