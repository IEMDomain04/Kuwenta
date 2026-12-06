const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function mount(skeleton=true){
 let cursor=0,id=0,cleanup;const hooks=[],frames=new Map();
 const sandbox={exports:{},requestAnimationFrame:fn=>{frames.set(++id,fn);return id;},cancelAnimationFrame:key=>frames.delete(key),require(name){
  if(name==='react')return{useState:initial=>{const i=cursor++;if(!(i in hooks))hooks[i]=initial;return[hooks[i],value=>hooks[i]=value];},useRef:initial=>{const i=cursor++;return hooks[i]??(hooks[i]={current:initial});},useEffect:fn=>{const i=cursor++;if(!hooks[i]){hooks[i]=true;cleanup=fn();}}};
  if(name==='react/jsx-runtime')return{jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props})};
  if(name==='react-native')return{View:'View'};
  if(name==='@/hooks/use-theme')return{useTheme:()=>({background:'#111713'})};
  if(name==='@/constants/theme')return{MaxContentWidth:800};
  if(name==='./loading-skeleton')return{SkeletonBlock:'Skeleton'};
  throw Error(name);
 }};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/components/shared/screen-layout.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,sandbox);
 const child={type:'Existing content',props:{}};
 function render(){cursor=0;return sandbox.exports.ScreenLayout({title:'Transaction history',tabScreen:true,skeleton,children:child});}
 return{render,child,content:()=>render().props.children[0],measure:(width,height=700)=>render().props.onLayout({nativeEvent:{layout:{width,height}}}),tick:()=>{const jobs=[...frames.values()];frames.clear();jobs.forEach(fn=>fn());},cleanup:()=>cleanup(),get pending(){return frames.size;}};
}

test('screen skeleton retains mounted content until layout settles and ignores keyboard-height changes',()=>{
 const h=mount();assert.equal(h.content().props.children,h.child);assert.equal(h.content().props.pointerEvents,'none');
 h.measure(390);h.tick();assert.equal(h.content().props.style.opacity,0);
 h.tick();assert.equal(h.content().props.style.opacity,1);assert.equal(h.content().props.children,h.child);
 h.measure(390,400);assert.equal(h.pending,0);assert.equal(h.content().props.style.opacity,1);
 h.measure(600);assert.equal(h.content().props.style.opacity,0);h.tick();h.tick();assert.equal(h.content().props.style.opacity,1);h.cleanup();
});

test('leaving a page cancels its layout work and startup skeletons skip a second loading gate',()=>{
 const h=mount();h.render();h.measure(390);assert.equal(h.pending,1);h.cleanup();assert.equal(h.pending,0);
 const startup=mount(false);assert.equal(startup.content().props.style.opacity,1);startup.measure(390);assert.equal(startup.pending,0);startup.cleanup();
});
