const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ts=require('typescript');
function compile(file){return ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;}
function nodes(tree){const all=[];function walk(node){if(Array.isArray(node))return node.forEach(walk);if(!node?.props)return;all.push(node);walk(node.props.children);}walk(tree);return all;}
function stateHarness(file,extra){let cursor=0;const slots=[];const jsx=(type,props)=>({type,props});
 const react={useCallback:fn=>fn,useMemo:fn=>fn(),useEffect:()=>{},useRef:value=>{const i=cursor++;return slots[i]??(slots[i]={current:value});},useState:initial=>{const i=cursor++;if(!(i in slots))slots[i]=initial;return[slots[i],value=>slots[i]=typeof value==='function'?value(slots[i]):value];}};
 const sandbox={exports:{},require(name){
  if(name==='react')return react;
  if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};
  if(name==='react-native')return{View:'View',Pressable:'Button',Modal:'Modal',PanResponder:{create:config=>({panHandlers:config})}};
  if(name==='@/components/themed-text')return{ThemedText:'Text'};
  if(name==='@/hooks/use-theme')return{useTheme:()=>({})};
  if(name==='../../domain/kuwe-photo-layout')return require('../../.expo/finance-tests/domain/kuwe-photo-layout.js');
  return extra(name);
 }};
 vm.runInNewContext(compile(file),sandbox);
 return{render:(name,props)=>{cursor=0;return sandbox.exports[name](props);}};
}
test('covered-eyes Kuwe keeps the cropped photo and its viewing control visible',()=>{
 let opened=0,stopped=0;
 const h=stateHarness('src/features/finance/components/shared/kuwe-photo-wallet.tsx',name=>{
  if(name.endsWith('.png'))return name;
  if(name==='./kuwe-press')return{KuwePress:'Press'};
  if(name==='./kuwe-image')return{KuweImage:'Kuwe'};
  if(name==='./kuwe-cropped-photo')return{KuweCroppedPhoto:'Crop'};
  if(name==='../../kuwe-photo')return{kuwePhotoUri:photo=>'file:///'+photo};
  throw Error(name);
 });
 const props={photo:'kuwe-photo-test.jpg',hidden:true,compact:true,crop:{zoom:2,x:0.5,y:0},onPhotoPress:()=>opened++};
 let all=nodes(h.render('KuwePhotoWallet',props));
 assert.equal(all.find(node=>node.type==='Kuwe').props.expression,'covering-eyes');
 assert.equal(all.find(node=>node.type==='Crop').props.crop.zoom,2);
 assert.ok(all.findIndex(node=>node.type==='Kuwe')<all.findIndex(node=>node.type==='Crop'),'rear flap stays behind the photo');
 assert.ok(all.findIndex(node=>node.type==='Kuwe'&&node.props.asset?.endsWith('-front.png'))>all.findIndex(node=>node.type==='Crop'),'front pocket covers the lower photo');
 assert.ok(all.some(node=>node.props.children==='Press to view'));
 all.find(node=>node.props.accessibilityLabel==="Open Kuwe's photo").props.onPress({stopPropagation(){stopped++;}});
 assert.equal(opened,1);assert.equal(stopped,1);
 all.find(node=>node.type==='Crop').props.onError();all=nodes(h.render('KuwePhotoWallet',props));
 assert.ok(all.some(node=>node.props.accessibilityLabel==="Open Kuwe's photo"));
});
test('pinch and drag zoom stay bounded and Reset returns the complete wallet',()=>{
 const limits=scale=>({x:100*(scale-1),y:50*(scale-1)});
 const h=stateHarness('src/features/finance/components/shared/use-wallet-zoom.tsx',name=>{throw Error(name);});
 const render=()=>h.render('useWalletZoom',limits);
 const event=points=>({nativeEvent:{touches:points.map(([pageX,pageY])=>({pageX,pageY}))}});
 let zoom=render();zoom.handlers.onPanResponderGrant(event([[0,0],[100,0]]));zoom.handlers.onPanResponderMove(event([[0,0],[200,0]]));
 zoom=render();assert.equal(zoom.value.scale,2);assert.ok(Math.abs(zoom.value.x)<=100);
 zoom.zoomBy(100);zoom=render();assert.equal(zoom.value.scale,4);
 zoom.handlers.onPanResponderGrant(event([[0,0]]));zoom.handlers.onPanResponderMove(event([[9999,9999]]));
 zoom=render();assert.equal(zoom.value.x,300);assert.equal(zoom.value.y,150);
 zoom.reset();zoom=render();assert.equal(JSON.stringify(zoom.value),JSON.stringify({scale:1,x:0,y:0}));
});


test('wallet captures the first finger and keeps its responder when a second finger joins',()=>{
 const h=stateHarness('src/features/finance/components/shared/use-wallet-zoom.tsx',name=>{throw Error(name);});
 let limits=scale=>({x:100*(scale-1),y:50*(scale-1)});
 const render=()=>h.render('useWalletZoom',limits);
 const event=points=>({nativeEvent:{touches:points.map(([pageX,pageY])=>({pageX,pageY}))}});
 let zoom=render();const responder=zoom.handlers;
 assert.equal(responder.onStartShouldSetPanResponderCapture(),true);
 assert.equal(responder.onShouldBlockNativeResponder(),true);
 responder.onPanResponderGrant(event([[0,0]]));
 responder.onPanResponderStart(event([[0,0],[100,0]]));
 responder.onPanResponderMove(event([[0,0],[200,0]]));
 zoom=render();assert.equal(zoom.value.scale,2);assert.equal(zoom.handlers,responder);
 responder.onPanResponderEnd(event([[200,0]]));
 responder.onPanResponderMove(event([[250,0]]));zoom=render();assert.equal(zoom.value.x,100);
 limits=scale=>({x:10*(scale-1),y:10*(scale-1)});zoom=render();assert.equal(zoom.handlers,responder);
 responder.onPanResponderMove(event([[300,0]]));zoom=render();assert.equal(zoom.value.x,10);
});


test('wallet viewer has no clipping panel and replaces an image without a crop step',async()=>{
 const replaced=[],deleted=[];let closed=0;
 const h=stateHarness('src/features/finance/components/shared/kuwe-photo-viewer.tsx',name=>{
  if(name.endsWith('.png'))return name;
  if(name==='./use-wallet-zoom')return{useWalletZoom:()=>({value:{scale:2,x:0,y:0},handlers:{},reset(){}})};
  if(name==='react-native-safe-area-context')return{SafeAreaView:'SafeArea'};
  if(name==='expo-image')return{Image:'Image'};
  if(name==='./kuwe-image')return{KuweImage:'Kuwe'};
  if(name==='@react-native-vector-icons/ionicons')return{Ionicons:'Icon'};
  if(name==='./ui')return{ActionButton:'Action'};
  if(name==='../../kuwe-photo')return{kuwePhotoUri:photo=>'file:///'+photo,chooseKuwePhoto:async()=> 'kuwe-photo-next.jpg',removeKuwePhoto:async photo=>deleted.push(photo)};
  throw Error(name);
 });
 const props={photo:'kuwe-photo-old.jpg',onClose:()=>closed++,onRemove(){},onReplace:next=>replaced.push(next)};
 for(const color of ['blue','emerald','teal','navy','purple']){
  const view=nodes(h.render('KuwePhotoViewer',{...props,color}));
  const wallet=view.find(node=>node.type==='Kuwe');assert.equal(wallet.props.color,color);assert.ok(wallet.props.asset.endsWith('wallet-open-base.png'));
  const photo=view.find(node=>node.props.accessibilityLabel==='Your saved photo');assert.equal(photo.props.source.uri,'file:///kuwe-photo-old.jpg');assert.equal(photo.props.color,undefined);
 }
 const embedded=nodes(h.render('KuwePhotoViewer',{...props,embedded:true}));
 assert.ok(!embedded.some(node=>node.type==='Modal'));
 const all=nodes(h.render('KuwePhotoViewer',props));
 assert.ok(all.some(node=>node.type==='Modal'));
 assert.ok(all.some(node=>node.props.collapsable===false&&node.props.style.overflow==='visible'));
 assert.ok(!all.some(node=>node.type==='Gradient'));
 assert.ok(all.some(node=>node.props.accessibilityLabel==='Reset zoom'));
 all.find(node=>node.props.label==='Replace image').props.onPress();await new Promise(setImmediate);
 assert.deepEqual(replaced,['kuwe-photo-next.jpg']);assert.equal(closed,1);assert.equal(deleted.length,0);
});


test('attached photos keep all selected poses and remain pressable, with privacy taking priority',()=>{
 let opened=0;
 const h=stateHarness('src/features/finance/components/shared/kuwe-photo-wallet.tsx',name=>{
  if(name.endsWith('.png'))return name;
  if(name==='./kuwe-press')return{KuwePress:'Press'};
  if(name==='./kuwe-image')return{KuweImage:'Kuwe'};
  if(name==='./kuwe-cropped-photo')return{KuweCroppedPhoto:'Photo'};
  if(name==='../../kuwe-photo')return{kuwePhotoUri:photo=>'file:///'+photo};
  throw Error(name);
 });
 for(const expression of ['friendly','encouraging','concerned','celebrating','coin-wink','waving','thinking','holding-coin']){
  const props={photo:'kuwe-photo-test.jpg',expression,onPhotoPress:()=>opened++};
  const all=nodes(h.render('KuwePhotoWallet',props));
  assert.equal(all.find(node=>node.type==='Kuwe').props.expression,expression);
  const layers=all.filter(node=>node.type==='Kuwe');
  assert.equal(layers.length,2);
  assert.ok(layers[0].props.asset.includes('/layers/rear-'));
  assert.ok(layers[1].props.asset.endsWith('-front.png'));
  assert.equal(layers[1].props.color,layers[0].props.color);
  assert.equal(layers[1].props.expression,expression);
  assert.equal(layers[1].props.pocketClip,undefined);
  assert.ok(all.findIndex(node=>node.type==='Kuwe'&&node.props.asset?.endsWith('-front.png'))>all.findIndex(node=>node.type==='Photo'));
  assert.ok(all.some(node=>node.type==='Photo'));
  all.find(node=>node.props.accessibilityLabel==="Open Kuwe's photo").props.onPress({stopPropagation(){}});
  const hidden=nodes(h.render('KuwePhotoWallet',{...props,hidden:true}));
  assert.equal(hidden.find(node=>node.type==='Kuwe').props.expression,'covering-eyes');
  assert.ok(hidden.some(node=>node.type==='Photo'));
  assert.ok(hidden.some(node=>node.type==='Kuwe'&&node.props.asset?.endsWith('/covering-eyes-front.png')));
  const empty=nodes(h.render('KuwePhotoWallet',{...props,photo:null}));
  assert.equal(empty.filter(node=>node.type==='Kuwe').length,1);
  assert.equal(empty.find(node=>node.type==='Kuwe').props.asset,undefined);
 }
 assert.equal(opened,8);
});


test('double-tap toggles wallet zoom without treating drags or pinches as taps',()=>{
 const h=stateHarness('src/features/finance/components/shared/use-wallet-zoom.tsx',name=>{throw Error(name);});
 const render=()=>h.render('useWalletZoom',scale=>({x:100*(scale-1),y:50*(scale-1)}));
 const event=points=>({nativeEvent:{touches:points.map(([pageX,pageY])=>({pageX,pageY}))}});
 const handlers=render().handlers;
 const tap=(x=50,y=50)=>{handlers.onPanResponderGrant(event([[x,y]]));handlers.onPanResponderStart(event([[x,y]]));handlers.onPanResponderEnd(event([]));handlers.onPanResponderRelease();};
 tap();assert.equal(render().value.scale,1);tap();assert.equal(render().value.scale,2);
 tap();tap();assert.equal(render().value.scale,1);
 handlers.onPanResponderGrant(event([[50,50]]));handlers.onPanResponderMove(event([[80,50]]));handlers.onPanResponderRelease();
 tap(80,50);assert.equal(render().value.scale,1,'a drag cannot act as the first tap');
 render().reset();
 handlers.onPanResponderGrant(event([[0,0],[100,0]]));handlers.onPanResponderStart(event([[0,0],[100,0]]));handlers.onPanResponderMove(event([[0,0],[200,0]]));handlers.onPanResponderRelease();
 assert.equal(render().value.scale,2);tap();assert.equal(render().value.scale,2,'a pinch cannot act as the first tap');
 tap();assert.equal(render().value.scale,1);
 tap(0,0);tap(100,100);assert.equal(render().value.scale,1,'separate taps at distant positions do not zoom');
 handlers.onPanResponderTerminate();tap();assert.equal(render().value.scale,1);
});
