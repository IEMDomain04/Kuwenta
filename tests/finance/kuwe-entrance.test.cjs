const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const vm=require('node:vm');
function harness(){
 let effect,listener,resolve,starts=0,stops=0,removed=false;
 const values=[];
 class Value { constructor(value){values.push(value);} setValue(value){values.push(value);} stopAnimation(){stops++;} interpolate(){return 0;} }
 const sandbox={exports:{},require(name){
  if(name==='react')return{useRef:value=>({current:value}),useEffect:fn=>effect=fn};
  if(name==='react/jsx-runtime')return{jsx:(type,props)=>({type,props})};
  if(name==='react-native')return{AccessibilityInfo:{isReduceMotionEnabled:()=>new Promise(done=>resolve=done),addEventListener:(_,fn)=>{listener=fn;return{remove(){removed=true;}};}},Animated:{View:'Animated',Value,timing:()=>({start(){starts++;}})}};
  throw new Error(name);
 }};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/components/shared/kuwe-entrance.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,sandbox);
 const tree=sandbox.exports.KuweEntrance({children:'Kuwe'});const cleanup=effect();
 return{tree,resolve:value=>resolve(value),cleanup,reduce:()=>listener(true),values,get starts(){return starts;},get removed(){return removed;},get stops(){return stops;}};
}
test('Kuwe stays visible in its final position while its entrance finishes',async()=>{
 const h=harness();h.resolve(false);await new Promise(setImmediate);
 assert.equal(h.starts,1);assert.ok(h.values.every(value=>value>=0.85));assert.equal(h.tree.props.style.transform,undefined);
 h.reduce();assert.equal(h.values.at(-1),1);assert.ok(h.stops>0);
 h.cleanup();assert.equal(h.removed,true);
});
test('Kuwe entrance remains still with reduced motion and ignores a late result after unmount',async()=>{
 for(const unmounted of [false,true]){
  const h=harness();if(unmounted)h.cleanup();h.resolve(!unmounted);await new Promise(setImmediate);
  assert.equal(h.starts,0);assert.ok(!h.values.includes(0));
 }
});
