const {test}=require('node:test');
const assert=require('node:assert/strict');
const {monthlyInsights}=require('../../.expo/finance-tests/reporting/monthly-insights.js');
const {moneyInsights}=require('../../.expo/finance-tests/reporting/insights.js');
const {cash,record}=require('./fixtures.cjs');
const now=new Date('2026-11-15T04:00:00Z');
const expense=(id,date,amount,category='Meals')=>record({id,transactionDate:date,amount,category});
const income=(id,date,amount)=>record({id,transactionDate:date,amount,type:'INCOME',category:'Salary'});

test('current-month comparisons use matching days and explain the biggest category change',()=>{
 const rows=Object.freeze([expense('meal','2026-11-10',5000),expense('fare','2026-11-11',2000,'Transport'),expense('oldmeal','2026-10-10',10000),expense('oldfare','2026-10-10',1000,'Transport'),expense('late','2026-10-30',90000),expense('future','2026-11-16',90000)].map(Object.freeze));
 const before=JSON.stringify(rows), result=monthlyInsights([cash],rows,now)[0];
 assert.match(result.message,/40 less so far/);
 assert.deepEqual(result.figures.slice(0,2).map(row=>row.value),['\u20b170','\u20b1110']);
 assert.match(result.meaning,/Meals decreased by.*50.*largest category change/);
 assert.match(result.figures[0].label,/November 1-15, 2026/);
 assert.equal(JSON.stringify(rows),before);
});

test('completed months use full totals including unequal month lengths',()=>{
 const rows=[expense('a','2026-03-31',43000),expense('b','2026-02-28',35000)];
 const result=monthlyInsights([cash],rows,new Date('2026-04-15T04:00:00Z'),'2026-03')[0];
 assert.match(result.message,/March 2026 spending was.*80 higher than February 2026/);
 assert.deepEqual(result.figures.slice(0,2).map(row=>row.label),['March 1-31, 2026','February 1-28, 2026']);
 assert.match(result.calculation,/complete calendar months/);
 assert.equal(result.action.month,'2026-03');
});

test('income excludes external movements transfers and balance corrections',()=>{
 const rows=[income('pay','2026-11-10',200000),income('oldpay','2026-10-10',150000),record({id:'external',transactionDate:'2026-11-10',type:'EXTERNAL',category:'External transfer',externalName:'Friend',adjustmentDirection:'increase',amount:90000}),record({id:'adjust',transactionDate:'2026-11-10',type:'ADJUSTMENT',category:'Balance adjustment',adjustmentDirection:'increase',amount:10000})];
 const result=monthlyInsights([cash],rows,now)[0];
 assert.match(result.message,/500 more income this month so far/);
 assert.deepEqual(result.figures.map(row=>row.value),['\u20b12,000','\u20b11,500']);
 assert.deepEqual(result.action.params,{type:'INCOME'});
 assert.ok(moneyInsights([cash],rows,[],[],now).some(text=>/more income this month/.test(text)));
});

test('missing records are explained without treating them as zero and equal totals are factual',()=>{
 const limited=monthlyInsights([cash],[expense('only','2026-11-10',5000)],now)[0];
 assert.equal(limited.icon,'bulb-outline');
 assert.match(limited.message,/Not enough recorded spending/);
 assert.equal(limited.figures[1].value,'No records');
 assert.deepEqual(monthlyInsights([cash],[],now),[]);
 const same=monthlyInsights([cash],[expense('now','2026-11-10',5000),expense('before','2026-10-10',5000)],now)[0];
 assert.match(same.message,/matched the same days/);
 assert.equal(same.title,'Recorded spending stayed the same');
});

test('matched days clamp at February and January comparisons cross years safely',()=>{
 const rows=[expense('march','2024-03-29',2000),expense('feb','2024-02-29',1000),expense('unmatched','2024-03-31',90000)];
 const leap=monthlyInsights([cash],rows,new Date('2024-03-31T04:00:00Z'))[0];
 assert.match(leap.message,/first 29 days/);
 assert.equal(leap.figures[0].value,'\u20b120');
 const year=monthlyInsights([cash],[income('jan','2026-01-10',2000),income('dec','2025-12-10',1000)],new Date('2026-01-15T04:00:00Z'))[0];
 assert.match(year.figures[1].label,/December 1-15, 2025/);
 assert.deepEqual(monthlyInsights([cash],[],new Date('1900-01-15T04:00:00Z')),[]);
 assert.throws(()=>monthlyInsights([cash],[],now,'2026-12'),/current or past month/);
});

test('past-month selection changes comparison only and retains the five-insight cap',()=>{
 const rows=[expense('nov','2026-11-10',4000),expense('oct','2026-10-10',2000),expense('sep','2026-09-10',1000),income('novin','2026-11-10',5000),income('octin','2026-10-10',3000),income('sepin','2026-09-10',2000)];
 const details=[];
 const result=moneyInsights([cash],rows,[],[],now,undefined,details,'2026-10');
 assert.ok(result.some(text=>/October 2026 spending/.test(text)));
 assert.ok(result.some(text=>/October 2026 income/.test(text)));
 assert.ok(details.filter(item=>item.action?.month==='2026-10').length>=2);
 assert.ok(result.length<=5);
});


test('income comparisons show increases only and omit lower equal or missing income',()=>{
 for (const month of [undefined,'2026-10']) {
  const current=month?'2026-10-10':'2026-11-10', previous=month?'2026-09-10':'2026-10-10';
  for (const [amount,before] of [[1000,2000],[2000,2000],[0,2000],[2000,0]]) {
   const rows=[...(amount?[income('current',current,amount)]:[]),...(before?[income('previous',previous,before)]:[])];
   assert.deepEqual(monthlyInsights([cash],rows,now,month),[]);
   const details=[];
   moneyInsights([cash],rows,[],[],now,undefined,details,month);
   assert.ok(details.every(item=>item.action?.params?.type!=='INCOME'||!/compare|Compared/.test(item.summary)));
  }
  const raised=monthlyInsights([cash],[income('current',current,3000),income('previous',previous,2000)],now,month);
  assert.equal(raised.length,1);assert.equal(raised[0].icon,'trending-up-outline');
  assert.equal(raised[0].action.params.type,'INCOME');
 }
});


test('comparison colors distinguish lower spending, higher spending and unchanged totals',()=>{
 const {insightAccent}=require('../../.expo/finance-tests/reporting/insight-details.js');
 for(const [amount,color,icon] of [[3000,'income','trending-down-outline'],[7000,'warning','trending-up-outline'],[5000,'textSecondary','bar-chart-outline']]){
  const insight=monthlyInsights([cash],[expense('now','2026-11-10',amount),expense('before','2026-10-10',5000)],now)[0];
  assert.equal(insightAccent(insight),color);
  assert.equal(insight.icon,icon);
 }
 const missing=monthlyInsights([cash],[expense('now','2026-11-10',3000)],now)[0];
 assert.equal(insightAccent(missing),'textSecondary');
 const raised=monthlyInsights([cash],[income('now','2026-11-10',7000),income('before','2026-10-10',5000)],now)[0];
 assert.equal(insightAccent(raised),'income');
 assert.equal(raised.icon,'trending-up-outline');
});
