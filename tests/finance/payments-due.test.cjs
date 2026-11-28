const {test}=require('node:test');
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const {initializeDatabase}=require('../../.expo/finance-tests/storage/database.js');
const {listPaymentsDue,savePaymentDue,deletePaymentDue,processPaymentDue}=require('../../.expo/finance-tests/storage/payments-due.js');
const {validatePaymentsDue,paymentStatus,PAYMENT_CATEGORIES}=require('../../.expo/finance-tests/domain/payments-due.js');
const {listTransactions,deleteTransaction}=require('../../.expo/finance-tests/storage/transactions.js');
const {listAccounts}=require('../../.expo/finance-tests/storage/accounts.js');
const {readBackupJson,restoreBackup,resetFinancialData}=require('../../.expo/finance-tests/storage/backup.js');
const {parseBackup}=require('../../.expo/finance-tests/backup/backup.js');
const {createExcelBackup,parseExcelBackup}=require('../../.expo/finance-tests/backup/excel-backup.js');
const {calculateCurrentMoney}=require('../../.expo/finance-tests/domain/calculations.js');
const payment={id:'internet',name:'Internet bill',amount:150000,category:'Bills',accountId:'cash',dayOfMonth:5,dueDate:'2026-12-05',frequency:'once'};
const now=new Date('2026-11-28T05:00:00Z');
const paid={amount:150000,accountId:'cash',date:'2026-11-28',time:'13:00:00'};
async function setup(t){
 const native=new DatabaseSync(':memory:');t.after(()=>native.close());let tail=Promise.resolve();
 const db={execAsync:async sql=>native.exec(sql),getFirstAsync:async(sql,...p)=>native.prepare(sql).get(...p)??null,getAllAsync:async(sql,...p)=>native.prepare(sql).all(...p),runAsync:async(sql,...p)=>{const row=native.prepare(sql).run(...p);return{changes:Number(row.changes),lastInsertRowId:Number(row.lastInsertRowid)};},withExclusiveTransactionAsync:fn=>{const operation=tail.then(async()=>{native.exec('BEGIN');try{await fn(db);native.exec('COMMIT');}catch(error){native.exec('ROLLBACK');throw error;}});tail=operation.catch(()=>{});return operation;}};
 await initializeDatabase(db);return db;
}

test('due statuses are based on dates and completed states; exchanges and debt categories are rejected',()=>{
 assert.equal(paymentStatus(payment,'2026-12-04'),'Upcoming');assert.equal(paymentStatus(payment,'2026-12-05'),'Due today');assert.equal(paymentStatus(payment,'2026-12-06'),'Overdue');
 assert.equal(paymentStatus({...payment,completed:'paid'},'2026-12-06'),'Paid');assert.equal(paymentStatus({...payment,completed:'skipped'},'2026-12-06'),'Skipped');
 for(const patch of [{amount:0},{amount:-1},{amount:1.5},{frequency:'daily'},{dueDate:'2026-02-30'},{category:'Cash-in (E-bank)'},{category:'Service exchange'},{category:'Debt repayment'}])assert.throws(()=>validatePaymentsDue([{...payment,...patch}]));
 assert.ok(!PAYMENT_CATEGORIES.includes('Service exchange'));
});

test('expected bills do not change money; confirming an early payment records one actual expense',async t=>{
 const db=await setup(t);await db.runAsync('UPDATE accounts SET openingBalance=500000');await savePaymentDue(db,payment,true);
 assert.equal(calculateCurrentMoney(await listAccounts(db),await listTransactions(db)).totalMoney,500000);
 await processPaymentDue(db,'internet',payment.dueDate,{...paid,amount:148000},now);
 const rows=await listTransactions(db);assert.equal(rows.length,1);assert.equal(rows[0].type,'EXPENSE');assert.equal(rows[0].amount,148000);assert.equal(rows[0].transactionDate,'2026-11-28');assert.equal(rows[0].notes,'Internet bill');
 assert.equal((await listPaymentsDue(db))[0].completed,'paid');assert.equal(calculateCurrentMoney(await listAccounts(db),rows).totalMoney,352000);
 await assert.rejects(processPaymentDue(db,'internet',payment.dueDate,paid,now),/already/);assert.equal((await listTransactions(db)).length,1);
});

test('monthly payments preserve the chosen day through short months, skips and year boundaries',async t=>{
 const db=await setup(t);const monthly={...payment,dueDate:'2026-01-31',dayOfMonth:31,frequency:'monthly'};await savePaymentDue(db,monthly,true);
 await processPaymentDue(db,'internet',monthly.dueDate,undefined,now);assert.equal((await listPaymentsDue(db))[0].dueDate,'2026-02-28');assert.equal((await listTransactions(db)).length,0);
 await processPaymentDue(db,'internet','2026-02-28',paid,now);assert.equal((await listPaymentsDue(db))[0].dueDate,'2026-03-31');
 await deletePaymentDue(db,'internet');await savePaymentDue(db,{...monthly,dueDate:'2026-12-31'},true);await processPaymentDue(db,'internet','2026-12-31',undefined,now);assert.equal((await listPaymentsDue(db))[0].dueDate,'2027-01-31');
});

test('skipping a one-time bill does not record spending, and deletion leaves paid expenses intact',async t=>{
 const db=await setup(t);await savePaymentDue(db,payment,true);await processPaymentDue(db,'internet',payment.dueDate,undefined,now);
 assert.equal((await listPaymentsDue(db))[0].completed,'skipped');assert.equal((await listTransactions(db)).length,0);
 await deletePaymentDue(db,'internet');await savePaymentDue(db,payment,true);await processPaymentDue(db,'internet',payment.dueDate,paid,now);
 await deletePaymentDue(db,'internet');assert.equal((await listTransactions(db)).length,1);
});

test('concurrent confirmations only create one expense and recorded expenses remain editable/deletable independently',async t=>{
 const db=await setup(t);await savePaymentDue(db,payment,true);
 const results=await Promise.allSettled([processPaymentDue(db,'internet',payment.dueDate,paid,now),processPaymentDue(db,'internet',payment.dueDate,paid,now)]);
 assert.equal(results.filter(row=>row.status==='fulfilled').length,1);const rows=await listTransactions(db);assert.equal(rows.length,1);
 await deleteTransaction(db,rows[0].id);assert.equal((await listTransactions(db)).length,0);assert.equal((await listPaymentsDue(db))[0].completed,'paid');
});

test('invalid actual amounts, future dates, archived accounts and stale due dates never finish a bill',async t=>{
 const db=await setup(t);await savePaymentDue(db,payment,true);
 for(const actual of [{...paid,amount:0},{...paid,date:'2026-12-05'},{...paid,accountId:'missing'},{...paid,time:'25:00:00'}])await assert.rejects(processPaymentDue(db,'internet',payment.dueDate,actual,now));
 await assert.rejects(processPaymentDue(db,'internet','2026-12-06',paid,now));await db.runAsync("UPDATE accounts SET archived=1 WHERE id='cash'");await assert.rejects(processPaymentDue(db,'internet',payment.dueDate,paid,now));
 assert.equal((await listTransactions(db)).length,0);assert.equal((await listPaymentsDue(db))[0].completed,undefined);
});

test('an interrupted payment-plan write rolls back its expense and preserves the due date',async t=>{
 const db=await setup(t);await savePaymentDue(db,payment,true);const run=db.runAsync;
 db.runAsync=async(sql,...params)=>{if(sql.startsWith('INSERT INTO preferences'))throw new Error('interrupted');return run(sql,...params);};
 await assert.rejects(processPaymentDue(db,'internet',payment.dueDate,paid,now),/interrupted/);db.runAsync=run;
 assert.equal((await listTransactions(db)).length,0);assert.equal((await listPaymentsDue(db))[0].completed,undefined);
});

test('JSON/Excel preserve active and completed plans, and older backups/reset replace them cleanly',async t=>{
 const db=await setup(t);await savePaymentDue(db,payment,true);await processPaymentDue(db,payment.id,payment.dueDate,paid,now);
 await savePaymentDue(db,{...payment,id:'rent',frequency:'monthly'},true);
 const backup=parseBackup(await readBackupJson(db));assert.equal(backup.version,17);const excel=parseExcelBackup(createExcelBackup(backup));assert.deepEqual(excel,backup);
 const restored=await setup(t);await restoreBackup(restored,excel);assert.deepEqual(await listPaymentsDue(restored),await listPaymentsDue(db));assert.equal((await listTransactions(restored)).length,1);
 await assert.rejects(processPaymentDue(restored,'internet',payment.dueDate,paid,now));
 await restoreBackup(restored,{...backup,version:16,paymentsDue:undefined});assert.equal((await listPaymentsDue(restored)).length,0);
 await savePaymentDue(restored,payment,true);await resetFinancialData(restored);assert.equal((await listPaymentsDue(restored)).length,0);
});
