const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const vm=require('node:vm');
const source=ts.transpileModule(fs.readFileSync('src/features/finance/components/home/scheduled-previews.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
function harness(hidden=false){
 const finance={scheduledIncome:[{id:'salary',name:'Monthly salary',amount:1500000,nextDate:'2026-11-28',paused:false}],paymentsDue:[{id:'water',name:'Water',amount:25000,dueDate:'2026-11-28'},{id:'rent',name:'Rent',amount:200000,dueDate:'2026-11-30'},{id:'net',name:'Internet',amount:150000,dueDate:'2026-12-05'},{id:'extra',name:'Other',amount:50000,dueDate:'2026-12-20'}]};
 const navigation=[];const jsx=(type,props)=>({type,props});
 const sandbox={exports:{},require(name){
  if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};
  if(name==='react-native')return{Pressable:'Button',View:'View'};
  if(name==='expo-router')return{router:{push:value=>navigation.push(value)}};
  if(name==='@react-native-vector-icons/ionicons')return{Ionicons:'Icon'};
  if(name==='@/components/themed-text')return{ThemedText:'Text'};
  if(name==='@/constants/theme')return{Spacing:{one:4,two:8,three:16}};
  if(name==='@/hooks/use-theme')return{useTheme:()=>({expectedIncome:'blue',paymentsDue:'amber',error:'rose'})};
  if(name==='@/hooks/amount-visibility')return{useAmountVisibility:()=>({formatAmount:hidden?()=>'hidden':require('../../.expo/finance-tests/domain/money.js').formatMoney,conceal:value=>hidden?value.replace(/(?:\u20b1|PHP\s*)[\d,.]+/g,'hidden'):value})};
  if(name==='../../provider')return{useFinance:()=>finance};
  if(name==='../../domain/dates')return require('../../.expo/finance-tests/domain/dates.js');
  if(name==='../../reporting/scheduled-previews')return require('../../.expo/finance-tests/reporting/scheduled-previews.js');
  throw new Error(name);
 }};
 vm.runInNewContext(source,sandbox);
 function render(component){const nodes=[];function walk(node){if(Array.isArray(node))return node.forEach(walk);if(!node?.props)return;nodes.push(node);walk(node.props.children);}walk(sandbox.exports[component]({today:'2026-11-29'}));return nodes;}
 return{finance,navigation,render};
}
const texts=nodes=>JSON.stringify(nodes.filter(node=>node.type==='Text').map(node=>node.props.children));

test('income preview opens its own schedule and View all opens Plans without recording receipt',()=>{
 const h=harness(),before=JSON.stringify(h.finance);const nodes=h.render('NextIncomePreview');
 assert.match(texts(nodes),/Expected yesterday/);
 nodes.find(node=>node.props.accessibilityLabel==='View income Monthly salary').props.onPress();
 assert.equal(h.navigation[0].pathname,'/scheduled-income');assert.equal(h.navigation[0].params.id,'salary');
 assert.equal(h.navigation[0].params.receive,undefined);
 nodes.find(node=>node.props.accessibilityLabel==='View all scheduled income').props.onPress();
 assert.equal(h.navigation[1].params.section,'income');assert.equal(JSON.stringify(h.finance),before);
});

test('payment preview limits rows and opens payment review while View all selects the payments section',()=>{
 const h=harness(),before=JSON.stringify(h.finance);const nodes=h.render('UpcomingPaymentsPreview');
 const rows=nodes.filter(node=>node.props.accessibilityLabel?.startsWith('Review payment '));assert.equal(rows.length,3);assert.equal(rows[0].props.accessibilityLabel,'Review payment Water');
 assert.match(texts(nodes),/Due tomorrow/);assert.match(texts(nodes),/Overdue by 1 day/);
 rows[0].props.onPress();assert.equal(h.navigation[0].params.id,'water');assert.equal(h.navigation[0].params.pay,'1');
 nodes.find(node=>node.props.accessibilityLabel==='View all payments due').props.onPress();assert.equal(h.navigation[1].params.section,'payments');assert.equal(JSON.stringify(h.finance),before);
});

test('Home schedule previews mask amounts in text and accessibility, and provide useful empty states',()=>{
 const h=harness(true);
 for(const component of ['NextIncomePreview','UpcomingPaymentsPreview']){
  const nodes=h.render(component);assert.ok(!JSON.stringify(nodes).includes('\u20b1'));assert.ok(texts(nodes).includes('hidden'));
 }
 h.finance.scheduledIncome=[];h.finance.paymentsDue=[];
 assert.match(texts(h.render('NextIncomePreview')),/No income scheduled/);
 assert.match(texts(h.render('UpcomingPaymentsPreview')),/No unpaid payments/);
});


test('expected income stays blue while payments use amber with red reserved for overdue status',()=>{
 const h=harness();
 const income=h.render('NextIncomePreview');
 assert.equal(income.find(node=>node.type==='Icon'&&node.props.name==='arrow-down-circle-outline').props.color,'blue');
 assert.ok(income.some(node=>node.type==='Text'&&node.props.style?.fontSize===24&&node.props.style.color==='blue'));
 const payments=h.render('UpcomingPaymentsPreview');
 assert.equal(payments.find(node=>node.type==='Icon'&&node.props.name==='receipt-outline').props.color,'amber');
 const overdue=payments.find(node=>node.type==='Text'&&typeof node.props.children==='string'&&node.props.children.startsWith('Overdue'));
 assert.equal(overdue.props.style.color,'rose');
 const upcoming=payments.find(node=>node.type==='Text'&&node.props.children==='Due tomorrow');
 assert.equal(upcoming.props.style.color,'amber');
});


test('Home Coming up keeps only the nearest unpaid payment and active income, hides when empty, and masks amounts',()=>{
 const h=harness();
 h.finance.paymentsDue.unshift({id:'done',name:'Paid bill',amount:10000,dueDate:'2026-11-01',completed:true});
 h.finance.scheduledIncome.unshift({id:'paused',name:'Paused income',amount:10000,nextDate:'2026-11-01',paused:true});
 const nodes=h.render('HomeComingUp');
 assert.match(texts(nodes),/Water/);assert.match(texts(nodes),/Monthly salary/);
 assert.doesNotMatch(texts(nodes),/Paid bill|Paused income|Internet|Rent/);
 assert.match(texts(nodes),/Overdue by 1 day/);
 const buttons=nodes.filter(node=>node.type==='Button');
 assert.equal(buttons.length,2);
 buttons.forEach(node=>node.props.onPress());
 assert.deepEqual(h.navigation.map(row=>row.pathname),['/payment-due','/scheduled-income']);
 assert.deepEqual(h.navigation.map(row=>row.params.id),['water','salary']);
 const hidden=harness(true).render('HomeComingUp');
 assert.ok(!JSON.stringify(hidden).includes('\u20b1'));
 assert.match(texts(hidden),/hidden/);
 h.finance.paymentsDue=[];h.finance.scheduledIncome=[];
 assert.equal(h.render('HomeComingUp').length,0);
});
