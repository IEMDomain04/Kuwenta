const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spendingPace}=require('../../.expo/finance-tests/reporting/spending-pace.js');
const {validateHomeVisualizations,HOME_VISUALIZATIONS,VISUALIZATION_PRESETS,readHomeVisualizations}=require('../../.expo/finance-tests/reporting/home-visualizations.js');
const {serializeBackup,parseBackup}=require('../../.expo/finance-tests/backup/backup.js');
const {cash,record}=require('./fixtures.cjs');
const expense=(id,date,amount)=>record({id,transactionDate:date,amount});
test('weekly pace matches elapsed days and excludes transfers income and future spending',()=>{
 const rows=[expense('a','2026-12-07',10000),expense('b','2026-12-08',5000),expense('old','2026-11-30',20000),expense('oldlate','2026-12-05',99900),expense('future','2026-12-09',99900),record({id:'income',type:'INCOME',transactionDate:'2026-12-07',amount:99999}),record({id:'transfer',type:'TRANSFER',transactionDate:'2026-12-07',amount:99999})];
 const before=JSON.stringify(rows),r=spendingPace(rows,'2026-12-07','2026-12-13','2026-12-08','week');
 assert.equal(r.points.length,2);assert.equal(r.current,15000);assert.equal(r.previous,20000);assert.equal(r.previousEnd,'2026-12-01');assert.equal(r.comparable,true);assert.equal(JSON.stringify(rows),before);
 assert.deepEqual(r.points.map(p=>p.current),[10000,15000]);
});
test('month comparisons clamp to the shorter month and cross years safely',()=>{
 const r=spendingPace([expense('a','2024-03-29',5000),expense('omit','2024-03-31',99999),expense('b','2024-02-29',3000)],'2024-03-01','2024-03-31','2024-03-31','month');
 assert.equal(r.points.length,29);assert.equal(r.end,'2024-03-29');assert.equal(r.current,5000);assert.equal(r.previous,3000);
 const jan=spendingPace([],'2026-01-01','2026-01-31','2026-01-03','month');assert.equal(jan.previousStart,'2025-12-01');assert.equal(jan.previousEnd,'2025-12-03');
 const earliest=spendingPace([expense('a','1900-01-01',100)],'1900-01-01','1900-01-31','1900-01-02','month');assert.equal(earliest.hasPrevious,false);
});
test('missing periods stay distinct from comparable spending and future periods are empty',()=>{
 const r=spendingPace([expense('a','2026-12-01',100)],'2026-12-01','2026-12-31','2026-12-03','month');assert.equal(r.comparable,false);assert.equal(r.hasPrevious,false);assert.equal(r.current,100);
 const future=spendingPace([],'2027-01-01','2027-01-31','2026-12-12','month');assert.equal(future.points.length,0);
 assert.throws(()=>spendingPace([],'bad','2026-12-31','2026-12-12','month'));
});
test('legacy summary selections migrate without resetting other choices or intentional none',()=>{
 assert.equal(HOME_VISUALIZATIONS.length,11);
 assert.deepEqual(validateHomeVisualizations(['comparison']),['summary']);
 assert.deepEqual(validateHomeVisualizations(['summary','comparison','trend','debts']),['summary','trend','debts']);
 assert.deepEqual(readHomeVisualizations('[]'),[]);assert.deepEqual(validateHomeVisualizations([]),[]);
 assert.throws(()=>validateHomeVisualizations(['unknown']));assert.throws(()=>validateHomeVisualizations(['trend','trend']));
 for(const preset of VISUALIZATION_PRESETS)assert.equal(validateHomeVisualizations(preset.visuals).length,preset.visuals.length);
});
test('older JSON backup visual choices normalize during import and export without modifying records',()=>{
 const payload=JSON.parse(serializeBackup([cash],[record()],undefined,[],[],[],[],[],[],[],{version:1,homeVisualizations:['summary']}));
 payload.preferences.homeVisualizations=['comparison','trend'];const parsed=parseBackup(JSON.stringify(payload));
 assert.deepEqual(parsed.preferences.homeVisualizations,['summary','trend']);assert.deepEqual(parsed.transactions,payload.transactions);assert.deepEqual(parsed.accounts,payload.accounts);
});
