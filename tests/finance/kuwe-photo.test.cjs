const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ts=require('typescript');
const domainModule={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/domain/kuwe-appearance.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,domainModule);
const domain=domainModule.exports;
function photos({cancel=false,copyFails=false,decodeFails=false,saveFails=false,web=false,mime='image/jpeg',size=1024,outputSize=500,unknownSize=false,width=1200,height=900,missingDimensions=false}={}){
 const copied=[],deleted=[],resized=[],saved=[];let options,inputRemoved=0,contextReleased=0,imageReleased=0;
 const sourceUri='file:///gallery/original',cacheUri='file:///cache/optimized';
 const files=new Map([[sourceUri,size],[cacheUri,outputSize]]);
 class File {
  constructor(folder,name){this.uri=typeof folder==='string'?folder:folder.uri+name;}
  get size(){if(this.uri===sourceUri&&unknownSize)throw Error('unknown size');return files.get(this.uri)??0;}
  get exists(){return files.has(this.uri);}
  async copy(file){copied.push({from:this.uri,to:file.uri});files.set(file.uri,this.size);if(copyFails)throw Error('full');}
  delete(){deleted.push(this.uri);files.delete(this.uri);}
 }
 class Directory{constructor(parent,name){this.uri=parent.uri+name+'/';}create(){}}
 const image={async saveAsync(value){saved.push(value);if(saveFails)throw Error('unsupported format');return{uri:cacheUri,width:2048,height:1536};},release(){imageReleased++;}};
 const context={resize(value){resized.push(value);return this;},async renderAsync(){if(decodeFails)throw Error('invalid image');return image;},release(){contextReleased++;}};
 const document={createElement:()=>({files:[{size}],style:{},remove(){inputRemoved++;},click(){if(cancel)this.oncancel();else this.onchange();}}),body:{appendChild(){}}};
 class FileReader{readAsDataURL(){this.result='data:'+mime+';base64,YWJj';this.onload();}}
 const sandbox={exports:{},document,FileReader,require(name){
  if(name==='react-native')return{Platform:{OS:web?'web':'android'},Image:{getSize:async()=>{if(decodeFails)throw Error('invalid image');return{width,height};}}};
  if(name==='expo-image-picker')return{launchImageLibraryAsync:async value=>{options=value;return cancel?{canceled:true,assets:null}:{canceled:false,assets:[{uri:sourceUri,width:missingDimensions?0:width,height:missingDimensions?0:height,fileSize:unknownSize?undefined:size,mimeType:mime}]};}};
  if(name==='expo-image-manipulator')return{ImageManipulator:{manipulate:uri=>{assert.equal(uri,sourceUri);return context;}},SaveFormat:{JPEG:'jpeg',PNG:'png'}};
  if(name==='expo-file-system/legacy')return{documentDirectory:'file:///private/',deleteAsync:async uri=>{deleted.push(uri);files.delete(uri);}};
  if(name==='expo-file-system')return{File,Directory,Paths:{document:{uri:'file:///private/'}}};
  if(name==='./domain/kuwe-appearance')return domain;
  if(name==='expo-crypto')return{randomUUID:()=> 'test-id'};
  throw Error('Unexpected dependency: '+name);
 }};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/kuwe-photo.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,sandbox);
 return{...sandbox.exports,copied,deleted,resized,saved,get options(){return options;},get contextReleased(){return contextReleased;},get imageReleased(){return imageReleased;},get inputRemoved(){return inputRemoved;}};
}

test('gallery selection stores an optimized private copy without cropping or changing the original',async()=>{
 const h=photos({size:12*1024*1024,width:6000,height:4000});
 const file=await h.chooseKuwePhoto();
 assert.equal(file,'kuwe-photo-test-id.jpg');
 assert.equal(JSON.stringify(h.options),JSON.stringify({mediaTypes:['images'],allowsEditing:false,allowsMultipleSelection:false,quality:1,exif:false,base64:false}));
 assert.equal(JSON.stringify(h.resized),JSON.stringify([{width:2048}]));
 assert.equal(h.saved[0].format,'jpeg');assert.equal(h.saved[0].compress,0.82);
 assert.deepEqual(h.copied,[{from:'file:///cache/optimized',to:'file:///private/kuwe-photos/'+file}]);
 assert.deepEqual(h.deleted,['file:///cache/optimized']);
 assert.equal(h.contextReleased,1);assert.equal(h.imageReleased,1);
 assert.equal(h.kuwePhotoUri(file),'file:///private/kuwe-photos/'+file);
 await h.removeKuwePhoto(file);await h.removeKuwePhoto('../database.db');
 assert.ok(h.deleted.includes('file:///private/kuwe-photos/'+file));
 assert.ok(!h.deleted.includes('file:///gallery/original'));
});

test('transparent formats stay PNG, ordinary HEIC photos become JPEG, and proportions are preserved',async()=>{
 for(const mime of ['image/png','image/webp','image/gif','']){
  const h=photos({mime,width:3000,height:5000});
  assert.equal(await h.chooseKuwePhoto(),'kuwe-photo-test-id.png');
  assert.equal(h.saved[0].format,'png');assert.equal(h.saved[0].compress,1);
  assert.equal(JSON.stringify(h.resized),JSON.stringify([{height:2048}]));
 }
 const heic=photos({mime:'image/heic'});assert.equal(await heic.chooseKuwePhoto(),'kuwe-photo-test-id.jpg');
 assert.equal(heic.resized.length,0,'small photos are never enlarged');
 const small=photos({unknownSize:true,missingDimensions:true});assert.equal(await small.chooseKuwePhoto(),'kuwe-photo-test-id.jpg');
});

test('cancel, size limits, decoding failures and interrupted copies preserve existing photos',async()=>{
 const cancel=photos({cancel:true});assert.equal(await cancel.chooseKuwePhoto(),null);assert.equal(cancel.copied.length,0);
 const large=photos({size:31*1024*1024});await assert.rejects(large.chooseKuwePhoto(),/30 MB/);assert.equal(large.copied.length,0);
 for(const config of [{width:12001},{width:9000,height:8000},{size:0}]){
  const h=photos(config);await assert.rejects(h.chooseKuwePhoto());assert.equal(h.contextReleased,0);
 }
 for(const config of [{decodeFails:true},{saveFails:true},{copyFails:true},{outputSize:0},{outputSize:11*1024*1024}]){
  const h=photos(config);await assert.rejects(h.chooseKuwePhoto(),/Choose /);
  assert.equal(h.contextReleased,1);assert.ok(!h.deleted.includes('file:///gallery/original'));
  if(config.copyFails){assert.ok(h.deleted.includes('file:///private/kuwe-photos/kuwe-photo-test-id.jpg'));}
  if(!config.decodeFails&&!config.saveFails)assert.ok(h.deleted.includes('file:///cache/optimized'));
 }
});

test('older JPG PNG WebP and browser photo preferences remain usable without conversion',()=>{
 const h=photos();
 for(const ext of ['jpg','png','webp'])assert.equal(h.kuwePhotoUri('kuwe-photo-old.'+ext),'file:///private/kuwe-photos/kuwe-photo-old.'+ext);
 assert.equal(h.kuwePhotoUri('data:image/png;base64,YWJj'),'data:image/png;base64,YWJj');
 assert.equal(h.kuwePhotoUri('../database.db'),undefined);
 assert.equal(h.copied.length,0);
});

test('browser file selection keeps bounded data URLs and cleans up its input',async()=>{
 for(const mime of ['image/jpeg','image/png','image/webp']){
  const h=photos({web:true,mime});const photo=await h.chooseKuwePhoto();
  assert.equal(photo,'data:'+mime+';base64,YWJj');assert.equal(h.kuwePhotoUri(photo),photo);
  assert.equal(h.copied.length,0);assert.equal(h.inputRemoved,1);
 }
 const cancel=photos({web:true,cancel:true});assert.equal(await cancel.chooseKuwePhoto(),null);assert.equal(cancel.inputRemoved,1);
 const large=photos({web:true,size:2_000_000});await assert.rejects(large.chooseKuwePhoto(),/smaller/);assert.equal(large.inputRemoved,1);
 assert.equal(domain.isKuwePhoto('https://example.com/photo.jpg'),false);
 assert.equal(domain.isKuwePhoto('kuwe-photo-../private.png'),false);
});
