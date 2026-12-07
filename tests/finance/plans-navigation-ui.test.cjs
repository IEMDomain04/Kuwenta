const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const vm=require('node:vm');
const types=['Budgets','Savings','ScheduledIncome','PaymentsDue','Debts'];
function harness({section,storage={value:null},busy=false}={}) {
 const params={section},hooks=[],effects=[],scrolls=[];let cursor=0;
 const jsx=(type,props)=>({type,props});
 const sandbox={exports:{},localStorage:{getItem:()=>{if(storage.failRead)throw new Error('unavailable');return storage.value;},setItem:(_,value)=>{if(storage.failWrite)throw new Error('unavailable');storage.value=value;}},require(name){
  if(name.endsWith('/contextual-tip'))return{ContextualTip:'ContextualTip'};
  if(name.endsWith('/integrations/notifications'))return{offerScheduleReminders:async(_confirmation,done)=>done()};
  if(name.endsWith('/notification-settings'))return{NotificationSettingsPanel:'Notifications',ReminderSettingsLink:'ReminderSettingsLink'};
  if(name==='expo-sqlite/localStorage/install')return{};
  if(name==='react')return{
   useState:initial=>{const i=cursor++;if(!(i in hooks))hooks[i]=typeof initial==='function'?initial():initial;return[hooks[i],value=>hooks[i]=value];},
   useRef:initial=>{const i=cursor++;return hooks[i]??(hooks[i]={current:initial});},
   useEffect:(fn,deps)=>{const i=cursor++;if(!hooks[i]||deps.some((value,index)=>value!==hooks[i][index])){hooks[i]=deps;effects.push(fn);}},
  };
  if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};
  if(name==='react-native')return{ScrollView:'Scroll',View:'View',Pressable:'Button'};
  if(name==='expo-router')return{useLocalSearchParams:()=>params,router:{setParams:value=>Object.assign(params,value)}};
  if(name==='@react-native-vector-icons/ionicons')return{Ionicons:'Icon'};
  if(name==='@/components/themed-text')return{ThemedText:'Text'};
  if(name==='@/hooks/use-theme')return{useTheme:()=>({backgroundSelected:'green',backgroundElement:'neutral',accentPressed:'strongGreen'})};
  if(name==='../provider')return{useFinance:()=>({busy})};
  if(name.endsWith('/dates'))return{philippineDateTime:()=>({transactionDate:'2026-11-29'})};
  if(name.endsWith('/plans-sections'))return require('../../.expo/finance-tests/domain/plans-sections.js');
  if(name.endsWith('/debts-overview'))return{DebtsOverview:'Debts'};
  if(name.endsWith('/budget-overview'))return{BudgetOverview:'Budgets'};
  if(name.endsWith('/savings-overview'))return{SavingsOverview:'Savings'};
  if(name.endsWith('/ui'))return{FinanceScreen:'Screen',AddTransactionButton:'Add'};
  if(name.endsWith('/scheduled-income-overview'))return{ScheduledIncomeOverview:'ScheduledIncome'};
  if(name.endsWith('/payments-due-overview'))return{PaymentsDueOverview:'PaymentsDue'};
  throw new Error(name);
 }};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/screens/plans-screen.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,sandbox);
 function render(){cursor=0;const nodes=[];function walk(node){if(Array.isArray(node))return node.forEach(walk);if(!node?.props)return;nodes.push(node);walk(node.props.children);}walk(sandbox.exports.default());nodes.find(node=>node.type==='Screen').props.scrollRef.current={scrollTo:options=>scrolls.push(options)};effects.splice(0).forEach(fn=>fn());return nodes;}
 return{render,params,storage,scrolls};
}
const sections=nodes=>Array.from(nodes.filter(node=>types.includes(node.type)),node=>node.type);
const tile=(nodes,label)=>nodes.find(node=>node.props.accessibilityLabel===label);

test('Plans defaults to Budgets and shows exactly one section for each compact borderless tile',()=>{
 const h=harness();let nodes=h.render();assert.deepEqual(sections(nodes),['Budgets']);
 for(const [label,type] of [['Savings & goals','Savings'],['Scheduled income','ScheduledIncome'],['Payments due','PaymentsDue'],['Debts','Debts'],['Budgets','Budgets']]){
  tile(nodes,label).props.onPress();nodes=h.render();assert.deepEqual(sections(nodes),[type]);
  const chosen=tile(nodes,label);assert.equal(chosen.props.accessibilityState.selected,true);
  assert.equal(chosen.props.style({pressed:false}).backgroundColor,'green');assert.equal(chosen.props.style({pressed:false}).borderWidth,undefined);
  assert.equal(nodes.filter(node=>node.type==='Button'&&node.props.accessibilityState.selected).length,1);
 }
 assert.equal(h.scrolls.at(-1).y,0);
});

test('last selected section survives remounts; invalid or unavailable storage falls back safely',()=>{
 const storage={value:null};const h=harness({storage});let nodes=h.render();tile(nodes,'Payments due').props.onPress();
 assert.equal(storage.value,'payments');assert.deepEqual(sections(harness({storage}).render()),['PaymentsDue']);
 assert.deepEqual(sections(harness({storage:{value:'unknown'}}).render()),['Budgets']);
 assert.deepEqual(sections(harness({storage:{failRead:true}}).render()),['Budgets']);
 const broken=harness({storage:{failRead:true,failWrite:true}});nodes=broken.render();tile(nodes,'Debts').props.onPress();assert.deepEqual(sections(broken.render()),['Debts']);
});

test('direct links take precedence over saved selections, clear route intent and work repeatedly',()=>{
 const h=harness({section:'debts',storage:{value:'budgets'}});let nodes=h.render();assert.deepEqual(sections(nodes),['Debts']);assert.equal(h.params.section,undefined);
 nodes=h.render();tile(nodes,'Budgets').props.onPress();nodes=h.render();
 for(const [section,type] of [['debts','Debts'],['income','ScheduledIncome'],['payments-due','PaymentsDue'],['goals','Savings'],['scheduled-income','ScheduledIncome'],['budgets','Budgets']]){
  h.params.section=section;h.render();nodes=h.render();assert.deepEqual(sections(nodes),[type]);assert.equal(h.params.section,undefined);
 }
 h.params.section='unknown';h.render();assert.deepEqual(sections(h.render()),['Budgets']);
});

test('budget dragging keeps the parent scroll disabled and section controls unavailable until release',()=>{
 const h=harness();let nodes=h.render();nodes.find(node=>node.type==='Budgets').props.onDraggingChange(true);nodes=h.render();
 assert.equal(nodes.find(node=>node.type==='Screen').props.scrollEnabled,false);assert.ok(nodes.filter(node=>node.type==='Button').every(node=>node.props.disabled));
 nodes.find(node=>node.type==='Budgets').props.onDraggingChange(false);nodes=h.render();assert.equal(nodes.find(node=>node.type==='Screen').props.scrollEnabled,true);
 assert.ok(harness({busy:true}).render().filter(node=>node.type==='Button').every(node=>node.props.disabled));
});
