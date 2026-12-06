const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
test('Kuwe uses one stable visible frame without a second entrance animation',()=>{
 const sandbox={exports:{},require(name){if(name==='react-native')return{View:'View'};if(name==='react/jsx-runtime')return{jsx:(type,props)=>({type,props})};throw Error(name);}};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/components/shared/kuwe-entrance.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,sandbox);
 const tree=sandbox.exports.KuweEntrance({children:'Kuwe'});assert.equal(tree.props.children,'Kuwe');assert.equal(tree.props.style.transform,undefined);assert.equal(tree.props.style.opacity,undefined);
});
