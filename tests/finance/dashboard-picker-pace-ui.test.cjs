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
  if(name==='react-native-safe-area-context')return{SafeAreaView:'SafeAreaView'};
  if(name==='react-native')return{Modal:'Modal',ScrollView:'ScrollView',View:'View',Pressable:'Button',PanResponder:{create:panHandlers=>({panHandlers})}};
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
 const missing=render('SpendingPace',{...props,transactions:props.transactions.slice(0,2)});assert.equal(missing.filter(n=>n.type==='Polyline').length,1);assert.ok(text(missing).includes('No earlier spending to compare yet.'));
});


test('pace keeps markers round at narrow and wide widths and the guide follows scrubbing without toggling off',()=>{
 const props={transactions:[record({id:'a',transactionDate:'2026-12-07',amount:1000}),record({id:'b',transactionDate:'2026-12-08',amount:2000}),record({id:'p',transactionDate:'2026-11-30',amount:1000})],start:'2026-12-07',end:'2026-12-13',today:'2026-12-08',period:'week'};
 for(const width of [180,420]){
  const render=harness('spending-pace');let all=render('SpendingPace',props);
  all.find(n=>n.props.onLayout).props.onLayout({nativeEvent:{layout:{width}}});all=render('SpendingPace',props);
  let plot=all.find(n=>n.props.onLayout);plot.props.onPressIn();plot.props.onPress({nativeEvent:{locationX:8}});all=render('SpendingPace',props);
  const svg=all.find(n=>n.type==='Svg');assert.equal(svg.props.viewBox,`0 0 ${width} 132`);assert.notEqual(svg.props.preserveAspectRatio,'none');
  let marker=all.find(n=>n.props.testID==='spending-pace-marker');let guide=all.find(n=>n.props.testID==='spending-pace-guide');
  assert.equal(marker.type,'Circle');assert.equal(marker.props.r,5);assert.equal(guide.props.x1,marker.props.cx);assert.equal(guide.props.x2,marker.props.cx);
  const pan=all.find(n=>n.props.onPanResponderGrant).props;
  assert.equal(pan.onMoveShouldSetPanResponderCapture({}, {numberActiveTouches:1,dx:3,dy:30}),false);
  assert.equal(pan.onMoveShouldSetPanResponderCapture({}, {numberActiveTouches:1,dx:30,dy:3}),true);
  pan.onPanResponderGrant({nativeEvent:{pageX:100,locationX:0}});pan.onPanResponderMove({}, {moveX:100+width});all=render('SpendingPace',props);
  marker=all.find(n=>n.props.testID==='spending-pace-marker');guide=all.find(n=>n.props.testID==='spending-pace-guide');assert.equal(marker.props.cx,width-8);assert.equal(guide.props.x1,marker.props.cx);
  all.find(n=>n.props.onLayout).props.onPress({nativeEvent:{locationX:width}});all=render('SpendingPace',props);assert.ok(all.some(n=>n.props.testID==='spending-pace-guide'));
  plot=all.find(n=>n.props.onLayout);plot.props.onPressIn();plot.props.onPress({nativeEvent:{locationX:width}});all=render('SpendingPace',props);assert.ok(!all.some(n=>n.props.testID==='spending-pace-guide'));
 }
});


test('pace help keeps line explanations off the card and opens and closes without changing day selection',()=>{
 const props={transactions:[record({id:'a',transactionDate:'2026-12-07',amount:1000}),record({id:'b',transactionDate:'2026-12-08',amount:2000}),record({id:'p',transactionDate:'2026-11-30',amount:1000})],start:'2026-12-07',end:'2026-12-13',today:'2026-12-08',period:'week'};
 const render=harness('spending-pace');let all=render('SpendingPace',props);
 assert.ok(!all.some(n=>n.type==='Modal'));assert.ok(!text(all).includes('Solid line: selected period'));assert.ok(!text(all).includes('Previous period:'));
 all.find(n=>n.props.accessibilityRole==='adjustable').props.onAccessibilityAction({nativeEvent:{actionName:'increment'}});all=render('SpendingPace',props);const selected=all.find(n=>n.type==='Details').props.date;
 all.find(n=>n.props.accessibilityLabel==='About spending pace').props.onPress();all=render('SpendingPace',props);
 assert.ok(all.some(n=>n.type==='Modal'));assert.ok(text(all).includes('Solid line: selected period'));assert.ok(text(all).includes('Dashed line: previous period'));assert.ok(text(all).includes('same number of days'));
 all.find(n=>n.type==='Modal').props.onRequestClose();all=render('SpendingPace',props);assert.ok(!all.some(n=>n.type==='Modal'));assert.equal(all.find(n=>n.type==='Details').props.date,selected);
 const hidden=harness('spending-pace',true);all=hidden('SpendingPace',props);all.find(n=>n.props.accessibilityLabel==='About spending pace').props.onPress();all=hidden('SpendingPace',props);assert.ok(!JSON.stringify(all).includes('\u20b1'));assert.ok(!all.some(n=>n.type==='Details'));
});
