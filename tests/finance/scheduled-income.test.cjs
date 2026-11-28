const {test}=require('node:test');
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const {initializeDatabase}=require('../../.expo/finance-tests/storage/database.js');
const {listScheduledIncome,saveScheduledIncome,deleteScheduledIncome,processScheduledIncome}=require('../../.expo/finance-tests/storage/scheduled-income.js');
const {firstPayday,followingPayday,validateIncomeSchedules}=require('../../.expo/finance-tests/domain/scheduled-income.js');
const {listTransactions,deleteTransaction}=require('../../.expo/finance-tests/storage/transactions.js');
const {listAccounts}=require('../../.expo/finance-tests/storage/accounts.js');
const {readBackupJson,restoreBackup,resetFinancialData}=require('../../.expo/finance-tests/storage/backup.js');
const {parseBackup}=require('../../.expo/finance-tests/backup/backup.js');
const {createExcelBackup,parseExcelBackup}=require('../../.expo/finance-tests/backup/excel-backup.js');
const {calculateCurrentMoney}=require('../../.expo/finance-tests/domain/calculations.js');
const schedule={id:'salary',name:'Monthly salary',amount:1500000,category:'Salary',accountId:'cash',dayOfMonth:27,nextDate:'2026-11-27',paused:false};
const now=new Date('2026-11-27T05:00:00Z');
async function setup(t){
 const native=new DatabaseSync(':memory:');t.after(()=>native.close());let tail=Promise.resolve();
 const db={execAsync:async sql=>native.exec(sql),getFirstAsync:async(sql,...p)=>native.prepare(sql).get(...p)??null,getAllAsync:async(sql,...p)=>native.prepare(sql).all(...p),runAsync:async(sql,...p)=>{const row=native.prepare(sql).run(...p);return{changes:Number(row.changes),lastInsertRowId:Number(row.lastInsertRowid)};},withExclusiveTransactionAsync:fn=>{const operation=tail.then(async()=>{native.exec('BEGIN');try{await fn(db);native.exec('COMMIT');}catch(error){native.exec('ROLLBACK');throw error;}});tail=operation.catch(()=>{});return operation;}};
 await initializeDatabase(db);return db;
}
const received={amount:1500000,accountId:'cash',date:'2026-11-27',time:'13:00:00'};

test('paydays preserve the chosen day across leap years, short months, years and past dates',()=>{
 assert.equal(firstPayday('2026-11-27',15),'2026-12-15');
 assert.equal(firstPayday('2026-11-27',27),'2026-11-27');
 assert.equal(followingPayday('2026-01-31',31),'2026-02-28');
 assert.equal(followingPayday('2026-02-28',31),'2026-03-31');
 assert.equal(followingPayday('2028-01-31',31),'2028-02-29');
 assert.equal(followingPayday('2026-12-31',31),'2027-01-31');
 for(const patch of [{amount:0},{amount:1.5},{dayOfMonth:32},{nextDate:'2026-11-28'},{paused:'no'},{category:'Meals'}]) assert.throws(()=>validateIncomeSchedules([{...schedule,...patch}]));
});

test('expected income does not change money; receipt records exactly once and advances the payday',async t=>{
 const db=await setup(t);await saveScheduledIncome(db,schedule,true);
 assert.equal((await listTransactions(db)).length,0);
 assert.equal(calculateCurrentMoney(await listAccounts(db),await listTransactions(db)).totalMoney,0);
 await processScheduledIncome(db,'salary',schedule.nextDate,received,now);
 const rows=await listTransactions(db);assert.equal(rows.length,1);assert.equal(rows[0].type,'INCOME');assert.equal(rows[0].notes,'Monthly salary');
 assert.equal(calculateCurrentMoney(await listAccounts(db),rows).totalMoney,1500000);
 assert.equal((await listScheduledIncome(db))[0].nextDate,'2026-12-27');
 await assert.rejects(processScheduledIncome(db,'salary',schedule.nextDate,received,now),/already|ready/);
 assert.equal((await listTransactions(db)).length,1);
});

test('actual receipt can differ from the plan and uses its real receiving date and account',async t=>{
 const db=await setup(t);await saveScheduledIncome(db,schedule,true);
 const late=new Date('2026-11-29T05:00:00Z');
 await processScheduledIncome(db,'salary',schedule.nextDate,{...received,amount:1480000,date:'2026-11-29'},late);
 const row=(await listTransactions(db))[0];assert.equal(row.amount,1480000);assert.equal(row.transactionDate,'2026-11-29');
 assert.equal((await listScheduledIncome(db))[0].amount,1500000);
});

test('paused, upcoming, invalid date and archived account receipts never move balances or advance dates',async t=>{
 const db=await setup(t);await saveScheduledIncome(db,{...schedule,paused:true},true);
 await assert.rejects(processScheduledIncome(db,'salary',schedule.nextDate,received,now));
 await saveScheduledIncome(db,schedule,false);
 await assert.rejects(processScheduledIncome(db,'salary',schedule.nextDate,received,new Date('2026-11-26T05:00:00Z')));
 await assert.rejects(processScheduledIncome(db,'salary',schedule.nextDate,{...received,date:'2026-11-28'},now));
 await assert.rejects(processScheduledIncome(db,'salary',schedule.nextDate,{...received,date:'2026-11-26'},now));
 await db.runAsync("UPDATE accounts SET archived=1 WHERE id='cash'");
 await assert.rejects(processScheduledIncome(db,'salary',schedule.nextDate,received,now));
 assert.equal((await listTransactions(db)).length,0);assert.equal((await listScheduledIncome(db))[0].nextDate,schedule.nextDate);
});

test('failed schedule advancement or overflowing income rolls back the receipt as well',async t=>{
 const db=await setup(t);await saveScheduledIncome(db,schedule,true);const run=db.runAsync;
 db.runAsync=async(sql,...params)=>{if(sql.startsWith('INSERT INTO preferences'))throw new Error('interrupted');return run(sql,...params);};
 await assert.rejects(processScheduledIncome(db,'salary',schedule.nextDate,received,now),/interrupted/);
 db.runAsync=run;assert.equal((await listTransactions(db)).length,0);assert.equal((await listScheduledIncome(db))[0].nextDate,schedule.nextDate);
 await db.runAsync('UPDATE accounts SET openingBalance=?',Number.MAX_SAFE_INTEGER);
 await assert.rejects(processScheduledIncome(db,'salary',schedule.nextDate,received,now));
 assert.equal((await listTransactions(db)).length,0);assert.equal((await listScheduledIncome(db))[0].nextDate,schedule.nextDate);
});

test('skip, pause, edit and delete schedules preserve existing recorded income',async t=>{
 const db=await setup(t);await saveScheduledIncome(db,schedule,true);
 await processScheduledIncome(db,'salary',schedule.nextDate,undefined,now);
 assert.equal((await listTransactions(db)).length,0);
 let next=(await listScheduledIncome(db))[0];assert.equal(next.nextDate,'2026-12-27');
 await saveScheduledIncome(db,{...next,name:'Updated salary',paused:true},false);
 next=(await listScheduledIncome(db))[0];assert.equal(next.paused,true);
 await saveScheduledIncome(db,{...next,paused:false},false);
 await processScheduledIncome(db,'salary',next.nextDate,{...received,date:'2026-12-27'},new Date('2026-12-27T05:00:00Z'));
 await deleteScheduledIncome(db,'salary');assert.equal((await listScheduledIncome(db)).length,0);assert.equal((await listTransactions(db)).length,1);
});

test('JSON and Excel preserve schedules and processed paydays; older imports and reset clear them',async t=>{
 const db=await setup(t);await saveScheduledIncome(db,schedule,true);await processScheduledIncome(db,'salary',schedule.nextDate,received,now);
 const json=await readBackupJson(db),backup=parseBackup(json);assert.equal(backup.version,16);assert.equal(backup.scheduledIncome[0].nextDate,'2026-12-27');
 const excel=parseExcelBackup(createExcelBackup(backup));assert.deepEqual(excel,backup);
 const restored=await setup(t);await restoreBackup(restored,excel);
 assert.deepEqual(await listScheduledIncome(restored),await listScheduledIncome(db));assert.equal((await listTransactions(restored)).length,1);
 await assert.rejects(processScheduledIncome(restored,'salary',schedule.nextDate,received,now));
 await restoreBackup(restored,{...backup,version:15,scheduledIncome:undefined});assert.equal((await listScheduledIncome(restored)).length,0);
 await saveScheduledIncome(restored,schedule,true);await resetFinancialData(restored);assert.equal((await listScheduledIncome(restored)).length,0);
});
