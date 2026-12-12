const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseQuickEntry } = require('../../.expo/finance-tests/domain/quick-entry.js');
const { cash } = require('./fixtures.cjs');
const now = new Date('2026-10-10T16:30:25.000Z');
const bank = { ...cash, id: 'bank', name: 'Bank 2' };
const parse = (text, accounts = [cash, bank], context, last) => parseQuickEntry(text, accounts, now, context, last);

test('Quick Entry prepares review drafts with exact amounts and documented English/Filipino categories', () => {
  assert.deepEqual(parse('Lunch 120').draft, { type: 'EXPENSE', accountId: 'cash', amount: 12000, category: 'Meals', transactionDate: '2026-10-11', transactionTime: '00:30:25', notes: 'Lunch' });
  assert.equal(parse('Salary 25,000').draft.type, 'INCOME');
  assert.equal(parse('Salary 25,000').draft.amount, 2500000);
  assert.equal(parse('Sahod 1000').draft.category, 'Salary');
  assert.equal(parse('Pamasahe 30 kahapon').draft.category, 'Transport');
  assert.equal(parse('Groceries 1,500.50 from Cash').draft.amount, 150050);
  assert.equal(parse('Kape 0.50').draft.amount, 50);
  assert.equal(parse('Lunch PHP120').draft.amount, 12000);
});

test('Quick Entry uses exact active accounts, context and eligible last used accounts', () => {
  assert.equal(parse('Lunch 120 from Bank 2').draft.accountId, 'bank');
  assert.equal(parse('Lunch 120', undefined, 'bank', 'cash').draft.accountId, 'bank');
  assert.equal(parse('Lunch 120', undefined, undefined, 'bank').draft.accountId, 'bank');
  assert.equal(parse('Lunch 120', [cash, { ...bank, archived: true }], undefined, 'bank').draft.accountId, 'cash');
  assert.throws(() => parse('Lunch 120 from missing'));
  assert.throws(() => parse('Lunch 120 from Bank 2', [cash, { ...bank, archived: true }]));
  assert.throws(() => parse('Lunch 120 from Cash', [cash, { ...cash, id: 'duplicate' }]));
  assert.throws(() => parse('Lunch 120', []));
});

test('relative dates follow Philippine midnight and cross month/year correctly', () => {
  assert.equal(parse('Lunch 120 yesterday').draft.transactionDate, '2026-10-10');
  const draft = parseQuickEntry('Lunch 120 kahapon', [cash], new Date('2026-12-31T16:01:00Z')).draft;
  assert.equal(draft.transactionDate, '2026-12-31');
  assert.equal(draft.transactionTime, '00:01:00');
  assert.equal(parse('Lunch 120 ngayon').draft.transactionDate, '2026-10-11');
});

test('missing, ambiguous, invalid and unsupported phrases never become saveable guesses', () => {
  for (const phrase of ['', 'Lunch', 'Lunch -120', 'Lunch 0', 'Lunch .50', 'Lunch abc120', 'Lunch 1,00', 'Lunch 1.234', 'Salary 30m', 'Lunch 120 dinner 50', 'Lunch 120 yesterday today', 'Salary lunch 500', 'Lunch taxi 120', 'Transfer 120', 'Lunch 120 tomorrow', 'Lunch 120 last week', 'Lunch 120 monday', 'Lunch $120', 'Lunch 120; coffee', 'Lunch 90071992547409.92']) assert.throws(() => parse(phrase), phrase);
  assert.throws(() => parse('a'.repeat(251)));
  const unclear = parse('Something 120');
  assert.equal(unclear.draft.category, 'Other');
  assert.match(unclear.warnings[0], /Choose a category/);
});

test('parsing is pure and never changes account records', () => {
  const accounts = Object.freeze([Object.freeze({ ...cash })]);
  const before = JSON.stringify(accounts);
  parse('Lunch 120', accounts);
  assert.equal(JSON.stringify(accounts), before);
});


test('load phrases create Mobile Load expenses in the specified active account', () => {
 for (const phrase of ['Mobile load 100 from Cash', 'Bought load 100 using Bank 2', 'Prepaid airtime 100', 'Nagpaload 100']) {
  const result = parse(phrase).draft;
  assert.equal(result.type, 'EXPENSE'); assert.equal(result.amount, 10000);
  assert.equal(result.category, 'Mobile Load');
 }
 assert.equal(parse('Bought load 50 using Bank 2').draft.accountId, 'bank');
});
test('cash in and cash out are transfers, never income or expenses', () => {
 const incoming = parse('Cash in 500 from Cash to Bank 2').draft;
 assert.equal(incoming.type, 'TRANSFER'); assert.equal(incoming.category, 'Transfer');
 assert.equal(incoming.accountId, 'cash'); assert.equal(incoming.destinationAccountId, 'bank');
 assert.equal(incoming.amount, 50000);
 const outgoing = parse('Cash out 300 kahapon from Bank 2 to Cash').draft;
 assert.equal(outgoing.accountId, 'bank'); assert.equal(outgoing.destinationAccountId, 'cash');
 assert.equal(outgoing.transactionDate, '2026-10-10');
 assert.equal(parse('Transfer 200 from Cash to Bank 2').draft.type, 'TRANSFER');
 assert.equal(parse('Cash-in 500 from Cash to Bank 2').draft.type, 'TRANSFER');
});
test('incomplete, invalid or external transfers require clarification instead of guessing', () => {
 for (const phrase of ['Cash in 500 to Bank 2', 'Cash out 300', 'Cash in 500 from Cash', 'Cash in 500 from Cash to Cash', 'Cash in 500 from Cash to Unknown', 'Cash in -500 from Cash to Bank 2', 'Cash in 500 and 200 from Cash to Bank 2', 'Cash in 500 from External to Cash']) assert.throws(() => parse(phrase), phrase);
 assert.throws(() => parse('Cash in 500 from Cash to Bank 2', [cash, { ...bank, archived: true }]));
 assert.throws(() => parse('Cash in 500 from Cash to Bank 2', [cash, bank, { ...bank, id: 'duplicate' }]));
 const frozen = Object.freeze([Object.freeze({ ...cash }), Object.freeze({ ...bank })]);
 const before = JSON.stringify(frozen); parse('Cash in 500 from Cash to Bank 2', frozen); assert.equal(JSON.stringify(frozen), before);
});

test('student expenses and income map to categories and remain valid review drafts', () => {
 const { validateDraft } = require('../../.expo/finance-tests/domain/validation.js');
 for (const [phrase, category] of [
  ['Chips 30','Snacks'], ['Coffee 80','Café'], ['Keyboard 1000','Tech'],
  ['Bag 500','Personal Items'], ['Games 100','Games'], ['Cash-out fee 15','Fees'],
  ['Part-time 500','Part-time Work'], ['Freelance 2000','Freelance'], ['Received gift 500','Gifts'], ['Received 100','Other Income']
 ]) {
  const {draft} = parse(phrase);
  assert.equal(draft.category, category, phrase);
  validateDraft(draft, cash);
 }
});


test('separate everyday expense categories produce valid review drafts', () => {
 const { validateDraft } = require('../../.expo/finance-tests/domain/validation.js');
 for (const [phrase, category] of [
  ['Groceries 1500', 'Groceries'], ['Toothbrush 40', 'Personal Care'], ['Toothpaste 70', 'Personal Care'],
  ['Shampoo 90', 'Personal Care'], ['Detergent 80', 'Cleaning Supplies'], ['Dish soap 50', 'Cleaning Supplies'],
  ['Caf\u00e9 80', 'Caf\u00e9'], ['Juice 30', 'Drinks'], ['Data promo 100', 'Mobile Data'], ['Movie 200', 'Entertainment'],
  ['Charger 300', 'Accessories'], ['Notebook 50', 'School Supplies'], ['Tuition 1000', 'Education']
 ]) {
  const { draft, warnings } = parse(phrase);
  assert.equal(draft.category, category, phrase);
  assert.deepEqual(warnings, []);
  validateDraft(draft, cash);
 }
 assert.throws(() => parse('Toothpaste and detergent 150'), /More than one category/);
});

test('retired categories stay valid for saved records and budgets', () => {
 const { CATEGORIES, LEGACY_EXPENSE_CATEGORIES } = require('../../.expo/finance-tests/domain/types.js');
 const { validateManualRecord } = require('../../.expo/finance-tests/domain/validation.js');
 const { validateBudget, budgetReport } = require('../../.expo/finance-tests/domain/budgets.js');
 const { record } = require('./fixtures.cjs');
 const { serializeBackup, parseBackup } = require('../../.expo/finance-tests/backup/backup.js');
 assert.equal(new Set(CATEGORIES.EXPENSE).size, CATEGORIES.EXPENSE.length);
 assert.equal(CATEGORIES.EXPENSE.some(category => category.includes('&')), false);
 for (const category of LEGACY_EXPENSE_CATEGORIES) {
  assert.equal(CATEGORIES.EXPENSE.includes(category), false);
  const saved = record({ category });
  const budget = { month: '2026-10', category, limitAmount: 20000 };
  const restored = parseBackup(serializeBackup(cash, [saved], '2026-10-12T00:00:00.000Z'));
  assert.equal(restored.transactions[0].category, category);
  validateManualRecord(saved);
  validateBudget(budget);
  assert.equal(budgetReport([budget], [saved], '2026-10').rows[0].spent, saved.amount);
 }
});


test('updated categories survive backup round trips without changing amounts', () => {
 const { CATEGORIES } = require('../../.expo/finance-tests/domain/types.js');
 const { serializeBackup, parseBackup } = require('../../.expo/finance-tests/backup/backup.js');
 const { record } = require('./fixtures.cjs');
 const records = CATEGORIES.EXPENSE.map((category, index) => record({ id: 'category-' + index, category, amount: 100 }));
 const restored = parseBackup(serializeBackup(cash, records, '2026-10-12T00:00:00.000Z'));
 assert.deepEqual(restored.transactions, records);
});


test('gift direction is explicit and purchased items given as gifts stay Gifts expenses', () => {
 const {validateDraft}=require('../../.expo/finance-tests/domain/validation.js');
 for(const phrase of ['Received gift 500','Natanggap regalo 500','Nakatanggap ng regalo 500','Income gift 500','Received birthday present 500']) {
  const result=parse(phrase);assert.equal(result.draft.type,'INCOME');assert.equal(result.draft.category,'Gifts');assert.deepEqual(result.warnings,[]);validateDraft(result.draft,cash);
 }
 for(const phrase of ['Bought gift 500','Paid for gift 500','Gift for mom 500','Bumili ng regalo 500','Regalo para kay mama 500','Bought a bag as a gift 500','Bought birthday present 500']) {
  const result=parse(phrase);assert.equal(result.draft.type,'EXPENSE');assert.equal(result.draft.category,'Gifts');validateDraft(result.draft,cash);
 }
 for(const phrase of ['Gift 500','Gifts 500','Regalo 500','Birthday present 500'])assert.throws(()=>parse(phrase),/received or bought/);
 assert.throws(()=>parse('Received and bought gift 500'),/unclear/);
});

test('income choices have no duplicate gift or other labels, while saved legacy income still validates',()=>{
 const {CATEGORIES,LEGACY_INCOME_CATEGORIES,incomeCategory}=require('../../.expo/finance-tests/domain/types.js');
 const {validateManualRecord}=require('../../.expo/finance-tests/domain/validation.js');
 const {record}=require('./fixtures.cjs');
 assert.ok(CATEGORIES.INCOME.includes('Gifts'));assert.ok(CATEGORIES.INCOME.includes('Other Income'));assert.ok(CATEGORIES.EXPENSE.includes('Gifts'));
 assert.equal(new Set(CATEGORIES.INCOME).size,CATEGORIES.INCOME.length);
 for(const category of LEGACY_INCOME_CATEGORIES){assert.ok(!CATEGORIES.INCOME.includes(category));validateManualRecord(record({type:'INCOME',category}));}
 assert.equal(incomeCategory('Gift'),'Gifts');assert.equal(incomeCategory('Other'),'Other Income');
 for(const category of ['Allowance','Salary','Part-time Work','Freelance','Business','Service sale'])assert.ok(CATEGORIES.INCOME.includes(category));
});

test('new Gifts expense and legacy income survive JSON and Excel without rewriting stored categories',()=>{
 const {serializeBackup,parseBackup}=require('../../.expo/finance-tests/backup/backup.js');
 const {createExcelBackup,parseExcelBackup}=require('../../.expo/finance-tests/backup/excel-backup.js');
 const {record}=require('./fixtures.cjs');
 const {budgetReport}=require('../../.expo/finance-tests/domain/budgets.js');
 const rows=[record({id:'savings-interest',type:'INCOME',category:'Savings Interest',amount:125}),record({id:'gift-spent',type:'EXPENSE',category:'Gifts',amount:50000}),record({id:'gift-received',type:'INCOME',category:'Gift',amount:100000}),record({id:'legacy-other',type:'INCOME',category:'Other',amount:500})];
 const budgets=[{month:'2026-10',category:'Gifts',limitAmount:60000}];
 const backup=parseBackup(serializeBackup(cash,rows,'2026-10-12T00:00:00.000Z',[],budgets));
 const excel=parseExcelBackup(createExcelBackup(backup));assert.deepEqual(excel,backup);assert.deepEqual(excel.transactions,rows);
 assert.equal(budgetReport(excel.budgets,excel.transactions,'2026-10').rows[0].remaining,10000);
});

test('savings interest prepares an income draft with the actual credited amount', () => {
  const { validateDraft } = require('../../.expo/finance-tests/domain/validation.js');
  for (const phrase of ['Savings interest 1.25 from Bank 2', 'Bank interest 1.25 using Bank 2', 'Interest credited 1.25 from Bank 2']) {
    const { draft, warnings } = parse(phrase);
    assert.equal(draft.type, 'INCOME');
    assert.equal(draft.category, 'Savings Interest');
    assert.equal(draft.amount, 125);
    assert.equal(draft.accountId, 'bank');
    assert.deepEqual(warnings, []);
    validateDraft(draft, bank);
  }
});


test('expanded everyday phrases map to existing categories and valid review drafts',()=>{
 const {validateDraft}=require('../../.expo/finance-tests/domain/validation.js');
 const phrases={
  Transport:['Jeep','Jeepney','Jeepneys','Train','Train station','Train fare','MRT','MRT-3','LRT2','Tricycle','Trike','Angkas','JoyRide','GrabCar','Bus fare','PNR','Move It','Parking','Gasolina'],
  Meals:['Almusal','Tanghalian','Hapunan','Karinderya','Pares','Tapsilog'],
  Snacks:['Merienda','Meryenda','Crackers','Biscuits','Street food','Fishball'],
  Drinks:['Bottled water','Water bottle','Drinking water','Water refill','Milk tea','Soft drink'],
  'Caf\u00e9':['Cappuccino','Espresso','Cold brew','Coffee shop'],
  Groceries:['Supermarket','Palengke','Wet market'],
  'Personal Care':['Body wash','Bath soap','Toilet paper','Haircut','Skin care'],
  'Cleaning Supplies':['Dish soap','Dishwashing liquid','Laundry soap','Trash bags','Sabong panlaba'],
  'Mobile Load':['Regular load','Prepaid load','Paload'],
  'Mobile Data':['Mobile data load','Data promo','Data load','Prepaid data'],
  Tech:['Game controller','Laptop','Headset','Flash drive'],
  Accessories:['Charging cable','Phone case','Power bank'],
  'School Supplies':['Photocopy','Xerox','Thesis printing','Highlighter'],
  Education:['Transcript of records','School fees','Tuition','Enrollment'],
  Fees:['Government ID','Processing fee','Bank fee','ID lamination'],
  'Personal Items':['Laptop bag','Handcarry bag','Umbrella'],
  Shopping:['Shoes','Clothing'],Bills:['Water bill','Internet bill','Rent'],
  Health:['Check-up','Vitamins','Dentist'],Family:['Family support'],
  Games:['Game credits','Battle pass','Steam wallet'],Entertainment:['Concert','Cinema'],
  Subscriptions:['Netflix subscription','Spotify','YouTube Premium']
 };
 for(const [category,words]of Object.entries(phrases))for(const phrase of words){const result=parse(phrase+' 120');assert.equal(result.draft.category,category,phrase);assert.equal(result.draft.type,'EXPENSE',phrase);assert.deepEqual(result.warnings,[],phrase);validateDraft(result.draft,cash);}
});
test('specific purchases take precedence over overlapping keywords and station locations',()=>{
 for(const phrase of ['Coffee at the train station 80','Coffee near MRT station 80','Coffee sa train station 80'])assert.equal(parse(phrase).draft.category,'Caf\u00e9');
 for(const phrase of ['Train fare and coffee 120','Shampoo and detergent 100','Lunch taxi 120'])assert.throws(()=>parse(phrase),/More than one category/);
 const water=parse('Water 100');assert.equal(water.draft.category,'Other');assert.ok(water.warnings.length);
 assert.equal(parse('Paid 25 for jeepney from Cash').draft.category,'Transport');
});
test('natural income descriptions and account spacing aliases stay unambiguous',()=>{
 const mari={...bank,id:'mari',name:'MariBank'},gcash={...bank,id:'gcash',name:'GCash'};
 for(const [phrase,category]of [['Suweldo 15000 sa Mari Bank','Salary'],['Freelance payment 2k from Mari Bank','Freelance'],['Part time pay 500 into Mari Bank','Part-time Work'],['Baon received 1000 to MariBank','Allowance'],['Daily interest 1.25 from Mari Bank','Savings Interest'],['Earned interest 1.25 using MariBank','Savings Interest'],['Store sales 1000 sa MariBank','Business']]){
  const {draft}=parse(phrase,[cash,mari]);assert.equal(draft.category,category,phrase);assert.equal(draft.type,'INCOME',phrase);assert.equal(draft.accountId,'mari',phrase);
 }
 assert.equal(parse('Jeepney 30 from G Cash',[cash,gcash]).draft.accountId,'gcash');
 assert.equal(parse('Transfer 500 from Mari Bank to G Cash',[cash,mari,gcash]).draft.destinationAccountId,'gcash');
 assert.throws(()=>parse('Lunch 30 from Mari Bank',[cash,{...mari,archived:true}]),/archived/);
 assert.throws(()=>parse('Lunch 30 from Mari_Bank',[cash,mari,{...mari,id:'duplicate',name:'Mari Bank'}]),/exact account/);
});
test('amount shortcuts preserve exact centavos and reject ambiguous or oversized amounts',()=>{
 for(const [phrase,cents]of [['Salary 30k',3000000],['Keyboard 1.2k',120000],['Freelance 1.25K',125000],['Lunch 120pesos',12000],['Jeepney \u20b130',3000],['Tuition PHP1,200.50',120050]])assert.equal(parse(phrase).draft.amount,cents,phrase);
 for(const phrase of ['Salary 1.234k','Salary 1e3','Salary 1.2m','Salary 90071992547.41k','Jeepney 30 coffee 50','Cash in 1000 fee 40','Service exchange paid 95 received 100','Load resale 95','Borrowed 500'])assert.throws(()=>parse(phrase),phrase);
});
