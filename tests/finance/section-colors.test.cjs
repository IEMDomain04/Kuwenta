const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const vm=require('node:vm');
const sandbox={exports:{},require:name=>name==='react-native'?{Platform:{select:values=>values.default}}:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/constants/theme.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,sandbox);
const {Colors}=sandbox.exports;
const luminance=hex=>hex.slice(1).match(/../g).map(channel=>parseInt(channel,16)/255).map(value=>value<=0.04045?value/12.92:((value+0.055)/1.055)**2.4).reduce((sum,value,index)=>sum+value*[0.2126,0.7152,0.0722][index],0);
const contrast=(a,b)=>{const x=luminance(a),y=luminance(b);return(Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);};

test('section accents are distinct and readable in light and dark mode',()=>{
 const keys=['income','expense','expectedIncome','paymentsDue','transfer','savings'];
 for(const [mode,colors] of Object.entries(Colors)){
  assert.equal(new Set(keys.map(key=>colors[key])).size,keys.length);
  for(const key of keys){
   assert.ok(contrast(colors[key],colors.backgroundElement)>=4.5,mode+' '+key+' on card');
   assert.ok(contrast(colors[key],colors.backgroundSelected)>=3,mode+' '+key+' selected icon');
  }
  assert.ok(contrast(colors.text,colors.secondaryBackground)>=4.5,mode+' cancel text');
  assert.notEqual(colors.secondaryBackground,colors.background);
  assert.ok(contrast(colors.savings,colors.savingsSurface)>=4.5);
  assert.ok(contrast(colors.transfer,colors.transferSurface)>=4.5);
 }
});
