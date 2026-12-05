const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const vm=require('node:vm');
const appearance=require('../../.expo/finance-tests/domain/kuwe-appearance.js');
function compile(file){return ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;}
const jsx=(type,props)=>({type,props});
function nodes(tree){const all=[];function walk(node){if(Array.isArray(node))return node.forEach(walk);if(!node?.props)return;all.push(node);walk(node.props.children);}walk(tree);return all;}

function provider(saved,failRead=false){
 const hooks=[];let cursor=0,tree,failWrite=false;
 const localStorage={getItem:()=>{if(failRead)throw new Error('unavailable');return saved;},setItem:(_,value)=>{if(failWrite)throw new Error('full');saved=value;}};
 const sandbox={exports:{},localStorage,require(name){
  if(name==='expo-sqlite/localStorage/install')return{};
  if(name==='react')return{createContext:value=>({Provider:'Provider',value}),useContext:context=>tree?.props.value??context.value,useState:initial=>{const i=cursor++;if(!(i in hooks))hooks[i]=typeof initial==='function'?initial():initial;return[hooks[i],value=>hooks[i]=value];}};
  if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};
  if(name==='@/features/finance/domain/kuwe-appearance')return appearance;
  throw new Error(name);
 }};
 vm.runInNewContext(compile('src/hooks/kuwe-appearance.tsx'),sandbox);
 function render(){cursor=0;tree=sandbox.exports.KuweAppearanceProvider({children:'app'});return tree.props.value;}
 return{render,read:()=>saved,fail:()=>failWrite=true};
}

test('Kuwe defaults to the original appearance and restores a valid saved color before rendering',()=>{
 for(const invalid of [null,'invalid','purple-script'])assert.equal(provider(invalid).render().color,'blue');
 assert.equal(provider('purple',true).render().color,'blue');
 for(const {id} of appearance.KUWE_COLORS)assert.equal(provider(id).render().color,id);
 const h=provider(null);h.render().setColor('emerald');assert.equal(h.render().color,'emerald');assert.equal(provider(h.read()).render().color,'emerald');
});

test('failed appearance saves retain the current color and reject unknown presets',()=>{
 const h=provider('teal');h.render();h.fail();assert.throws(()=>h.render().setColor('purple'));
 assert.equal(h.render().color,'teal');assert.equal(h.read(),'teal');assert.throws(()=>h.render().setColor('unknown'));
});

function customizer(){
 const hooks=[],effects=[],saved=[];let cursor=0,color='purple',visible=true,notices=0,fail=false;
 const sandbox={exports:{},require(name){
  if(name==='react')return{useState:initial=>{const i=cursor++;if(!(i in hooks))hooks[i]=initial;return[hooks[i],value=>hooks[i]=value];},useEffect:(fn,deps)=>{const i=cursor++;if(!hooks[i]||deps.some((value,index)=>value!==hooks[i][index])){hooks[i]=deps;effects.push(fn);}}};
  if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};
  if(name==='react-native')return{View:'View',Pressable:'Button',Modal:'Modal',ScrollView:'Scroll',useWindowDimensions:()=>({height:800})};
  if(name==='react-native-safe-area-context')return{SafeAreaView:'SafeArea'};
  if(name==='@react-native-vector-icons/ionicons')return{Ionicons:'Icon'};
  if(name==='@/components/themed-text')return{ThemedText:'Text'};
  if(name==='@/hooks/use-theme')return{useTheme:()=>({})};
  if(name==='@/hooks/kuwe-appearance')return{useKuweAppearance:()=>({color,setColor:value=>{if(fail)throw new Error('full');color=value;saved.push(value);}})};
  if(name==='../../domain/kuwe-appearance')return appearance;
  if(name==='./kuwe-image')return{KuweImage:'Kuwe'};
  if(name==='./ui')return{ActionButton:'Action'};
  if(name==='./field-error')return{FieldError:'Error'};
  throw new Error(name);
 }};
 vm.runInNewContext(compile('src/features/finance/components/shared/kuwe-customizer.tsx'),sandbox);
 function render(){cursor=0;const all=nodes(sandbox.exports.KuweCustomizer({visible,onClose:()=>visible=false,onSaved:()=>notices++}));effects.splice(0).forEach(fn=>fn());return all;}
 return{render,saved,open:()=>visible=true,fail:()=>fail=true,get color(){return color;},get notices(){return notices;}};
}

test('Kuwe previews are draft-only, Cancel discards them, and Save applies one color to all expressions',()=>{
 const h=customizer();let all=h.render();
 all.find(node=>node.props.accessibilityLabel==='Emerald').props.onPress();all=h.render();
 assert.equal(h.color,'purple');assert.ok(all.filter(node=>node.type==='Kuwe').every(node=>node.props.color==='emerald'));
 all.find(node=>node.props.label==='Cancel').props.onPress();h.render();assert.equal(h.color,'purple');assert.equal(h.saved.length,0);
 h.open();h.render();all=h.render();assert.ok(all.filter(node=>node.type==='Kuwe').every(node=>node.props.color==='purple'));
 all.find(node=>node.props.accessibilityLabel==='Navy').props.onPress();all=h.render();all.find(node=>node.props.label==='Save').props.onPress();
 assert.deepEqual(h.saved,['navy']);assert.equal(h.notices,1);
});

test('Restore original waits for Save, and a failed save keeps the customizer open for retry',()=>{
 const h=customizer();let all=h.render();all.find(node=>node.props.label==='Restore original').props.onPress();all=h.render();
 assert.equal(h.color,'purple');assert.ok(all.filter(node=>node.type==='Kuwe').every(node=>node.props.color==='blue'));
 h.fail();all.find(node=>node.props.label==='Save').props.onPress();all=h.render();assert.ok(all.some(node=>node.type==='Error'&&node.props.message));assert.equal(h.color,'purple');assert.equal(h.notices,0);
});

test('all Kuwe expressions use the new artwork and preserve saved color choices',()=>{
 for(const color of appearance.KUWE_COLORS){
  const sandbox={exports:{},require(name){
   if(name==='react')return{useId:()=>':kuwe:'};
   if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};
   if(name==='react-native')return{View:'View'};
   if(name==='expo-image')return{Image:'OriginalImage'};
   if(name==='react-native-svg')return{__esModule:true,default:'Svg',Defs:'Defs',Filter:'Filter',FeColorMatrix:'Matrix',FeComposite:'Composite',Image:'ColoredImage'};
   if(name==='@/hooks/kuwe-appearance')return{useKuweAppearance:()=>({color:color.id})};
   if(name==='../../domain/kuwe-appearance')return appearance;
   if(name.endsWith('.png'))return name;
   throw new Error(name);
  }};
  vm.runInNewContext(compile('src/features/finance/components/shared/kuwe-image.tsx'),sandbox);
  for(const expression of ['friendly','thinking','celebrating','encouraging','concerned','covering-eyes']){
   const all=nodes(sandbox.exports.KuweImage({expression,style:{width:80,height:94}}));
   const asset=all.find(node=>node.type===(color.id==='blue'?'OriginalImage':'ColoredImage'));
   const file=expression==='covering-eyes'?'covering_eyes':expression==='concerned'?'sad':'happy';
   assert.ok((asset.props.source??asset.props.href).endsWith('/Kuwe/'+file+'.png'));
   assert.equal(all.some(node=>node.type==='Filter'),color.id!=='blue');
  }
 }
});


test('new Kuwe color masks select the wallet while preserving hands, gold details, and dark outlines',()=>{
 const alpha=(matrix,[r,g,b])=>Math.max(0,Math.min(1,matrix[15]*r+matrix[16]*g+matrix[17]*b+matrix[19]));
 const mask=rgb=>alpha(appearance.KUWE_COLOR_MASK,rgb)*alpha(appearance.KUWE_LIGHT_MASK,rgb);
 assert.ok(mask([0.65,0.78,0.45])>0.9);
 for(const rgb of [[1,0.75,0.05],[1,0.92,0.8],[0.1,0.15,0.03],[0.9,0.3,0.35]]) assert.equal(mask(rgb),0);
});
