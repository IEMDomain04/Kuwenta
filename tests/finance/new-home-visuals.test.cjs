const {test}=require('node:test');
const assert=require('node:assert/strict');
const {weeklyCashFlow,dailyCashFlow}=require('../../.expo/finance-tests/reporting/daily-cash-flow.js');
const {debtSummary}=require('../../.expo/finance-tests/reporting/debt-summary.js');
const {DEFAULT_HOME_VISUALIZATIONS,validateHomeVisualizations}=require('../../.expo/finance-tests/reporting/home-visualizations.js');
const {record}=require('./fixtures.cjs');

test('monthly summary has at most six calendar-week groups and preserves every daily total',()=>{
 for(const month of ['2026-02','2026-03','2026-08','2026-11','2028-02']){
  const end=new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate();
  const rows=Array.from({length:end},(_,i)=>record({id:String(i),transactionDate:month+'-'+String(i+1).padStart(2,'0'),amount:(i+1)*100,type:i%2?'INCOME':'EXPENSE'}));
  const days=dailyCashFlow(rows,month+'-01',month+'-'+end),weeks=weeklyCashFlow(days);
  assert.ok(weeks.length>=4&&weeks.length<=6);assert.equal(weeks[0].date,month+'-01');assert.equal(weeks.at(-1).end,month+'-'+end);
  for(const field of ['income','expenses'])assert.equal(weeks.reduce((sum,row)=>sum+row[field],0),days.reduce((sum,row)=>sum+row[field],0));
 }
});

test('debt visual separates directions, counts additions and repayments, and excludes future records',()=>{
 const debts=[{id:'a',kind:'owed',amount:100000,transactionDate:'2026-11-01'},{id:'b',kind:'owe',amount:50000,transactionDate:'2026-11-01'},{id:'future',kind:'owed',amount:999999,transactionDate:'2026-12-01'}];
 const rows=debtSummary(debts,[{debtId:'a',amount:30000,transactionDate:'2026-11-02'},{debtId:'b',amount:10000,transactionDate:'2026-11-03'},{debtId:'a',amount:50000,transactionDate:'2026-12-01'}],[{debtId:'a',amount:20000,transactionDate:'2026-11-04'}],'2026-11-27');
 assert.deepEqual(rows,[{kind:'owed',total:120000,paid:30000,remaining:90000},{kind:'owe',total:50000,paid:10000,remaining:40000}]);
 assert.deepEqual(DEFAULT_HOME_VISUALIZATIONS,[]);assert.deepEqual(validateHomeVisualizations(['debts']),['debts']);
});
