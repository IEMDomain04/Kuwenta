const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ts=require('typescript');
const domain=require('../../.expo/finance-tests/domain/kuwe-appearance.js');
function photos({cancel=false,copyFails=false,renderFails=false,web=false}={}){
 const copied=[],deleted=[],resized=[];let options,releases=0;
 const sandbox={exports:{},require(name){
  if(name==='react-native')return{Platform:{OS:web?'web':'android'}};
  if(name==='expo-file-system/legacy')return{documentDirectory:'file:///private/',makeDirectoryAsync:async()=>{},copyAsync:async args=>{copied.push(args);if(copyFails)throw Error('full');},deleteAsync:async uri=>deleted.push(uri)};
  if(name==='./domain/kuwe-appearance')return domain;
  if(name==='expo-image-picker')return{launchImageLibraryAsync:async value=>{options=value;return cancel?{canceled:true}:{canceled:false,assets:[{uri:'file:///gallery/original.jpg',width:4000,height:3000}]};}};
  if(name==='expo-image-manipulator')return{SaveFormat:{JPEG:'jpeg'},ImageManipulator:{manipulate:()=>({resize:value=>resized.push(value),renderAsync:async()=>{if(renderFails)throw Error('bad image');return{saveAsync:async()=>({uri:'file:///cache/resized.jpg',base64:'YWJj'}),release:()=>releases++};},release:()=>releases++})}};
  if(name==='expo-crypto')return{randomUUID:()=> 'test-id'};
  throw Error(name);
 }};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/kuwe-photo.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,sandbox);
 return{...sandbox.exports,copied,deleted,resized,get options(){return options;},get releases(){return releases;}};
}
test('chosen photos preserve the full image and save a resized private copy',async()=>{
 const h=photos();const file=await h.chooseKuwePhoto();
 assert.equal(file,'kuwe-photo-test-id.jpg');assert.equal(h.options.allowsEditing,false);
 assert.equal(h.resized[0].width,1600);
 assert.equal(h.copied[0].from,'file:///cache/resized.jpg');assert.equal(h.copied[0].to,'file:///private/kuwe-photos/'+file);
 assert.equal(h.releases,2);assert.equal(h.kuwePhotoUri(file),'file:///private/kuwe-photos/'+file);
 await h.removeKuwePhoto(file);await h.removeKuwePhoto('../database.db');
 assert.deepEqual(h.deleted,['file:///private/kuwe-photos/'+file]);
 assert.ok(!h.deleted.includes('file:///gallery/original.jpg'));
});
test('picker cancellation and processing failures preserve existing files and release resources',async()=>{
 const cancel=photos({cancel:true});assert.equal(await cancel.chooseKuwePhoto(),null);assert.equal(cancel.copied.length,0);
 const failed=photos({copyFails:true});await assert.rejects(failed.chooseKuwePhoto());assert.equal(failed.releases,2);assert.equal(failed.deleted.length,1);
 const render=photos({renderFails:true});await assert.rejects(render.chooseKuwePhoto());assert.equal(render.releases,1);
});
test('web photo storage uses a bounded JPEG data URL rather than a temporary blob',async()=>{
 const h=photos({web:true});const photo=await h.chooseKuwePhoto();assert.equal(photo,'data:image/jpeg;base64,YWJj');assert.equal(h.kuwePhotoUri(photo),photo);assert.equal(h.copied.length,0);
 assert.equal(domain.isKuwePhoto('https://example.com/photo.jpg'),false);
});
