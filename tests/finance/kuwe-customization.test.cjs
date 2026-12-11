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
  if(name==='./image-reveal')return{useRevealDuration:()=>150,FadingImage:'OriginalImage'};
  if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};
  if(name==='@/features/finance/domain/kuwe-photo-layout')return require('../../.expo/finance-tests/domain/kuwe-photo-layout.js');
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

function customizer(initialPhoto=null){
 const hooks=[],effects=[],saved=[],deleted=[];let cursor=0,color='purple',photo=initialPhoto,savedPose='friendly',visible=true,notices=0,fail=false,pickCount=0;
 const sandbox={exports:{},require(name){
  if(name==='react')return{useRef:initial=>{const i=cursor++;return hooks[i]??(hooks[i]={current:initial});},useState:initial=>{const i=cursor++;if(!(i in hooks))hooks[i]=initial;return[hooks[i],value=>hooks[i]=value];},useEffect:(fn,deps)=>{const i=cursor++;if(!hooks[i]||deps.some((value,index)=>value!==hooks[i][index])){hooks[i]=deps;effects.push(fn);}}};
  if(name==='./image-reveal')return{useRevealDuration:()=>150,FadingImage:'OriginalImage'};
  if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};
  if(name==='react-native')return{View:'View',Pressable:'Button',Modal:'Modal',ScrollView:'Scroll',useWindowDimensions:()=>({height:800,width:390})};
  if(name==='react-native-safe-area-context')return{SafeAreaView:'SafeArea'};
  if(name==='@react-native-vector-icons/ionicons')return{Ionicons:'Icon'};
  if(name==='@/components/themed-text')return{ThemedText:'Text'};
  if(name==='@/hooks/use-theme')return{useTheme:()=>({})};
  if(name==='@/hooks/kuwe-appearance')return{useKuweAppearance:()=>({color,photo,pose:savedPose,saveAppearance:(value,nextPhoto,_crop,nextPose)=>{if(fail)throw new Error('full');color=value;photo=nextPhoto;savedPose=nextPose;saved.push(value);}})};
  if(name==='../../domain/kuwe-photo-layout')return require('../../.expo/finance-tests/domain/kuwe-photo-layout.js');
  if(name==='./kuwe-photo-cropper')return{KuwePhotoCropper:'PhotoCropper'};
  if(name==='./kuwe-photo-viewer')return{KuwePhotoViewer:'PhotoViewer'};
  if(name==='../../domain/kuwe-appearance')return appearance;
  if(name==='./kuwe-photo-wallet')return{KuwePhotoWallet:'PhotoWallet'};
  if(name==='../../kuwe-photo')return{chooseKuwePhoto:async()=> 'kuwe-photo-draft-'+(++pickCount)+'.jpg',removeKuwePhoto:async value=>{deleted.push(value);}};
  if(name==='./kuwe-transform')return{KuweTransform:'KuweTransform'};
  if(name==='./kuwe-image')return{KuweImage:'Kuwe'};
  if(name==='./ui')return{ActionButton:'Action'};
  if(name==='./field-error')return{FieldError:'Error'};
  throw new Error(name);
 }};
 vm.runInNewContext(compile('src/features/finance/components/shared/kuwe-customizer.tsx'),sandbox);
 function render(){cursor=0;const all=nodes(sandbox.exports.KuweCustomizer({visible,onClose:()=>visible=false,onSaved:()=>notices++}));effects.splice(0).forEach(fn=>fn());return all;}
 return{render,saved,deleted,get photo(){return photo;},get pose(){return savedPose;},open:()=>visible=true,fail:()=>fail=true,get color(){return color;},get notices(){return notices;}};
}

test('Kuwe previews are draft-only, Cancel discards them, and Save applies one color to all expressions',()=>{
 const h=customizer();let all=h.render();
 all.find(node=>node.props.accessibilityLabel==='Emerald').props.onPress();all=h.render();
 assert.equal(all.find(node=>node.type==='PhotoWallet').props.expression,'friendly');
 assert.equal(h.color,'purple');assert.ok(all.filter(node=>node.type==='PhotoWallet').every(node=>node.props.color==='emerald'));
 all.find(node=>node.props.label==='Cancel').props.onPress();h.render();assert.equal(h.color,'purple');assert.equal(h.saved.length,0);
 h.open();h.render();all=h.render();assert.ok(all.filter(node=>node.type==='PhotoWallet').every(node=>node.props.color==='purple'));
 all.find(node=>node.props.accessibilityLabel==='Navy').props.onPress();all=h.render();all.find(node=>node.props.label==='Save').props.onPress();
 assert.deepEqual(h.saved,['navy']);assert.equal(h.notices,1);
});

test('Green is a regular color choice and a failed save keeps the preview open',()=>{
 const h=customizer();let all=h.render();
 assert.equal(all.find(node=>node.props.label==='Restore original'),undefined);
 assert.equal(all.filter(node=>node.type==='PhotoWallet').length,1);
 assert.ok(all.find(node=>node.type==='PhotoWallet').props.size>=200);
 assert.ok(all.some(node=>node.type==='Scroll'&&node.props.horizontal));
 all.find(node=>node.props.accessibilityLabel==='Green').props.onPress();all=h.render();
 assert.equal(h.color,'purple');assert.equal(all.find(node=>node.type==='PhotoWallet').props.color,'blue');
 h.fail();all.find(node=>node.props.label==='Save').props.onPress();all=h.render();assert.ok(all.some(node=>node.type==='Error'&&node.props.message));assert.equal(h.color,'purple');assert.equal(h.notices,0);
});

test('all Kuwe expressions use the new artwork and preserve saved color choices',()=>{
 for(const color of appearance.KUWE_COLORS){
  const sandbox={exports:{},require(name){
   if(name==='react')return{useId:()=>':kuwe:',useState:initial=>[initial,()=>{}]};
   if(name==='./image-reveal')return{useRevealDuration:()=>150,FadingImage:'OriginalImage'};
  if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};
   if(name==='react-native')return{View:'View'};
   if(name==='./loading-skeleton')return{KuweSkeleton:'Skeleton'};
   if(name==='@/hooks/use-theme')return{useTheme:()=>({textSecondary:'#58665C'})};
   if(name==='./image-reveal')return{FadingImage:'OriginalImage'};
   if(name==='expo-image')return{Image:'OriginalImage'};
   if(name==='react-native-svg')return{__esModule:true,default:'Svg',Defs:'Defs',Filter:'Filter',FeColorMatrix:'Matrix',FeComposite:'Composite',Image:'ColoredImage'};
   if(name==='@/hooks/kuwe-appearance')return{useKuweAppearance:()=>({color:color.id})};
   if(name==='../../domain/kuwe-photo-layout')return require('../../.expo/finance-tests/domain/kuwe-photo-layout.js');
  if(name==='./kuwe-photo-cropper')return{KuwePhotoCropper:'PhotoCropper'};
  if(name==='./kuwe-photo-viewer')return{KuwePhotoViewer:'PhotoViewer'};
  if(name==='../../domain/kuwe-appearance')return appearance;
   if(name.endsWith('.png'))return name;
   throw new Error(name);
  }};
  vm.runInNewContext(compile('src/features/finance/components/shared/kuwe-image.tsx'),sandbox);
  for(const expression of ['friendly','thinking','celebrating','waving','coin-wink','holding-coin','encouraging','concerned','covering-eyes']){
   const all=nodes(sandbox.exports.KuweImage({expression,style:{width:80,height:94}}));
   const asset=all.find(node=>node.type===(color.id==='blue'?'OriginalImage':'ColoredImage'));
   const file=expression==='covering-eyes'?'covering_eyes':expression==='concerned'?'sad':['thinking','celebrating','waving','coin-wink','holding-coin'].includes(expression)?expression:'happy';
   assert.ok((asset.props.source??asset.props.href).endsWith('/Kuwe/'+file+'.png'));
   assert.equal(all.some(node=>node.type==='Filter'),color.id!=='blue');
  }
  const outlined=nodes(sandbox.exports.KuweImage({outline:true,expression:'waving',style:{width:44,height:44}}));
  assert.equal(outlined.some(node=>node.type==='OriginalImage'),false);
  assert.equal(outlined.filter(node=>node.type==='Matrix').length,1);
  assert.equal(outlined.some(node=>node.type==='Composite'),false);
  assert.ok(outlined.find(node=>node.type==='ColoredImage').props.href.endsWith('/waving.png'));
 }
});


test('new Kuwe color masks select the wallet while preserving hands, gold details, and dark outlines',()=>{
 const alpha=(matrix,[r,g,b])=>Math.max(0,Math.min(1,matrix[15]*r+matrix[16]*g+matrix[17]*b+matrix[19]));
 const mask=rgb=>alpha(appearance.KUWE_COLOR_MASK,rgb)*alpha(appearance.KUWE_LIGHT_MASK,rgb);
 assert.ok(mask([0.65,0.78,0.45])>0.9);
 for(const rgb of [[1,0.75,0.05],[1,0.92,0.8],[0.1,0.15,0.03],[0.9,0.3,0.35]]) assert.equal(mask(rgb),0);
});


test('photo preference is saved atomically with color and survives a provider restart',()=>{
 const h=provider('emerald');
 h.render().saveAppearance('navy','kuwe-photo-test.jpg');
 assert.equal(provider(h.read()).render().photo,'kuwe-photo-test.jpg');
 assert.equal(provider(h.read()).render().color,'navy');
 h.fail();assert.throws(()=>h.render().saveAppearance('purple',null));
 assert.equal(h.render().photo,'kuwe-photo-test.jpg');assert.equal(h.render().color,'navy');
 assert.throws(()=>provider(null).render().saveAppearance('blue','../private.jpg'));
});
test('choosing an image goes directly to preview, while Cancel and viewer removal preserve Save behavior',async()=>{
 const h=customizer();
 h.render().find(node=>node.props.label==='Add image').props.onPress();await new Promise(setImmediate);
 let all=h.render();assert.equal(h.photo,null);
 assert.ok(!all.some(node=>node.type==='PhotoCropper'));
 assert.equal(all.find(node=>node.type==='PhotoWallet').props.photo,'kuwe-photo-draft-1.jpg');
 all.find(node=>node.props.label==='Cancel').props.onPress();h.render();
 assert.ok(h.deleted.includes('kuwe-photo-draft-1.jpg'));assert.equal(h.photo,null);
 h.open();h.render();h.render().find(node=>node.props.label==='Add image').props.onPress();await new Promise(setImmediate);
 all=h.render();assert.equal(all.find(node=>node.props.label==='Remove image'),undefined);
 all.find(node=>node.props.label==='Save').props.onPress();h.render();
 assert.equal(h.photo,'kuwe-photo-draft-2.jpg');assert.ok(!h.deleted.includes(h.photo));
 h.open();h.render();all=h.render();
 all.find(node=>node.type==='PhotoWallet').props.onPhotoPress();all=h.render();
 all.find(node=>node.type==='PhotoViewer').props.onRemove();all=h.render();
 assert.ok(all.some(node=>node.props.label==='Add image'));
 assert.equal(h.photo,'kuwe-photo-draft-2.jpg');
 all.find(node=>node.props.label==='Save').props.onPress();
 assert.equal(h.photo,null);assert.ok(h.deleted.includes('kuwe-photo-draft-2.jpg'));
});

test('crop metadata survives restart and old photos receive a centered crop',()=>{
 const h=provider(null), crop={zoom:2,x:0.4,y:-0.5};
 h.render().saveAppearance('navy','kuwe-photo-test.jpg',crop);
 assert.equal(JSON.stringify(provider(h.read()).render().crop),JSON.stringify(crop));
 h.render().setColor('teal');assert.equal(JSON.stringify(h.render().crop),JSON.stringify(crop));
 const old=provider(JSON.stringify({color:'purple',photo:'kuwe-photo-old.jpg'})).render();
 assert.equal(old.photo,'kuwe-photo-old.jpg');assert.equal(JSON.stringify(old.crop),JSON.stringify({zoom:1,x:0,y:0}));
});


test('color taps preserve the selected preview pose without saving',()=>{
 const h=customizer();h.render();let all=h.render();
 all.find(node=>node.props.accessibilityLabel==='Emerald').props.onPress();all=h.render();
 const first=all.find(node=>node.type==='PhotoWallet').props.expression;
 all.find(node=>node.props.accessibilityLabel==='Emerald').props.onPress();all=h.render();
 assert.equal(all.find(node=>node.type==='PhotoWallet').props.expression,first);
 assert.equal(h.color,'purple');assert.equal(h.saved.length,0);
});


test('pose, color and photo survive restart together and replacing a photo preserves the pose',()=>{
 const h=provider(null);
 h.render().saveAppearance('teal','kuwe-photo-test.jpg',undefined,'holding-coin');
 const saved=provider(h.read());assert.equal(saved.render().pose,'holding-coin');
 saved.render().saveAppearance('navy','kuwe-photo-next.jpg');
 assert.equal(provider(saved.read()).render().pose,'holding-coin');
 assert.equal(provider(JSON.stringify({color:'teal',pose:'invalid'})).render().pose,'friendly');
 assert.throws(()=>h.render().saveAppearance('teal',null,undefined,'invalid'));
});

test('pose selection with a photo is saved and restored independently of color',()=>{
 const h=customizer('kuwe-photo-test.jpg');h.render();let all=h.render();
 all.find(node=>node.props.accessibilityLabel==='Emerald').props.onPress();all=h.render();
 const first=all.find(node=>node.type==='PhotoWallet').props.expression;
 all.find(node=>node.props.accessibilityLabel==='Emerald').props.onPress();all=h.render();
 all.find(node=>node.props.accessibilityLabel==='Choose pose: Sitting').props.onPress();all=h.render();
 const selected=all.find(node=>node.type==='PhotoWallet').props.expression;assert.equal(selected,'holding-coin');
 all.find(node=>node.props.label==='Save').props.onPress();h.render();
 assert.equal(h.pose,selected);assert.equal(h.photo,'kuwe-photo-test.jpg');
 h.open();h.render();all=h.render();assert.equal(all.find(node=>node.type==='PhotoWallet').props.expression,selected);
 all.find(node=>node.props.accessibilityLabel==='Navy').props.onPress();all=h.render();
 all.find(node=>node.props.label==='Cancel').props.onPress();h.render();
 assert.equal(h.pose,selected);assert.equal(h.color,'emerald');
});


test('Customize opens the photo in one modal and returning preserves draft color and pose',()=>{
 const h=customizer('kuwe-photo-test.jpg');h.render();let all=h.render();
 all.find(node=>node.props.accessibilityLabel==='Emerald').props.onPress();all=h.render();
 const preview=all.find(node=>node.type==='PhotoWallet').props;
 preview.onPhotoPress();all=h.render();
 const modal=all.find(node=>node.type==='Modal'),viewer=all.find(node=>node.type==='PhotoViewer');
 assert.equal(all.filter(node=>node.type==='Modal').length,1);
 assert.equal(modal.props.children.type,'PhotoViewer');assert.equal(viewer.props.embedded,true);
 assert.equal(viewer.props.color,'emerald');assert.equal(viewer.props.photo,'kuwe-photo-test.jpg');assert.ok(!all.some(node=>node.type==='PhotoWallet'));
 viewer.props.onBusyChange(true);all=h.render();all.find(node=>node.type==='Modal').props.onRequestClose();
 assert.ok(h.render().some(node=>node.type==='PhotoViewer'));
 viewer.props.onBusyChange(false);all=h.render();all.find(node=>node.type==='Modal').props.onRequestClose();all=h.render();
 assert.ok(!all.some(node=>node.type==='PhotoViewer'));
 const restored=all.find(node=>node.type==='PhotoWallet').props;
 assert.equal(restored.color,'emerald');assert.equal(restored.expression,preview.expression);assert.equal(restored.photo,preview.photo);
 assert.equal(h.saved.length,0);assert.equal(h.deleted.length,0);
});

test('replacing a photo in Customize remains a draft and Cancel preserves the saved image',()=>{
 const h=customizer('kuwe-photo-saved.jpg');h.render();let all=h.render();
 all.find(node=>node.type==='PhotoWallet').props.onPhotoPress();all=h.render();
 const viewer=all.find(node=>node.type==='PhotoViewer');
 viewer.props.onReplace('kuwe-photo-next.jpg',{zoom:1,x:0,y:0});viewer.props.onClose();all=h.render();
 assert.equal(all.find(node=>node.type==='PhotoWallet').props.photo,'kuwe-photo-next.jpg');
 assert.equal(h.photo,'kuwe-photo-saved.jpg');
 all.find(node=>node.props.label==='Cancel').props.onPress();h.render();
 assert.ok(h.deleted.includes('kuwe-photo-next.jpg'));assert.ok(!h.deleted.includes('kuwe-photo-saved.jpg'));
 assert.equal(h.photo,'kuwe-photo-saved.jpg');assert.equal(h.saved.length,0);
});


test('the vertical picker has outline thumbnails and pose selection survives color changes',()=>{
 const h=customizer();h.render();let all=h.render();
 const picker=all.find(node=>node.props.testID==='kuwe-pose-picker');
 assert.equal(picker.props.horizontal,undefined);assert.equal(picker.props.nestedScrollEnabled,true);assert.ok(picker.props.style.height<=190);
 const thumbnails=all.filter(node=>node.type==='Kuwe');assert.equal(thumbnails.length,6);assert.ok(thumbnails.every(node=>node.props.outline===true));
 all.find(node=>node.props.accessibilityLabel==='Choose pose: Think').props.onPress();all=h.render();
 all.find(node=>node.props.accessibilityLabel==='Navy').props.onPress();all=h.render();
 assert.equal(all.find(node=>node.type==='PhotoWallet').props.expression,'thinking');assert.equal(all.find(node=>node.type==='PhotoWallet').props.color,'navy');
 assert.equal(all.find(node=>node.props.accessibilityLabel==='Choose pose: Think').props.accessibilityState.checked,true);
 all.find(node=>node.props.label==='Cancel').props.onPress();h.render();assert.equal(h.pose,'friendly');assert.equal(h.color,'purple');
});

test('pose outline filters remove body colors and keep linework visible in both themes',()=>{
 for(const color of ['#58665C','#B2BDB4']){
  const matrix=appearance.kuweOutlineMatrix(color);
  const alpha=([r,g,b,a])=>Math.max(0,Math.min(1,matrix[15]*r+matrix[16]*g+matrix[17]*b+matrix[18]*a));
  assert.equal(alpha([0.65,0.78,0.45,1]),0);assert.equal(alpha([1,0.75,0.05,1]),0);assert.equal(alpha([0,0,0,0]),0);assert.equal(alpha([0.1,0.15,0.03,1]),1);
  assert.ok(matrix[4]>0&&matrix[9]>0&&matrix[14]>0);
 }
});
