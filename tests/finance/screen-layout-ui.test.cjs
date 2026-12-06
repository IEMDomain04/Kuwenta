const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function mount(duration=150,focused=true,hasNavigation=true,animate=true){
 const events=new Map();let starts=0,cleanup,config;
 class Value{constructor(value){this.value=value;}setValue(value){this.value=value;}stopAnimation(){}}
 const navigation={isFocused:()=>focused,addListener:(name,fn)=>{events.set(name,fn);return()=>events.delete(name);}};
 const mocks={'react':{useContext:()=>hasNavigation?navigation:undefined,useRef:v=>({current:v}),useEffect:fn=>cleanup=fn()},'react/jsx-runtime':{jsx:(type,props)=>({type,props})},'expo-router/react-navigation':{NavigationContext:{}},'./image-reveal':{useRevealDuration:()=>duration},'react-native':{Animated:{View:'View',Value,timing:(_,value)=>{config=value;return{start(){starts++;},stop(){}};}}}};
 const box={exports:{},require:name=>mocks[name]};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/components/shared/screen-layout.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,box);
 const node=box.exports.ScreenLayout({children:'existing content',animate});
 return{node,events,focus:()=>events.get('focus')?.(),blur:()=>events.get('blur')?.(),cleanup:()=>cleanup?.(),get starts(){return starts;},get config(){return config;}};
}

test('tab focus repeats a brief opacity fade without remounting or hiding its content',()=>{
 const h=mount();assert.equal(h.starts,1);assert.equal(h.config.duration,150);assert.equal(h.config.useNativeDriver,true);
 h.blur();assert.equal(h.node.props.style.opacity.value,1);h.focus();assert.equal(h.starts,2);
 assert.equal(h.node.props.children,'existing content');assert.ok(h.node.props.style.opacity.value>=0.85);assert.equal(h.node.props.onLayout,undefined);
 h.cleanup();assert.equal(h.events.size,0);assert.equal(h.node.props.style.opacity.value,1);
});

test('inactive tabs wait for focus, while reduced motion, forms and startup render immediately',()=>{
 const inactive=mount(150,false);assert.equal(inactive.starts,0);inactive.focus();assert.equal(inactive.starts,1);inactive.cleanup();
 for(const h of [mount(0),mount(null),mount(150,true,false),mount(150,true,true,false)]){
  assert.equal(h.starts,0);assert.equal(h.node.props.style.opacity.value,1);assert.equal(h.node.props.children,'existing content');h.cleanup();
 }
});
