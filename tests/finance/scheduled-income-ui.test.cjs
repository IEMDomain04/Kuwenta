const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const vm=require('node:vm');
const {cash}=require('./fixtures.cjs');
const schedule={id:'salary',name:'Monthly salary',amount:1500000,category:'Salary',accountId:'cash',dayOfMonth:27,nextDate:'2026-11-27',paused:false};
function harness(file,params={},hidden=false) {
 const hooks=[],saved=[],received=[],deleted=[],plansSaved=[],paid=[],plansDeleted=[],navigation=[],confirmations=[];let cursor=0;
 const finance={paymentsDue:[{id:'bill',name:'Internet bill',amount:150000,category:'Bills',accountId:'cash',dayOfMonth:5,dueDate:'2026-12-05',frequency:'once'}],savePaymentPlan:async(...args)=>plansSaved.push(args),payPlannedPayment:async(...args)=>paid.push(args),removePaymentPlan:async id=>plansDeleted.push(id),scheduledIncome:[schedule],accounts:[cash],debts:[],debtPayments:[],debtAdditions:[],currentDate:'2026-11-27',busy:false,showNotice(){},newSubmissionId:async()=>'new-id',saveIncomeSchedule:async(...args)=>saved.push(args),receiveScheduledIncome:async(...args)=>received.push(args),removeIncomeSchedule:async id=>deleted.push(id)};
 const jsx=(type,props)=>({type,props});
 const sandbox={exports:{},require(name){
  if(name.endsWith('/contextual-tip'))return{ContextualTip:'ContextualTip'};
  if(name.endsWith('/integrations/notifications'))return{offerScheduleReminders:async(_confirmation,done)=>done()};
  if(name.endsWith('/notification-settings'))return{NotificationSettingsPanel:'Notifications',ReminderSettingsLink:'ReminderSettingsLink'};
  if(name==='react')return{useState:initial=>{const i=cursor++;if(!(i in hooks))hooks[i]=typeof initial==='function'?initial():initial;return[hooks[i],value=>hooks[i]=typeof value==='function'?value(hooks[i]):value];},useRef:initial=>{const i=cursor++;return hooks[i]??(hooks[i]={current:initial});}};
  if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};
  if(name==='react-native')return{View:'View',Pressable:'Pressable',TextInput:'Input',KeyboardAvoidingView:'Keyboard',Platform:{OS:'android'}};
  if(name==='expo-router')return{router:{push:value=>navigation.push(value),canGoBack:()=>true,back:()=>navigation.push('back'),replace:value=>navigation.push(value)},useLocalSearchParams:()=>params};
  if(name==='@react-native-vector-icons/ionicons')return{Ionicons:'Icon'};
  if(name==='@/components/themed-text')return{ThemedText:'Text'};
  if(name==='@/hooks/use-theme')return{useTheme:()=>({text:'black',border:'gray'})};
  if(name==='@/hooks/amount-visibility')return{useAmountVisibility:()=>({formatAmount:hidden?()=>'hidden':require('../../.expo/finance-tests/domain/money.js').formatMoney})};
  if(name.endsWith('/provider'))return{useFinance:()=>finance};
  if(name.endsWith('/ui'))return{FinanceScreen:'Screen',ActionButton:'Action',IconButton:'Trash'};
  if(name.endsWith('/money-field'))return{MoneyField:'Money'};
  if(name.endsWith('/field-error'))return{FieldError:'Error'};
  if(name.endsWith('/selection-sheet'))return{SelectionSheet:'Selection'};
  if(name.endsWith('/confirmation'))return{useConfirmation:()=>({alert:(...args)=>confirmations.push(args)})};
  if(name.endsWith('/transaction-date-time'))return{TransactionDateTime:'DateTime'};
  if(name.includes('/domain/')||name.includes('/reporting/')){
   const relative=name.slice(name.indexOf('/domain/')>=0?name.indexOf('domain/'):name.indexOf('reporting/'));
   const module=require('../../.expo/finance-tests/'+relative+'.js');
   return name.endsWith('/dates')?{...module,philippineDateTime:()=>({transactionDate:'2026-11-27',transactionTime:'13:00:00'})}:module;
  }
  throw new Error(name);
 }};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/'+file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,sandbox);
 function render(){cursor=0;const nodes=[];function walk(node){if(Array.isArray(node))return node.forEach(walk);if(!node?.props)return;nodes.push(node);walk(node.props.children);}const component=sandbox.exports.default??sandbox.exports.ScheduledIncomeOverview??sandbox.exports.DebtSummary??sandbox.exports.PaymentsDueOverview;walk(component({today:'2026-11-27'}));return nodes;}
 return{render,finance,saved,received,deleted,plansSaved,paid,plansDeleted,navigation,confirmations};
}

test('schedule form validates blank fields and saves a monthly expectation without recording income',async()=>{
 const h=harness('screens/scheduled-income-screen.tsx');let nodes=h.render();
 await nodes.find(node=>node.props.label==='Save schedule').props.onPress();nodes=h.render();
 assert.ok(nodes.some(node=>node.type==='Error'&&node.props.message==='Enter an income name.'));assert.equal(h.saved.length,0);
 nodes.find(node=>node.props.accessibilityLabel==='Income name').props.onChangeText('My salary');
 nodes.find(node=>node.type==='Money').props.onValueChange('15,000');nodes=h.render();
 nodes.find(node=>node.props.label==='Save schedule').props.onPress();nodes.find(node=>node.props.label==='Save schedule').props.onPress();
 await new Promise(setImmediate);
 assert.equal(h.saved.length,1);assert.equal(h.saved[0][0].amount,1500000);assert.equal(h.saved[0][0].nextDate,'2026-11-27');assert.equal(h.received.length,0);
});

test('receipt form records the actual amount once and leaves schedule editing out of the flow',async()=>{
 const h=harness('screens/scheduled-income-screen.tsx',{id:'salary',receive:'1'});let nodes=h.render();
 assert.ok(nodes.some(node=>node.type==='DateTime'));assert.ok(!nodes.some(node=>node.props.accessibilityLabel==='Income name'));
 nodes.find(node=>node.type==='Money').props.onValueChange('14,800');nodes=h.render();
 nodes.find(node=>node.props.label==='Confirm received').props.onPress();nodes.find(node=>node.props.label==='Confirm received').props.onPress();await new Promise(setImmediate);
 assert.equal(h.received.length,1);assert.equal(h.received[0][2].amount,1480000);assert.equal(h.received[0][1],'2026-11-27');assert.equal(h.saved.length,0);
});

test('deleting the schedule asks for confirmation and never removes received transactions',async()=>{
 const h=harness('screens/scheduled-income-screen.tsx',{id:'salary'});let nodes=h.render();
 nodes.find(node=>node.type==='Screen').props.headerAccessory.props.onPress();assert.equal(h.deleted.length,0);
 assert.match(h.confirmations[0][1],/already recorded stays/);
 h.confirmations[0][2].find(button=>button.text==='Delete').onPress();await new Promise(setImmediate);assert.deepEqual(h.deleted,['salary']);
});

test('Plans shows due receipts without adding income and masks expected amounts',()=>{
 const h=harness('components/income/scheduled-income-overview.tsx',{},true);let nodes=h.render();
 assert.ok(nodes.some(node=>node.props.label==='Did you receive this income?'));
 assert.ok(!JSON.stringify(nodes).includes('1500000'));assert.equal(h.received.length,0);
 nodes.find(node=>node.props.label==='Did you receive this income?').props.onPress();assert.equal(h.navigation[0].params.receive,'1');
 h.finance.scheduledIncome=[{...schedule,paused:true}];nodes=h.render();assert.ok(!nodes.some(node=>node.props.label==='Did you receive this income?'));
});

test('Home debt card respects hidden amounts and opens the Debts section',()=>{
 const h=harness('components/home/debt-summary.tsx',{},true);let nodes=h.render();
 assert.ok(nodes.filter(node=>node.type==='Text'&&node.props.children==='hidden').length>=2);
 nodes.find(node=>node.props.accessibilityLabel==='View current debts').props.onPress();assert.equal(h.navigation[0].params.section,'debts');
});

test('a rejected amount edit cannot save a previous amount until corrected',async()=>{
 const h=harness('screens/scheduled-income-screen.tsx',{id:'salary',receive:'1'});let nodes=h.render();
 nodes.find(node=>node.type==='Money').props.onRejected();nodes=h.render();nodes.find(node=>node.props.label==='Confirm received').props.onPress();await new Promise(setImmediate);assert.equal(h.received.length,0);
 nodes.find(node=>node.type==='Money').props.onValueChange('15,000');nodes=h.render();nodes.find(node=>node.props.label==='Confirm received').props.onPress();await new Promise(setImmediate);assert.equal(h.received.length,1);
});

test('payment form defaults to one-time Bills and saving does not record an expense',async()=>{
 const h=harness('screens/payment-due-screen.tsx');let nodes=h.render();
 nodes.find(node=>node.props.accessibilityLabel==='Payment name').props.onChangeText('Internet');nodes.find(node=>node.type==='Money').props.onValueChange('1,500');nodes=h.render();
 assert.ok(nodes.some(node=>node.props.accessibilityLabel==='Repeat, One-time'));
 const due=nodes.find(node=>node.type==='DateTime');assert.equal(due.props.dateOnly,true);due.props.onDateChange('2026-12-05');nodes=h.render();
 nodes.find(node=>node.props.label==='Save payment').props.onPress();await new Promise(setImmediate);
 assert.equal(h.plansSaved.length,1);assert.equal(h.plansSaved[0][0].frequency,'once');assert.equal(h.plansSaved[0][0].dueDate,'2026-12-05');assert.equal(h.paid.length,0);
});

test('Mark paid reviews actual amount and account before one confirmation records the expense',async()=>{
 const h=harness('screens/payment-due-screen.tsx',{id:'bill',pay:'1'});let nodes=h.render();
 assert.ok(nodes.some(node=>node.props.accessibilityLabel==='Paying account, Cash'));assert.ok(!nodes.some(node=>node.props.accessibilityLabel==='Payment name'));
 nodes.find(node=>node.type==='Money').props.onValueChange('1,480');nodes=h.render();
 nodes.find(node=>node.props.label==='Confirm paid').props.onPress();nodes.find(node=>node.props.label==='Confirm paid').props.onPress();await new Promise(setImmediate);
 assert.equal(h.paid.length,1);assert.equal(h.paid[0][2].amount,148000);assert.equal(h.plansSaved.length,0);
});

test('Payments due masks amounts, opens the review form, and keeps completed items hidden initially',()=>{
 const h=harness('components/payments/payments-due-overview.tsx',{},true);let nodes=h.render();
 assert.ok(!JSON.stringify(nodes).includes('1500'));assert.ok(nodes.some(node=>node.props.label==='Mark paid'));
 nodes.find(node=>node.props.label==='Mark paid').props.onPress();assert.equal(h.navigation[0].params.pay,'1');assert.equal(h.paid.length,0);
 h.finance.paymentsDue=h.finance.paymentsDue.map(row=>({...row,completed:'paid'}));nodes=h.render();assert.ok(!nodes.some(node=>node.props.label==='Mark paid'));assert.ok(nodes.some(node=>node.props.label==='Show completed payments'));
});
