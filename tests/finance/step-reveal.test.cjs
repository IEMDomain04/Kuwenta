const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function harness(){
 let duration=150,cursor=0;const hooks=[],cleanups=[],pending=[],calls=[];
 class Value{constructor(value){this.value=value;}setValue(value){this.value=value;}}
 const animation=(kind,config)=>{calls.push({kind,...config});return{start(){},stop(){calls.push({kind:'stop'});}};};
 const box={exports:{},require(name){
  if(name==='react')return{useRef:value=>{const i=cursor++;return hooks[i]??(hooks[i]={current:value});},useEffect:(fn,deps)=>{const i=cursor++;if(!hooks[i]||deps.some((v,index)=>v!==hooks[i][index])){hooks[i]=deps;pending.push(()=>{cleanups[i]?.();cleanups[i]=fn();});}}};
  if(name==='react/jsx-runtime')return{jsx:(type,props)=>({type,props})};
  if(name==='react-native')return{Animated:{View:'Animated',Value,timing:(_v,config)=>animation('fade',config),spring:(_v,config)=>animation('spring',config),parallel:items=>({start(){items.forEach(item=>item.start());},stop(){items.forEach(item=>item.stop());}})}};
  if(name==='./image-reveal')return{useRevealDuration:()=>duration};throw Error(name);
 }};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/components/shared/step-reveal.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,box);
 return{calls,setDuration:value=>duration=value,render(key,mascot=false){cursor=0;const tree=box.exports.StepReveal({changeKey:key,mascot,children:'content'});pending.splice(0).forEach(fn=>fn());return tree;},cleanup(){cleanups.forEach(fn=>fn?.());}};
}
test('suggestion changes fade once without moving or remounting content',()=>{
 const h=harness();h.render('activity');assert.equal(h.calls.filter(c=>c.kind==='fade').length,1);
 h.render('activity');assert.equal(h.calls.filter(c=>c.kind==='fade').length,1);
 h.render('budget');assert.equal(h.calls.filter(c=>c.kind==='fade').length,2);
 assert.ok(h.calls.filter(c=>c.kind==='fade').every(c=>c.useNativeDriver&&c.duration===150));assert.ok(!h.calls.some(c=>c.kind==='spring'));
 h.cleanup();assert.ok(h.calls.some(c=>c.kind==='stop'));
});
test('mascot uses a gentle entrance while unknown or reduced-motion preferences keep content still',()=>{
 const h=harness();h.setDuration(null);const still=h.render('welcome',true);assert.equal(h.calls.length,0);assert.equal(still.props.style[1].opacity.value,1);
 h.setDuration(150);h.render('account',true);assert.ok(h.calls.some(c=>c.kind==='spring'&&c.useNativeDriver));
 h.setDuration(0);const reduced=h.render('account',true);assert.equal(reduced.props.style[1].transform[0].translateY.value,0);assert.equal(reduced.props.style[1].opacity.value,1);
 const before=h.calls.length;h.render('welcome',true);assert.equal(h.calls.length,before);
});
