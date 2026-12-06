const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ts=require('typescript');
const domainModule={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/domain/kuwe-appearance.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,domainModule);
const domain=domainModule.exports;
function photos({cancel=false,copyFails=false,decodeFails=false,web=false,png=false,webp=false,invalid=false,size=1024,localSize=size,unknownSize=false,width=1200,height=900}={}){
 const copied=[],deleted=[];let options,handlesClosed=0,inputRemoved=0;
 const source={uri:'content://gallery/original',get size(){if(unknownSize)throw Error('unknown');return size;},async copy(file){copied.push({from:this.uri,to:file.uri});file.exists=true;if(copyFails)throw Error('full');}};
 class File {
  constructor(folder,name){this.uri=folder.uri+name;this.exists=false;}
  get size(){return localSize;}
  open(){return{readBytes:()=>invalid?new Uint8Array([0,1,2]):webp?new Uint8Array([82,73,70,70,0,0,0,0,87,69,66,80]):png?new Uint8Array([137,80,78,71,13,10,26,10]):new Uint8Array([255,216,255]),close(){handlesClosed++;}};}
  async move(file){this.uri=file.uri;}
  delete(){deleted.push(this.uri);this.exists=false;}
  static async pickFileAsync(value){options=value;return cancel?{canceled:true}:{canceled:false,result:source};}
 }
 class Directory{constructor(parent,name){this.uri=parent.uri+name+'/';}create(){}}
 const document={createElement:()=>({files:[{size}],style:{},remove(){inputRemoved++;},click(){if(cancel)this.oncancel();else this.onchange();}}),body:{appendChild(){}}};
 class FileReader{readAsDataURL(){this.result='data:image/'+(webp?'webp':png?'png':'jpeg')+';base64,YWJj';this.onload();}}
 const sandbox={exports:{},Uint8Array,document,FileReader,require(name){
  if(name==='react-native')return{Platform:{OS:web?'web':'android'},Image:{getSize:async()=>{if(decodeFails)throw Error('invalid image');return{width,height};}}};
  if(name==='expo-file-system/legacy')return{documentDirectory:'file:///private/',deleteAsync:async uri=>deleted.push(uri)};
  if(name==='expo-file-system')return{File,Directory,Paths:{document:{uri:'file:///private/'}},FileMode:{ReadOnly:'r'}};
  if(name==='./domain/kuwe-appearance')return domain;
  if(name==='expo-crypto')return{randomUUID:()=> 'test-id'};
  throw Error('Unexpected dependency: '+name);
 }};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/kuwe-photo.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,sandbox);
 return{...sandbox.exports,copied,deleted,get options(){return options;},get handlesClosed(){return handlesClosed;},get inputRemoved(){return inputRemoved;}};
}

test('system file picker stores a private JPG or PNG copy without new native modules',async()=>{
 for(const png of [false,true]){
  const h=photos({png,unknownSize:true});const file=await h.chooseKuwePhoto();
  assert.equal(file,'kuwe-photo-test-id.'+(png?'png':'jpg'));
  assert.equal(JSON.stringify(h.options),JSON.stringify({mimeTypes:['image/jpeg','image/png','image/webp'],multipleFiles:false}));
  assert.equal(h.copied[0].from,'content://gallery/original');assert.equal(h.handlesClosed,1);
  assert.equal(h.kuwePhotoUri(file),'file:///private/kuwe-photos/'+file);
  await h.removeKuwePhoto(file);await h.removeKuwePhoto('../database.db');
  assert.deepEqual(h.deleted,['file:///private/kuwe-photos/'+file]);
 }
});

test('cancelled selection and invalid or oversized images preserve the source and saved photo',async()=>{
 const cancel=photos({cancel:true});assert.equal(await cancel.chooseKuwePhoto(),null);assert.equal(cancel.copied.length,0);
 const large=photos({size:11*1024*1024});await assert.rejects(large.chooseKuwePhoto(),/10 MB/);assert.equal(large.copied.length,0);
 for(const options of [{copyFails:true},{decodeFails:true},{invalid:true},{unknownSize:true,localSize:11*1024*1024},{width:8193},{width:6000,height:6000},{localSize:0}]){
  const h=photos(options);await assert.rejects(h.chooseKuwePhoto());
  assert.equal(h.deleted.length,1);assert.ok(h.deleted[0].endsWith('.tmp'));
  assert.ok(!h.deleted.includes('content://gallery/original'));
 }
});

test('browser file selection keeps bounded data URLs and cleans up its input',async()=>{
 for(const png of [false,true]){
  const h=photos({web:true,png});const photo=await h.chooseKuwePhoto();
  assert.equal(photo,'data:image/'+(png?'png':'jpeg')+';base64,YWJj');assert.equal(h.kuwePhotoUri(photo),photo);
  assert.equal(h.copied.length,0);assert.equal(h.inputRemoved,1);
 }
 const cancel=photos({web:true,cancel:true});assert.equal(await cancel.chooseKuwePhoto(),null);assert.equal(cancel.inputRemoved,1);
 const large=photos({web:true,size:2_000_000});await assert.rejects(large.chooseKuwePhoto(),/smaller/);assert.equal(large.inputRemoved,1);
 assert.equal(domain.isKuwePhoto('https://example.com/photo.jpg'),false);
 assert.equal(domain.isKuwePhoto('kuwe-photo-../private.png'),false);
});


test('phone accepts images up to 10 MB in different proportions and validates WebP before saving',async()=>{
 for(const dimensions of [{width:3000,height:4000},{width:4000,height:3000},{width:2000,height:2000},{width:3000,height:5000},{width:8000,height:4000},{width:8192,height:1000}]){
  const h=photos({size:10*1024*1024,...dimensions});
  assert.equal(await h.chooseKuwePhoto(),'kuwe-photo-test-id.jpg');
 }
 const h=photos({webp:true,size:6*1024*1024});
 assert.equal(await h.chooseKuwePhoto(),'kuwe-photo-test-id.webp');
 assert.equal(h.kuwePhotoUri('kuwe-photo-test-id.webp'),'file:///private/kuwe-photos/kuwe-photo-test-id.webp');
 const broken=photos({webp:true,decodeFails:true});
 await assert.rejects(broken.chooseKuwePhoto(),/could not be opened/);
 assert.equal(broken.deleted.length,1);
});
