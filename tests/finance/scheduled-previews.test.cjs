const {test}=require('node:test');
const assert=require('node:assert/strict');
const {nextScheduledIncome,incomeTiming,upcomingPayments,paymentTiming}=require('../../.expo/finance-tests/reporting/scheduled-previews.js');
const {DEFAULT_HOME_VISUALIZATIONS,readHomeVisualizations,validateHomeVisualizations}=require('../../.expo/finance-tests/reporting/home-visualizations.js');

test('next income excludes paused schedules and retains an overdue payday until it is handled',()=>{
 const schedules=Object.freeze([Object.freeze({id:'future',name:'Salary',nextDate:'2026-12-05',paused:false}),Object.freeze({id:'old',name:'Allowance',nextDate:'2026-11-28',paused:false}),Object.freeze({id:'paused',name:'Paused salary',nextDate:'2026-11-01',paused:true})]);
 assert.equal(nextScheduledIncome(schedules).id,'old');assert.equal(schedules[0].id,'future');
 assert.equal(nextScheduledIncome(schedules.filter(row=>row.id==='paused')),undefined);assert.equal(nextScheduledIncome([]),undefined);
 assert.equal(nextScheduledIncome(schedules.map(row=>row.id==='old'?{...row,nextDate:'2026-12-28'}:row)).id,'future');
});

test('income countdown uses calendar days, handles past dates, leap days and year boundaries',()=>{
 assert.equal(incomeTiming('2026-11-29','2026-11-29'),'Expected today');
 assert.equal(incomeTiming('2026-11-30','2026-11-29'),'Expected tomorrow');
 assert.equal(incomeTiming('2026-12-05','2026-11-29'),'Expected in 6 days');
 assert.equal(incomeTiming('2026-11-28','2026-11-29'),'Expected yesterday. Confirm when received.');
 assert.equal(incomeTiming('2026-11-27','2026-11-29'),'Expected 2 days ago. Confirm when received.');
 assert.equal(incomeTiming('2027-01-01','2026-12-31'),'Expected tomorrow');
 assert.equal(incomeTiming('2028-03-01','2028-02-28'),'Expected in 2 days');
 assert.throws(()=>incomeTiming('2026-02-30','2026-11-29'));
});

test('upcoming payments shows only the first three unpaid records and never changes their status',()=>{
 const payments=Object.freeze([{id:'later',name:'Subscription',dueDate:'2026-12-20'},{id:'soon',name:'Internet',dueDate:'2026-12-05'},{id:'tomorrow',name:'Rent',dueDate:'2026-11-30'},{id:'old',name:'Water',dueDate:'2026-11-28'},{id:'paid',name:'Paid',dueDate:'2026-11-01',completed:'paid'},{id:'skip',name:'Skip',dueDate:'2026-11-02',completed:'skipped'}].map(Object.freeze));
 assert.deepEqual(upcomingPayments(payments).map(row=>row.id),['old','tomorrow','soon']);assert.equal(payments[0].id,'later');
 assert.equal(paymentTiming('2026-11-28','2026-11-29'),'Overdue by 1 day');assert.equal(paymentTiming('2026-11-27','2026-11-29'),'Overdue by 2 days');
 assert.equal(paymentTiming('2026-11-29','2026-11-29'),'Due today');assert.equal(paymentTiming('2026-11-30','2026-11-29'),'Due tomorrow');assert.equal(paymentTiming('2026-12-05','2026-11-29'),'Due in 6 days');
 assert.deepEqual(upcomingPayments(payments.filter(row=>row.completed)),[]);
});

test('new Home previews are opt-in and existing selections stay readable',()=>{
 assert.deepEqual(DEFAULT_HOME_VISUALIZATIONS,[]);assert.deepEqual(readHomeVisualizations(),[]);
 assert.deepEqual(readHomeVisualizations('["activity","summary"]'),['activity','summary']);
 assert.deepEqual(validateHomeVisualizations(['next-income','upcoming-payments']),['next-income','upcoming-payments']);
});
