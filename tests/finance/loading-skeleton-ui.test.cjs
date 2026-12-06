const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ts=require('typescript');
const appearance=require('../../.expo/finance-tests/domain/kuwe-appearance.js');
const jsx=(type,props)=>({type,props});
function compile(file){return ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;}
function nodes(tree){const result=[];function walk(node){if(Array.isArray(node))return node.forEach(walk);if(!node?.props)return;result.push(node);walk(node.props.children);}walk(tree);return result;}
function mascot(color){
 let cursor=0;let slots=[];
 const sandbox={exports:{},require(name){
  if(name==='react')return{useId:()=>':kuwe:',useState:initial=>{const i=cursor++;if(!(i in slots))slots[i]=initial;return[slots[i],value=>slots[i]=value];}};
  if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};
  if(name==='react-native')return{View:'View'};
  if(name==='@/hooks/use-theme')return{useTheme:()=>({textSecondary:'#58665C'})};
  if(name==='./image-reveal')return{FadingImage:'Image'};
  if(name==='expo-image')return{Image:'Image'};
  if(name==='react-native-svg')return{__esModule:true,default:'Svg',Defs:'Defs',Filter:'Filter',FeColorMatrix:'Matrix',FeComposite:'Composite',Image:'SvgImage'};
  if(name==='./loading-skeleton')return{KuweSkeleton:'Skeleton'};
  if(name==='@/hooks/kuwe-appearance')return{useKuweAppearance:()=>({color})};
  if(name==='../../domain/kuwe-appearance')return appearance;
  if(name.endsWith('.png'))return name;
  throw Error(name);
 }};
 vm.runInNewContext(compile('src/features/finance/components/shared/kuwe-image.tsx'),sandbox);
 return{render:props=>{cursor=0;return sandbox.exports.KuweImage(props);},remount:()=>{slots=[];}};
}

test('bundled Kuwe keeps a fixed frame without a backdrop that can linger behind artwork',()=>{
 for(const color of ['blue','teal']){
  const h=mascot(color),style={width:80,height:94};
  for(const expression of ['friendly','thinking','covering-eyes']){
   const tree=h.render({style,expression});assert.equal(tree.props.style,style);
   assert.ok(!nodes(tree).some(node=>node.type==='Skeleton'));
  }
 }
});

test('startup skeleton uses the Home header and a reserved Kuwe frame without exposing amounts or actions',()=>{
 const sandbox={exports:{},require(name){
  if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};
  if(name==='react-native')return{View:'View',useWindowDimensions:()=>({fontScale:1})};
  if(name==='expo-linear-gradient')return{LinearGradient:'Gradient'};
  if(name==='@/hooks/use-theme')return{useTheme:()=>({})};
  if(name==='../shared/ui')return{FinanceScreen:'Screen'};
  if(name==='../shared/loading-skeleton')return{KuweSkeleton:'KuweSkeleton',SkeletonBlock:'Skeleton'};
  throw Error(name);
 }};
 vm.runInNewContext(compile('src/features/finance/components/home/home-loading-skeleton.tsx'),sandbox);
 const tree=sandbox.exports.HomeLoadingSkeleton(),all=nodes(tree);
 assert.equal(tree.props.accessibilityRole,'progressbar');assert.equal(all.find(node=>node.type==='Screen').props.title,'Home');
 const frame=all.find(node=>node.props.children?.type==='KuweSkeleton');
 assert.equal(frame.props.style.width,260);assert.equal(frame.props.style.aspectRatio,1/0.88);
 assert.ok(all.every(node=>node.type!=='Button'&&node.type!=='Text'));
});
