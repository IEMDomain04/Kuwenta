const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm');
const {record}=require('./fixtures.cjs');
const {HOME_VISUALIZATIONS}=require('../../.expo/finance-tests/reporting/home-visualizations.js');
function nodes(tree){const all=[];function visit(n){if(Array.isArray(n))return n.forEach(visit);if(!n?.props)return;all.push(n);visit(n.props.children);}visit(tree);return all;}
function harness(file,hidden=false){let index=0;const state=[],jsx=(type,props)=>({type,props});
 const sandbox={exports:{},require(name){
  if(name==='react')return{useMemo:fn=>fn(),useRef:v=>{const i=index++;return state[i]??(state[i]={current:v});},useState:v=>{const i=index++;if(!(i in state))state[i]=v;return[state[i],next=>state[i]=typeof next==='function'?next(state[i]):next];}};
  if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};
  if(name==='react-native')return{View:'View',Pressable:'Button',PanResponder:{create:panHandlers=>({panHandlers})}};
  if(name==='react-native-svg')return{__esModule:true,default:'Svg',Circle:'Circle',Rect:'Rect',Polyline:'Polyline',Line:'Line'};
  if(name==='@/components/themed-text')return{ThemedText:'Text'};
  if(name==='@/hooks/use-theme')return{useTheme:()=>({income:'#087443',expense:'#a54050',textSecondary:'#657165',warning:'#85601d',background:'#f7f5ee',backgroundElement:'#fff',border:'#aaa'})};
  if(name==='@/hooks/amount-visibility')return{useAmountVisibility:()=>({hidden,formatAmount:hidden?()=>'hidden':require('../../.expo/finance-tests/domain/money.js').formatMoney})};
  if(name==='@react-native-vector-icons/ionicons')return{Ionicons:'Icon'};
  if(name==='../shared/selection-sheet')return{SelectionSheet:'SelectionSheet'};
  if(name==='./spending-day-details')return{SpendingDayDetails:'Details'};
  if(name.startsWith('../../reporting/'))return require('../../.expo/finance-tests/reporting/'+name.split('/').at(-1)+'.js');
  throw Error('Unexpected dependency: '+name);
 }};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/components/home/'+file+'.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,sandbox);
 return(name,props)=>{index=0;return nodes(sandbox.exports[name](props));};
}
const text=all=>all.filter(n=>n.type==='Text').map(n=>n.props.children).join(' ');
test('each selectable visual has a labeled sample preview using no financial provider',()=>{
 const render=harness('visualization-picker');
 for(const {id} of HOME_VISUALIZATIONS){const all=render('VisualizationPreview',{id});assert.ok(text(all).includes('Sample'));assert.ok(all.some(n=>n.type==='Svg'));assert.ok(all[0].props.accessibilityElementsHidden);}
});
test('presets replace only visualization choices and individual choices and none remain available',async()=>{
 const render=harness('visualization-picker'),saved=[];const props={selected:[],disabled:false,onChange:async value=>{saved.push(value);props.selected=value;}};
 let all=render('VisualizationPicker',props);
 all.find(n=>n.props.accessibilityLabel==='Choose dashboard preset').props.onPress();
 all=render('VisualizationPicker',props);const presetSheet=all.find(n=>n.type==='SelectionSheet');assert.equal(presetSheet.props.visible,true);await presetSheet.props.onSelect('Simple');presetSheet.props.onClose();
 // onPress intentionally dispatches asynchronously; allow apply's finally to finish.
 await new Promise(setImmediate);all=render('VisualizationPicker',props);
 assert.deepEqual(Array.from(saved[0]),['summary','categories','balances']);
 const choices=all.filter(n=>n.props.accessibilityRole==='checkbox');assert.equal(choices.length,8);assert.ok(!choices.some(n=>n.props.accessibilityLabel==='Income vs. expenses'));
 choices.find(n=>n.props.accessibilityLabel==='Spending pace').props.onPress();await new Promise(setImmediate);all=render('VisualizationPicker',props);assert.ok(props.selected.includes('trend'));
 all.find(n=>n.props.accessibilityLabel==='Select no dashboard visuals').props.onPress();await new Promise(setImmediate);assert.deepEqual(Array.from(props.selected),[]);
 all.find(n=>n.type==='SelectionSheet').props.onSelect('Custom');assert.deepEqual(Array.from(props.selected),[]);
 const locked=render('VisualizationPicker',{...props,disabled:true});assert.ok(locked.filter(n=>n.props.accessibilityRole==='checkbox').every(n=>n.props.disabled));
});
test('pace plots matched cumulative series, inspects days, toggles details and masks amounts',()=>{
 const props={transactions:[record({id:'a',transactionDate:'2026-12-07',amount:1000}),record({id:'b',transactionDate:'2026-12-08',amount:2000}),record({id:'c',transactionDate:'2026-11-30',amount:1500}),record({id:'d',transactionDate:'2026-12-01',amount:500})],start:'2026-12-07',end:'2026-12-13',today:'2026-12-08',period:'week'};
 const render=harness('spending-pace');let all=render('SpendingPace',props);
 assert.equal(all.filter(n=>n.type==='Polyline').length,2);all.find(n=>n.props.onLayout).props.onLayout({nativeEvent:{layout:{width:300}}});all=render('SpendingPace',props);
 all.find(n=>n.props.onLayout).props.onPress({nativeEvent:{locationX:8}});all=render('SpendingPace',props);assert.equal(all.find(n=>n.type==='Details').props.spent,1000);
 all.find(n=>n.props.onLayout).props.onPress({nativeEvent:{locationX:8}});all=render('SpendingPace',props);assert.ok(!all.some(n=>n.type==='Details'));
 const pan=all.find(n=>n.props.onPanResponderGrant).props;pan.onPanResponderGrant({nativeEvent:{pageX:200,locationX:0}});pan.onPanResponderMove({}, {moveX:500});all=render('SpendingPace',props);assert.equal(all.find(n=>n.type==='Details').props.date,'2026-12-08');
 const hidden=harness('spending-pace',true)('SpendingPace',props);assert.equal(hidden.filter(n=>n.type==='Polyline').length,0);assert.ok(!JSON.stringify(hidden).includes('\u20b1'));
 const missing=render('SpendingPace',{...props,transactions:props.transactions.slice(0,2)});assert.equal(missing.filter(n=>n.type==='Polyline').length,1);assert.ok(text(missing).includes('Keep recording to compare'));
});
