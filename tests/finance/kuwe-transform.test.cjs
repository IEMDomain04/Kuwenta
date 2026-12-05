const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const vm=require('node:vm');
function preview(){
 const hooks=[],cleanups=[],pending=[];let cursor=0,listener,resolve,starts=0,stops=0,removed=false;
 class Value {setValue(){} constructor(){} }
 const sandbox={exports:{},require(name){
  if(name==='react')return{useRef:value=>{const index=cursor++;return hooks[index]??(hooks[index]={current:value});},useEffect:(fn,deps)=>{const index=cursor++;if(!hooks[index]||deps.some((value,i)=>hooks[index][i]!==value)){hooks[index]=deps;pending.push(()=>{cleanups[index]?.();cleanups[index]=fn();});}}};
  if(name==='react/jsx-runtime')return{jsx:(type,props)=>({type,props})};
  if(name==='react-native')return{AccessibilityInfo:{isReduceMotionEnabled:()=>new Promise(done=>resolve=done),addEventListener:(_,fn)=>{listener=fn;return{remove(){removed=true;}};}},Animated:{View:'Animated',Value,timing:()=>({}),spring:()=>({}),sequence:()=>({start(){starts++;},stop(){stops++;}})}};
  throw new Error(name);
 }};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/components/shared/kuwe-transform.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,sandbox);
 const render=appearance=>{cursor=0;sandbox.exports.KuweTransform({appearance,children:'preview'});pending.splice(0).forEach(fn=>fn());};
 render('blue');
 return{render,resolve:reduced=>resolve(reduced),reduce:()=>listener(true),cleanup:()=>cleanups.forEach(fn=>fn?.()),get starts(){return starts;},get stops(){return stops;},get removed(){return removed;}};
}
test('appearance preview bounces only after changes and replaces a running animation',async()=>{
 const h=preview();h.resolve(false);await new Promise(setImmediate);assert.equal(h.starts,0);
 h.render('emerald');assert.equal(h.starts,1);
 h.render('emerald');assert.equal(h.starts,1);
 h.render('purple');assert.equal(h.starts,2);assert.ok(h.stops>=1);
 h.reduce();h.render('teal');assert.equal(h.starts,2);
 h.cleanup();assert.equal(h.removed,true);
});
test('appearance preview skips animation for reduced motion and cleans up a pending preference check',async()=>{
 const h=preview();h.resolve(true);await new Promise(setImmediate);h.render('purple');assert.equal(h.starts,0);h.cleanup();
 const late=preview();late.cleanup();late.resolve(false);await new Promise(setImmediate);assert.equal(late.starts,0);assert.equal(late.removed,true);
});
