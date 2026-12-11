const {test}=require('node:test');
const assert=require('node:assert/strict');
const {budgetPeriodKey,budgetPeriodRange,budgetPeriodLabel,budgetPeriodState,activeBudgetScopes}=require('../../.expo/finance-tests/domain/budget-periods.js');
const {budgetReport,budgetGroups,validateBudget}=require('../../.expo/finance-tests/domain/budgets.js');
const {budgetRenewals}=require('../../.expo/finance-tests/domain/budget-renewal.js');
const {budgetAlertPlan}=require('../../.expo/finance-tests/integrations/notification-plan.js');
const {serializeBackup,parseBackup}=require('../../.expo/finance-tests/backup/backup.js');
const {createExcelBackup,parseExcelBackup}=require('../../.expo/finance-tests/backup/excel-backup.js');
const {moneyInsights}=require('../../.expo/finance-tests/reporting/insights.js');
const {cash,record}=require('./fixtures.cjs');
const scope='custom:2026-12-11:2026-12-20';
const budget={month:scope,category:'Meals',limitAmount:10000,repeat:false};
test('custom dates validate order and leap dates, support one day and compact cross-year labels',()=>{
 assert.equal(budgetPeriodKey('custom','2026-12-11','2026-12-20'),scope);
 assert.deepEqual(budgetPeriodRange(scope),{period:'custom',start:'2026-12-11',end:'2026-12-20'});
 assert.match(budgetPeriodLabel(scope),/Dec 11 - Dec 20, 2026/);
 assert.match(budgetPeriodLabel('custom:2026-12-30:2027-01-04'),/2026.*2027/);
 for(const value of ['custom:2026-12-20:2026-12-11','custom:2026-02-29:2026-03-01','custom:2026-12-11','custom:2026-12-11:2026-12-20:extra'])assert.throws(()=>budgetPeriodRange(value));
 assert.throws(()=>budgetPeriodKey('custom','2026-12-20','2026-12-11'));
 assert.equal(budgetPeriodRange('custom:2028-02-29:2028-02-29').end,'2028-02-29');
 assert.throws(()=>validateBudget({...budget,repeat:true}),/one-time/);
});
test('custom spending includes both endpoints and keeps overlapping category and overall limits separate',()=>{
 const rows=['2026-12-10','2026-12-11','2026-12-20','2026-12-21'].map((transactionDate,i)=>record({id:'day'+i,category:'Meals',amount:1000,transactionDate}));
 rows.push(record({id:'income',type:'INCOME',category:'Salary',amount:5000,transactionDate:'2026-12-11'}));
 const report=budgetReport([budget],rows,scope);assert.equal(report.budgetedSpent,2000);assert.equal(report.remaining,8000);
 const groups=budgetGroups([budget,{...budget,month:'2026-12'},{...budget,month:'custom:2026-12-15:2026-12-30'}],rows,'all','2026-12-16');
 assert.equal(groups.length,3);assert.ok(groups.every(group=>group.totalLimit===10000));
 const overall=budgetReport([budget,{...budget,category:'Overall spending'}],rows,scope);assert.equal(overall.totalLimit,10000);assert.equal(overall.budgetedSpent,2000);
});
test('future, active and ended custom budgets have distinct visibility and never auto-renew',()=>{
 assert.equal(budgetPeriodState(scope,'2026-12-10'),'Upcoming');assert.equal(budgetPeriodState(scope,'2026-12-11'),'Active');assert.equal(budgetPeriodState(scope,'2026-12-20'),'Active');assert.equal(budgetPeriodState(scope,'2026-12-21'),'Ended');
 assert.equal(budgetGroups([budget],[],'custom','2026-12-10').length,1);
 assert.equal(budgetGroups([budget],[],'all','2026-12-21').length,0);
 assert.equal(budgetGroups([budget],[],'all','2026-12-21',true).length,1);
 assert.equal(budgetRenewals([budget],'2027-01-01').length,0);
});
test('custom alerts and insights use only active dates and include the actual range',()=>{
 const rows=[record({category:'Meals',amount:9000,transactionDate:'2026-12-11'})];
 assert.ok(!activeBudgetScopes([budget],'2026-12-10').includes(scope));assert.ok(activeBudgetScopes([budget],'2026-12-11').includes(scope));
 assert.equal(budgetAlertPlan([budget],rows,'2026-12','2026-12-10').length,0);
 assert.equal(budgetAlertPlan([budget],rows,'2026-12','2026-12-11')[0].scope,scope);
 assert.equal(budgetAlertPlan([budget],rows,'2026-12','2026-12-21').length,0);
 const text=JSON.stringify(moneyInsights([cash],rows,[budget],[],new Date('2026-12-11T04:00:00Z')));
 assert.match(text,/Dec 11 - Dec 20, 2026/);
 const used=JSON.stringify(moneyInsights([cash],[{...rows[0],amount:10000}],[budget],[],new Date('2026-12-11T04:00:00Z')));
 assert.ok(!used.includes('for for')); 
});
test('custom ranges round trip in version 19 JSON and Excel; older versions cannot claim custom support',()=>{
 const original=parseBackup(serializeBackup(cash,[],undefined,[],[budget]));assert.equal(original.version,19);
 const restored=parseExcelBackup(createExcelBackup(original));assert.deepEqual(restored.budgets,[budget]);
 assert.throws(()=>parseBackup(JSON.stringify({...original,version:18})),/version 19/);
});
