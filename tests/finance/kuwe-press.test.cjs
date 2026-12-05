const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const vm=require('node:vm');
function button(withAction=true){
 const effects=[];let listener,resolve,finish,opens=0,starts=0,stops=0;
 class Value{constructor(){}setValue(){}}
 const sandbox={exports:{},require(name){
  if(name==='react')return{useRef:value=>({current:value}),useEffect:fn=>effects.push(fn)};
  if(name==='react/jsx-runtime')return{jsx:(type,props)=>({type,props})};
  if(name==='react-native')return{View:'View',Pressable:'Button',AccessibilityInfo:{isReduceMotionEnabled:()=>new Promise(done=>resolve=done),addEventListener:(_,fn)=>{listener=fn;return{remove(){}};}},Animated:{View:'Animated',Value,timing:()=>({}),sequence:()=>({start(callback){starts++;finish=callback;},stop(){stops++;finish?.({finished:false});}})}};
  throw Error(name);
 }};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/components/shared/kuwe-press.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,sandbox);
 const tree=sandbox.exports.KuwePress({children:'Kuwe',onPress:withAction?()=>opens++:undefined});const cleanup=effects[0]();
 return{tree,press:()=>tree.props.onPress(),resolve:value=>resolve(value),finish:()=>finish({finished:true}),reduce:()=>listener(true),cleanup,get opens(){return opens;},get starts(){return starts;},get stops(){return stops;}};
}
test('pressing Kuwe finishes one bounce before opening and ignores repeated taps',async()=>{
 const h=button();h.resolve(false);await new Promise(setImmediate);h.press();h.press();assert.equal(h.starts,1);assert.equal(h.opens,0);
 h.finish();assert.equal(h.opens,1);h.finish();assert.equal(h.opens,1);h.cleanup();
});
test('reduced motion opens immediately and stops a running bounce without double opening',async()=>{
 const h=button();h.resolve(true);await new Promise(setImmediate);h.press();assert.equal(h.starts,0);assert.equal(h.opens,1);h.cleanup();
 const live=button();live.resolve(false);await new Promise(setImmediate);live.press();live.reduce();assert.equal(live.opens,1);assert.equal(live.stops,1);live.finish();assert.equal(live.opens,1);live.cleanup();
});
test('leaving Home during a press bounce prevents a late customization popup',async()=>{
 const h=button();h.resolve(false);await new Promise(setImmediate);h.press();h.cleanup();h.finish();assert.equal(h.opens,0);
});


test('a display-only Kuwe uses a plain view so its photo remains independently pressable',()=>{
 const h=button(false);
 assert.equal(h.tree.type,'View');assert.equal(h.tree.props.children,'Kuwe');
 assert.equal(h.tree.props.disabled,undefined);assert.equal(h.tree.props.accessibilityRole,undefined);h.cleanup();
});
