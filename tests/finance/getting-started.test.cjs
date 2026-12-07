const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function harness(){
 const store=new Map(),navigation=[],notices=[];
 const finance={accounts:[{id:'cash',openingBalance:10000,archived:false}],transactions:[],budgets:[],paymentsDue:[],goals:[],busy:false,showNotice:message=>notices.push(message)};
 const localStorage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)};
 const guidance={exports:{},localStorage};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/domain/guidance.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,guidance);
 const jsx=(type,props)=>({type,props});let cursor=0;const hooks=[];
 const box={exports:{},require(name){
  if(name.endsWith('/step-reveal'))return{StepReveal:'View'};
  if(name==='react')return{useCallback:fn=>fn,useState:initial=>{const i=cursor++;if(!(i in hooks))hooks[i]=initial;return[hooks[i],v=>hooks[i]=typeof v==='function'?v(hooks[i]):v];}};
  if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};
  if(name==='react-native')return{View:'View',Pressable:'Button'};
  if(name==='expo-router')return{router:{push:value=>navigation.push(value)},useFocusEffect:()=>{}};
  if(name==='@react-native-vector-icons/ionicons')return{Ionicons:'Icon'};
  if(name==='@/components/themed-text')return{ThemedText:'Text'};
  if(name==='@/hooks/use-theme')return{useTheme:()=>({})};
  if(name==='../../provider')return{useFinance:()=>finance};
  if(name==='../../domain/guidance')return guidance.exports;
  if(name==='../shared/ui')return{ActionButton:'Action'};
  throw Error(name);
 }};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/components/home/getting-started.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,box);
 function render(settings=false){cursor=0;const tree=box.exports[settings?'GettingStartedSettings':'GettingStartedCard']();const nodes=[];function walk(node){if(Array.isArray(node))return node.forEach(walk);if(!node?.props)return;nodes.push(node);walk(node.props.children);}walk(tree);return{tree,nodes,button:label=>nodes.find(n=>n.props.label===label||n.props.accessibilityLabel===label),text:JSON.stringify(nodes.filter(n=>n.type==='Text').map(n=>n.props.children))};}
 return{render,finance,navigation,notices,store,guidance:guidance.exports};
}
test('one suggestion advances only after saving data and skips actions already done elsewhere',()=>{
 const h=harness();h.render().button('Open Quick Entry').props.onPress();
 assert.equal(h.navigation[0].params.quick,'1');assert.ok(h.render().button('Open Quick Entry'));
 h.finance.transactions=[{type:'EXPENSE'}];h.render().button('Add income').props.onPress();assert.equal(h.navigation[1].params.type,'INCOME');
 h.finance.budgets=[{}];h.finance.transactions.push({type:'INCOME'});
 assert.ok(h.render().button('Add payment'));h.render().button('Add payment').props.onPress();assert.equal(h.navigation[2].pathname,'/payment-due');
 h.finance.paymentsDue=[{}];h.render().button('Create goal').props.onPress();assert.equal(h.navigation[3].pathname,'/goal');
 h.finance.goals=[{}];assert.equal(h.render().tree,null);
});
test('income as the first record completes both activity and income; transfers complete activity only',()=>{
 const h=harness();h.finance.transactions=[{type:'INCOME'}];assert.ok(h.render().button('Create budget'));
 h.render().button('Create budget').props.onPress();assert.equal(h.navigation[0].pathname,'/budgets');assert.equal(h.navigation[0].params.add,'1');
 h.finance.transactions=[{type:'TRANSFER'}];assert.ok(h.render().button('Add income'));
});
test('every suggestion is skippable, dismissal persists, and Settings restores skipped suggestions',()=>{
 const h=harness();for(let i=0;i<5;i++)h.render().button('Skip').props.onPress();assert.equal(h.render().tree,null);
 assert.equal(h.guidance.loadGuidance().gettingStarted.skipped.length,5);
 h.render(true).button('Show getting started on Home').props.onPress();assert.ok(h.render().button('Open Quick Entry'));assert.equal(h.navigation.at(-1),'/');
 h.render().button('Hide getting started').props.onPress();assert.equal(h.render().tree,null);
 assert.equal(h.guidance.loadGuidance().gettingStarted.dismissed,true);
 h.render(true).button('Show getting started on Home').props.onPress();
 h.render(true).button("Don't show getting started again").props.onPress();assert.equal(h.render().tree,null);
});
test('guide reads restored preferences and handles older or malformed progress safely',()=>{
 const h=harness();h.guidance.saveGuidance({...h.guidance.loadGuidance(),gettingStarted:{dismissed:false,skipped:['activity','made-up']}});
 assert.ok(h.render().button('Add income'));
 h.store.set(h.guidance.GUIDANCE_KEY,JSON.stringify({version:1,seenTips:[],reminderOfferSeen:false}));assert.ok(h.render().button('Open Quick Entry'));
 h.store.set(h.guidance.GUIDANCE_KEY,JSON.stringify({version:1,gettingStarted:{skipped:'bad'}}));assert.ok(h.render().button('Open Quick Entry'));
});


test('zero-balance setup distinguishes existing money from income and Keep zero acknowledges without moving money',()=>{
 const h=harness();h.finance.accounts[0].openingBalance=0;
 assert.match(h.render().text,/current balance correct/);assert.match(h.render().text,/negative/);
 h.render().button('Update account balance').props.onPress();
 assert.equal(h.navigation[0].pathname,'/account');assert.equal(h.navigation[0].params.id,'cash');assert.equal(h.navigation[0].params.edit,'1');
 assert.ok(h.render().button('Update account balance'));
 h.render().button('Add income').props.onPress();assert.equal(h.navigation[1].params.type,'INCOME');assert.equal(h.navigation[1].params.accountId,'cash');
 h.render().button('Keep \u20b10').props.onPress();assert.ok(h.render().button('Open Quick Entry'));
 assert.equal(h.guidance.loadGuidance().gettingStarted.balanceReviewed,true);assert.equal(h.finance.transactions.length,0);
});
test('updating initial money or receiving income advances guidance and later zero balances never show the initial notice',()=>{
 const h=harness();h.finance.accounts[0].openingBalance=0;assert.ok(h.render().button('Update account balance'));
 h.finance.accounts[0].openingBalance=50000;assert.ok(h.render().button('Open Quick Entry'));
 h.finance.accounts[0].openingBalance=0;h.finance.transactions=[{type:'INCOME'},{type:'EXPENSE'}];assert.ok(h.render().button('Create budget'));
 assert.equal(h.render().button('Update account balance'),undefined);
});
