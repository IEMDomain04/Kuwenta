const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const vm=require('node:vm');
const setupApi=require('../../.expo/finance-tests/storage/tracker-setup.js');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function harness(file, initial={}, params={}) {
  let cursor=0;const hooks=[],effects=[],navigation=[],saved=[],finished=[];
  const finance={accounts:[require('./fixtures.cjs').cash],transactions:[],budgets:[],goals:[],debts:[],debtPayments:[],debtAdditions:[],month:'2026-11',currentDate:'2026-12-05',busy:false,trackerSetup:setupApi.initialTrackerSetup(),homeVisualizations:['activity','summary'],displayName:'Ana',showNotice(){},...initial};
  finance.saveTrackerSetup=async value=>{saved.push(value);finance.trackerSetup=value;};
  finance.saveHomeVisualizations=async value=>{saved.push(value);finance.homeVisualizations=value;if(finance.trackerSetup)finance.trackerSetup={...finance.trackerSetup,completed:[...finance.trackerSetup.completed,'visuals']};};
  const state=initial=>{const i=cursor++;if(!(i in hooks))hooks[i]=typeof initial==='function'?initial():initial;return[hooks[i],value=>hooks[i]=typeof value==='function'?value(hooks[i]):value];};
  const jsx=(type,props)=>({type,props});
  const sandbox={exports:{},require(name){
  if(name.endsWith('/step-reveal'))return{StepReveal:'View'};
  if(name.endsWith('/getting-started'))return{GettingStartedCard:'GettingStartedCard',GettingStartedSettings:'GettingStartedSettings'};
  if(name.endsWith('/contextual-tip'))return{ContextualTip:'ContextualTip'};
  if(name.endsWith('/integrations/notifications'))return{offerScheduleReminders:async(_confirmation,done)=>done()};
  if(name.endsWith('/notification-settings'))return{NotificationSettingsPanel:'Notifications',ReminderSettingsLink:'ReminderSettingsLink'};
    if(name.endsWith('/visualization-picker'))return{VisualizationPicker:'VisualizationPicker',VisualizationPreview:'VisualizationPreview'};
    if(name.endsWith('/visualization-order'))return{VisualizationOrder:'VisualizationOrder'};
    if(name==='react')return{useMemo:factory=>factory(),useState:state,useRef:initial=>state(()=>({current:initial}))[0],useEffect:(callback,deps)=>{const i=cursor++;const previous=hooks[i];if(!previous||!deps||deps.some((value,index)=>value!==previous[index])){hooks[i]=deps;effects.push(callback);}}};
    if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};
    if(name==='react-native')return{View:'View',Pressable:'Pressable',ScrollView:'ScrollView',Modal:'Modal',TextInput:'Input',KeyboardAvoidingView:'AvoidingView',Platform:{OS:'android'},StyleSheet:{create:value=>value},AppState:{currentState:'background',addEventListener:()=>({remove(){}})},useWindowDimensions:()=>({height:800,fontScale:1}),Keyboard:{dismiss(){},addListener:()=>({remove(){}})},BackHandler:{addEventListener:()=>({remove(){}})}};
    if(name==='react-native-safe-area-context')return{SafeAreaView:'SafeAreaView'};
    if(name==='expo-linear-gradient')return{LinearGradient:'Gradient'};
    if(name==='@/hooks/amount-visibility')return{useAmountVisibility:()=>({hidden:false,formatAmount:require('../../.expo/finance-tests/domain/money.js').formatMoney,conceal:text=>text})};
    if(name==='expo-image')return{Image:'Image'};
    if(name==='expo-router')return{useLocalSearchParams:()=>params,router:{back:()=>navigation.push('back'),push:value=>navigation.push(value),setParams:value=>Object.assign(params,value)}};
    if(name==='@react-native-vector-icons/ionicons')return{Ionicons:'Icon'};
    if(name==='@/components/themed-text')return{ThemedText:'Text'};
    if(name==='@/hooks/use-theme')return{useTheme:()=>({accent:'#06633E'})};
    if(name==='@/hooks/appearance-provider')return{useAppearance:()=>({mode:'light',setMode(){}})};
    if(name.endsWith('/provider'))return{useFinance:()=>finance};
    if(name.endsWith('/storage/tracker-setup'))return setupApi;
    if(name.endsWith('/reporting/home-visualizations'))return require('../../.expo/finance-tests/reporting/home-visualizations.js');
    if((name.endsWith('/domain/money') || name.endsWith('/domain/calculations')))return require('../../.expo/finance-tests/domain/'+name.split('/').pop()+'.js');
    if(name.endsWith('/ui'))return{ActionButton:'Action',FinanceScreen:'Screen',BackButton:'Back',AddTransactionButton:'Add',TransactionRow:'TransactionRow'};
    if(name.endsWith('/components/home/tracker-setup'))return{TrackerSetupChecklist:'TrackerSetupChecklist'};
    if(name.endsWith('/amount-visibility-button'))return{AmountVisibilityButton:'Visibility'};
    if(name.endsWith('/budget-overview'))return{BudgetOverview:'BudgetOverview'};
    if(name.endsWith('/update-notice'))return{UpdateNotice:'UpdateNotice'};
    if(name.endsWith('/scheduled-previews'))return{HomeComingUp:'HomeComingUp',NextIncomePreview:'NextIncomePreview',UpcomingPaymentsPreview:'UpcomingPaymentsPreview'};
    if(name.endsWith('/daily-spending-chart'))return{DailySpendingChart:'ProfileSpending'};
    if(name.endsWith('/dashboard-charts'))return{SpendingTrend:'ProfileIncome'};
    if(name.endsWith('/home-month-picker'))return{HomeMonthPicker:'ProfileMonth'};
    if(name.endsWith('/selection-sheet'))return{SelectionSheet:'ProfilePeriod'};
    if(name.endsWith('/period-overview'))return{PeriodOverview:'PeriodOverview'};
    if(name.endsWith('/category-visual'))return{CategoryIcon:'CategoryIcon'};
    if(name.includes('/reporting/')||name.endsWith('/domain/dates')||name.endsWith('/domain/exchanges'))return require('../../.expo/finance-tests/'+name.replace(/^(?:\.\.?\/)+/,'')+'.js');
    if(name==='@/hooks/kuwe-appearance')return{useKuweAppearance:()=>({color:'blue',photo:null,saveAppearance(){}})};
    if(name.endsWith('/use-home-kuwe-pose'))return{useHomeKuwePose:()=> 'friendly'};
    if(name.endsWith('/kuwe-photo-wallet'))return{KuwePhotoWallet:'KuwePhotoWallet'};
    if(name.endsWith('/kuwe-photo-viewer'))return{KuwePhotoViewer:'KuwePhotoViewer'};
    if(name.endsWith('/kuwe-photo'))return{removeKuwePhoto:async()=>{}};
    if(name.endsWith('/kuwe-entrance'))return{KuweEntrance:'KuweEntrance'};
    if(name.endsWith('/kuwe-image'))return{KuweImage:'KuweImage'};
    if(name.endsWith('/kuwe-customizer'))return{KuweCustomizer:'KuweCustomizer'};
    if(name.endsWith('/insights-sheet'))return{InsightsSheet:'InsightsSheet'};
    if(name.endsWith('/insight-item'))return{InsightItem:'InsightItem'};
    if(name.endsWith('/field-error'))return{FieldError:'Error'};
    if(name.endsWith('/money-field'))return{MoneyField:'MoneyField'};
    if(name.endsWith('/notification-settings'))return{NotificationSettingsPanel:'Notifications'};
    if(name.endsWith('/confirmation'))return{useConfirmation:()=>({alert(){}})};
    if(name.endsWith('/backup-export'))return{BackupExport:'BackupExport'};
    if(name.endsWith('/backup-import-preview'))return{BackupImportPreview:'BackupImportPreview'};
    if(name.endsWith('.png'))return name;
    throw new Error(name);
  }};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/'+file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,sandbox);
  function render(props={}) {
    cursor=0;const component=sandbox.exports.CashSetup??sandbox.exports.TrackerSetupChecklist??sandbox.exports.default;
    const tree=component({busy:false,onComplete:async(...args)=>finished.push(args),...props});
    const nodes=[];function walk(node){if(Array.isArray(node))return node.forEach(walk);if(!node?.props)return;nodes.push(node);walk(node.props.children);}walk(tree);
    effects.splice(0).forEach(callback=>callback());
    return{tree,nodes,button:label=>nodes.find(node=>node.props.label===label||node.props.accessibilityLabel===label)};
  }
  return{render,finance,saved,navigation,finished};
}

test('onboarding requires a name then saves a blank current balance atomically without a slideshow',async()=>{
 const h=harness('components/shared/cash-setup.tsx');
 h.render().button('Next').props.onPress();
 assert.ok(h.render().nodes.some(node=>node.props.message?.startsWith('Enter your name')));
 h.render().button('Your name').props.onChangeText('Ana');
 h.render().button('Next').props.onPress();
 assert.ok(h.render().button('Current balance in pesos'));
 assert.ok(!h.render().nodes.some(node=>node.type==='Notifications'));
 assert.equal(h.finished.length,0);
 h.render().button('Start tracking').props.onPress();await settle();
 assert.equal(JSON.stringify(h.finished),JSON.stringify([[0,'Ana','Cash',false]]));
});

test('Home checklist guides the next action, permits optional skips, and hides after completion or dismissal',async()=>{
  const h=harness('components/home/tracker-setup.tsx');
  assert.equal(h.render().button('Set up your tracker').props.accessibilityState.expanded,true);
  assert.ok(!h.render().nodes.some(node=>node.type==='Icon'&&node.props.name==='checkmark-circle'));
  h.render().button('Set up your accounts').props.onPress();
  assert.equal(h.navigation[0],'/accounts');
  h.finance.trackerSetup.completed.push('accounts');
  h.render().button('Choose your Home visuals').props.onPress();
  assert.equal(h.navigation[1].pathname,'/settings');assert.equal(h.navigation[1].params.section,'visuals');
  h.finance.trackerSetup.completed.push('visuals','transaction');
  h.render().button('Skip create a budget').props.onPress();await settle();
  h.render().button('Skip add a savings goal').props.onPress();await settle();
  assert.equal(h.render().tree,null);
  let view=h.render({forceVisible:true});
  assert.ok(view.tree);
  view.button('Set up your tracker').props.onPress();
  assert.equal(h.render({forceVisible:true}).nodes.some(node=>node.props.children==='Skipped for now'),false);
  h.render({forceVisible:true}).button('Close checklist').props.onPress();await settle();
  assert.equal(h.finance.trackerSetup.dismissed,true);
  assert.equal(h.render().tree,null);
  const existing=harness('components/home/tracker-setup.tsx',{trackerSetup:null});
  assert.equal(existing.render().tree,null);
});

test('Settings keeps visualization selection without checklist actions',async()=>{
  const h=harness('screens/settings-screen.tsx',{homeVisualizations:['activity','summary']},{section:'visuals'});
  const view=h.render();
  assert.ok(!view.nodes.some(node=>node.props?.label==='Tracker setup' || node.props?.label==='Use these visuals'));
  view.button('Dashboard visuals').props.onPress();
  assert.equal(h.navigation.at(-1),'/customize-dashboard');assert.equal(h.saved.length,0);
});

test('Home does not show the tracker checklist',()=>{
  const h=harness('screens/dashboards-screen.tsx',{}, {setup:'1'});
  assert.ok(!h.render().nodes.some(node=>node.type==='TrackerSetupChecklist'));
});

test('onboarding distinguishes an explicitly entered zero or amount from a cleared balance',async()=>{
  for(const [value,cents,confirmed] of [['0',0,true],['125.50',12550,true],['',0,false]]){
    const h=harness('components/shared/cash-setup.tsx');
    h.render().button('Your name').props.onChangeText('Ana');
    h.render().button('Next').props.onPress();
    const field=h.render().button('Current balance in pesos');
    field.props.onValueChange('100');
    field.props.onValueChange(value);
    h.render().button('Start tracking').props.onPress();await settle();
    assert.equal(JSON.stringify(h.finished),JSON.stringify([[cents,'Ana','Cash',confirmed]]));
  }
});

test('Home keeps exchange outcomes explicitly labelled on the right, including after edits',()=>{
 const {exchangeDraft,exchangeRecords}=require('../../.expo/finance-tests/domain/exchanges.js');
 const bank={...require('./fixtures.cjs').cash,id:'bank',name:'MariBank'};
 const h=harness('screens/dashboards-screen.tsx',{accounts:[require('./fixtures.cjs').cash,bank]});
 for(const [paid,received,label] of [[9500,10000,'Earnings: '],[10000,9500,'Loss: '],[10000,10000,'']]){
  h.finance.transactions=exchangeRecords('sale',exchangeDraft('bank',{kind:'Service sale',paid,received,receivedAccountId:'cash',extraAccountId:'cash',earningsConfirmed:true},'2026-11-16','12:00:00'),'2026-11-16T04:00:00.000Z');
  const view=h.render();
  const summaries=view.nodes.filter(node=>node.props.testID==='recent-exchange-summary');
  assert.equal(summaries.length,1);
  const expected=label+require('../../.expo/finance-tests/domain/money.js').formatMoney(Math.abs(received-paid)||paid,true);
  assert.equal(summaries[0].props.children,expected);
  assert.equal(summaries[0].props.numberOfLines,undefined);
  assert.equal(summaries[0].props.style.textAlign,'right');
  assert.ok(!view.nodes.some(node=>Array.isArray(node.props.children)&&node.props.children[0]==='+'));
 }
});

test('Home schedule previews work before the first transaction and do not create an empty reporting dashboard',()=>{
 const h=harness('screens/dashboards-screen.tsx',{homeVisualizations:['next-income','upcoming-payments'],transactions:[]});
 const all=h.render().nodes;
 const overview=all.find(node=>node.type==='PeriodOverview');
 assert.equal(overview.props.renderPlanningVisual('next-income').type,'NextIncomePreview');assert.equal(overview.props.renderPlanningVisual('upcoming-payments').type,'UpcomingPaymentsPreview');
});


test('Home hides Monthly recap until there is recorded income, spending or a repayment', () => {
  const h = harness('screens/dashboards-screen.tsx');
  assert.equal(h.render().button('Monthly recap'), undefined);
  h.finance.transactions=[require('./fixtures.cjs').record({transactionDate:require('../../.expo/finance-tests/domain/dates.js').philippineDateTime(new Date()).transactionDate})];
  assert.equal(h.render().button('Monthly recap'),undefined);
  h.finance.transactions = [require('./fixtures.cjs').record({ type: 'INCOME', category: 'Salary', transactionDate: '1900-01-01' })];
  assert.ok(h.render().button('Monthly recap'));
  h.finance.transactions = [];
  h.finance.debtPayments = [{ transactionDate: '1900-01-01' }];
  assert.ok(h.render().button('Monthly recap'));
});


test('Home contains the money summary and entry actions while Dashboards contains insights', () => {
  const h=harness('screens/home-screen.tsx');
  let view=h.render();
  assert.ok(view.nodes.some(node=>node.props.children==='Total money'));
  assert.ok(view.nodes.some(node=>node.props.children==='Available to spend'));
  assert.ok(view.nodes.some(node=>node.type==='KuwePhotoWallet'));
  assert.equal(view.button('View money insights'),undefined);
  assert.ok(view.nodes.some(node=>node.type==='KuweEntrance'));
  assert.ok(!view.nodes.some(node=>['PeriodOverview','BudgetOverview'].includes(node.type)));
  view.button('Add expense').props.onPress();
  view.button('Add income').props.onPress();
  view.button('Transfer').props.onPress();
  assert.equal(h.navigation[0].params.type,'EXPENSE');
  assert.equal(h.navigation[1].params.type,'INCOME');
  assert.equal(h.navigation[2],'/transfer');
  assert.equal(view.button('Explain available money'),undefined);
  view.nodes.find(node=>node.type==='KuwePhotoWallet').props.onCustomize();
  assert.equal(h.render().nodes.find(node=>node.type==='KuweCustomizer').props.visible,true);
  h.render().nodes.find(node=>node.type==='KuweCustomizer').props.onClose();
  assert.equal(h.render().nodes.find(node=>node.type==='KuweCustomizer').props.visible,false);
  h.render().button('Customize Kuwe').props.onPress();
  assert.equal(h.render().nodes.find(node=>node.type==='KuweCustomizer').props.visible,true);
  h.finance.transactions=[require('./fixtures.cjs').record({type:'INCOME',category:'Salary'})];
  view=h.render();
  assert.ok(!view.nodes.some(node=>node.props.testID==='home-month-summary'));
  const dashboard=harness('screens/dashboards-screen.tsx').render();
  assert.ok(dashboard.button('View money insights'));
  assert.equal(dashboard.button('Add expense'),undefined);
  assert.ok(!dashboard.nodes.some(node=>node.props.children==='Total money'));
  assert.equal(view.button('View dashboard'),undefined);
});


test('Home keeps monthly analysis in Dashboards and shows three recent records with working navigation',()=>{
 const {record}=require('./fixtures.cjs');
 const h=harness('screens/home-screen.tsx',{accounts:[require('./fixtures.cjs').cash,{...require('./fixtures.cjs').cash,id:'bank'}],currentDate:'2026-12-05',transactions:[
  record({id:'salary',type:'INCOME',category:'Salary',amount:10000,transactionDate:'2026-12-01'}),
  record({id:'meal',amount:2500,transactionDate:'2026-12-01'}),
  record({id:'future',type:'INCOME',category:'Salary',amount:90000,transactionDate:'2026-12-06'}),
  record({id:'move',type:'TRANSFER',category:'Transfer',amount:50000,transactionDate:'2026-12-01',destinationAccountId:'bank'}),
  record({id:'last-month',type:'INCOME',category:'Salary',amount:1000,transactionDate:'2026-11-20'})
 ]});
 const view=h.render();
 assert.ok(view.nodes.some(node=>node.props.children==='Latest activity'));
 assert.ok(!view.nodes.some(node=>node.props.testID==='home-month-summary'));
 assert.ok(!view.nodes.some(node=>['ProfileSpending','ProfileIncome','ProfilePeriod','ProfileMonth'].includes(node.type)));
 const rows=view.nodes.filter(node=>node.type==='TransactionRow');
 assert.equal(rows.length,3);
 assert.ok(rows.some(node=>node.props.transaction.id==='move'));
 assert.ok(!rows.some(node=>node.props.transaction.id==='future'));
 view.button('View all transactions').props.onPress();
 rows[0].props.onEdit();
 assert.equal(h.navigation[0],'/transactions');
 assert.equal(h.navigation[1].pathname,'/transaction');
 assert.equal(h.navigation[1].params.id,rows[0].props.transaction.id);
});


test('selected Dashboard visuals stay visible without records and populate after the first transaction',()=>{
 const selected=['activity','summary','categories','daily-spending','trend','income-sources','budgets'];
 const h=harness('screens/dashboards-screen.tsx',{homeVisualizations:selected,transactions:[]});
 let view=h.render();
 assert.equal(view.nodes.find(node=>node.type==='PeriodOverview').props.hasActivity,false);
 assert.deepEqual(view.nodes.find(node=>node.type==='PeriodOverview').props.visible,selected);
 assert.equal(view.button('Add visuals'),undefined);
 assert.ok(view.nodes.some(node=>node.type==='PeriodOverview'));
 h.finance.transactions=[require('./fixtures.cjs').record({transactionDate:'2026-12-01'})];
 view=h.render();
 assert.ok(view.nodes.some(node=>node.type==='PeriodOverview'));
 assert.ok(!view.nodes.some(node=>node.props.testID==='empty-visual-activity'));
 const empty=harness('screens/dashboards-screen.tsx',{homeVisualizations:[]});
 empty.render().button('Add visuals').props.onPress();
 assert.equal(empty.navigation[0],'/customize-dashboard');
});


test('Home keeps the optional guide after quick actions and avoids a duplicate empty activity section',()=>{
 const h=harness('screens/home-screen.tsx');
 const view=h.render();
 assert.ok(view.nodes.some(node=>node.type==='GettingStartedCard'));
 assert.ok(!view.nodes.some(node=>node.props.testID==='home-recent-activity'));
 assert.ok(view.nodes.findIndex(node=>node.props.accessibilityLabel==='Transfer')<view.nodes.findIndex(node=>node.type==='GettingStartedCard'));
});


test('Home actions use expense/income on the left and Quick Entry/Transfer on the right',()=>{
 const h=harness('screens/home-screen.tsx');const view=h.render();
 const actions=view.nodes.filter(node=>node.type==='Pressable'&&['Add expense','Add income','Quick Entry','Transfer'].includes(node.props.accessibilityLabel));
 assert.deepEqual(actions.map(node=>node.props.accessibilityLabel),['Add expense','Add income','Quick Entry','Transfer']);
 const columns=view.nodes.filter(node=>Array.isArray(node.props.children)&&node.props.children.length===2&&node.props.children.every(child=>child?.type==='Pressable'&&actions.includes(child)));
 assert.equal(columns.length,2);
 view.button('Quick Entry').props.onPress();assert.equal(h.navigation[0].pathname,'/transaction');assert.equal(h.navigation[0].params.quick,'1');
});


test('Customize dashboard edits remain a draft until Save and Cancel discards them',async()=>{
 const h=harness('screens/customize-dashboard-screen.tsx',{homeVisualizations:['summary','activity']});
 let view=h.render();
 await view.nodes.find(node=>node.type==='VisualizationPicker').props.onChange(['balances','summary']);
 assert.equal(h.saved.length,0);
 view=h.render();assert.deepEqual(Array.from(view.nodes.find(node=>node.type==='VisualizationPicker').props.selected),['balances','summary']);
 view.button('Cancel').props.onPress();assert.equal(h.saved.length,0);assert.equal(h.navigation.at(-1),'back');
 const next=harness('screens/customize-dashboard-screen.tsx',{homeVisualizations:['activity']});
 view=next.render();await view.nodes.find(node=>node.type==='VisualizationPicker').props.onChange(['budgets','summary','activity']);
 view=next.render();view.button('Save changes').props.onPress();await settle();
 assert.deepEqual(Array.from(next.saved[0]),['budgets','summary','activity']);assert.equal(next.navigation.at(-1),'back');
});


test('dashboard Save prevents duplicate writes and keeps the draft after failure for retry',async()=>{
 const h=harness('screens/customize-dashboard-screen.tsx',{homeVisualizations:['activity']});let writes=0;const notices=[];
 h.finance.showNotice=(message,error)=>notices.push({message,error});
 h.finance.saveHomeVisualizations=async value=>{writes++;if(writes===1)throw Error('Try again');h.saved.push(value);};
 let view=h.render();await view.nodes.find(node=>node.type==='VisualizationPicker').props.onChange(['balances','trend']);view=h.render();
 view.button('Save changes').props.onPress();view.button('Save changes').props.onPress();await settle();
 assert.equal(writes,1);assert.equal(h.navigation.length,0);assert.ok(notices[0].error);
 view=h.render();assert.deepEqual(Array.from(view.nodes.find(node=>node.type==='VisualizationPicker').props.selected),['balances','trend']);
 view.button('Save changes').props.onPress();await settle();assert.equal(writes,2);assert.deepEqual(Array.from(h.saved[0]),['balances','trend']);assert.equal(h.navigation.at(-1),'back');
});
