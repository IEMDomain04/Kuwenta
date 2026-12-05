const {test}=require('node:test');
const assert=require('node:assert/strict');
const {photoPlacement,readPhotoCrop,boundZoom,KUWE_POCKET_RATIO}=require('../../.expo/finance-tests/domain/kuwe-photo-layout.js');
test('wallet crops cover the pocket at every zoom and pan without changing the original aspect ratio',()=>{
 for(const [w,h] of [[1600,900],[900,1600],[800,800]]) for(const zoom of [1,2,4]) for(const x of [-1,0,1]) for(const y of [-1,0,1]){
  const crop={zoom,x,y}, frameWidth=280, frameHeight=frameWidth/KUWE_POCKET_RATIO;
  const a=photoPlacement(w,h,frameWidth,frameHeight,crop),b=photoPlacement(w,h,frameWidth/2,frameHeight/2,crop);
  assert.ok(a.left<=1e-6&&a.top<=1e-6);
  assert.ok(a.left+a.width>=frameWidth-1e-6&&a.top+a.height>=frameHeight-1e-6);
  assert.ok(Math.abs(a.width/a.height-w/h)<1e-6);
  assert.ok(Math.abs(a.left/2-b.left)<1e-6&&Math.abs(a.top/2-b.top)<1e-6);
 }
});
test('invalid stored crops reset safely and wallet zoom is bounded',()=>{
 for(const value of [null,{}, {zoom:Infinity,x:0,y:0},{zoom:0,x:0,y:0},{zoom:5,x:0,y:0},{zoom:2,x:2,y:0}]) assert.deepEqual(readPhotoCrop(value),{zoom:1,x:0,y:0});
 assert.deepEqual(boundZoom(8,900,-900,{x:100,y:50}),{scale:4,x:100,y:-50});
 assert.throws(()=>photoPlacement(0,200,100,100,{zoom:1,x:0,y:0}));
});
