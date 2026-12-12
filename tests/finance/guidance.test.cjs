const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),ts=require('typescript');
const {cash}=require('./fixtures.cjs');
const {serializeBackup,parseBackup}=require('../../.expo/finance-tests/backup/backup.js');
const {restoreBackup}=require('../../.expo/finance-tests/storage/backup.js');
function preferencesDb(){
 const preferences=new Map([['displayName','Existing user'],['homeVisualizations','[]']]);let writes=0;
 const db={preferences,get writes(){return writes;},async withExclusiveTransactionAsync(fn){const before=new Map(preferences);try{await fn(db);}catch(e){preferences.clear();for(const [k,v]of before)preferences.set(k,v);throw e;}},async getFirstAsync(sql){const key=sql.match(/key = '([^']+)'/)?.[1];return preferences.has(key)?{value:preferences.get(key)}:null;},async runAsync(sql,...args){writes++;if(sql==='DELETE FROM preferences')preferences.clear();const key=sql.match(/VALUES \('([^']+)'/)?.[1];if(key)preferences.set(key,args[0]);},async getAllAsync(){return[];}};
 return db;
}
test('old restores retain the existing name and intentionally empty visuals and keep onboarding complete',async()=>{
 const db=preferencesDb();await restoreBackup(db,parseBackup(serializeBackup(cash,[])));
 assert.equal(db.preferences.get('displayName'),'Existing user');assert.equal(db.preferences.get('homeVisualizations'),'[]');assert.equal(db.preferences.get('cashSetupComplete'),'1');
});
test('new restores restore saved choices, and malformed preferences cause no writes',async()=>{
 const preferences={version:1,displayName:'Ana',homeVisualizations:['balances'],guidance:{version:1,seenTips:['transfer'],reminderOfferSeen:true}};
 const backup=parseBackup(serializeBackup(cash,[],undefined,[],[],[],[],[],[],[],preferences));
 const db=preferencesDb();await restoreBackup(db,backup);
 assert.equal(db.preferences.get('displayName'),'Ana');assert.deepEqual(require('../../.expo/finance-tests/reporting/home-visualizations.js').readHomeVisualizations(db.preferences.get('homeVisualizations')),['balances']);
 const invalid={...backup,preferences:{...preferences,version:99}};const untouched=preferencesDb();
 await assert.rejects(restoreBackup(untouched,invalid));assert.equal(untouched.writes,0);
});
test('contextual tips dismiss persistently and are suppressed for already-used features',()=>{
 const saved=new Map();const localStorage={getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value)};
 const guidance={exports:{},localStorage};vm.runInNewContext(fs.readFileSync('.expo/finance-tests/domain/guidance.js','utf8'),guidance);
 let cursor=0;const hooks=[];const jsx=(type,props)=>({type,props});
 const box={exports:{},require(name){if(name==='react')return{useState:initial=>{const i=cursor++;if(!(i in hooks))hooks[i]=initial;return[hooks[i],v=>hooks[i]=v];},useEffect:fn=>fn()};if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};if(name==='react-native')return{View:'View',Pressable:'Button'};if(name==='@react-native-vector-icons/ionicons')return{Ionicons:'Icon'};if(name==='@/components/themed-text')return{ThemedText:'Text'};if(name==='@/hooks/use-theme')return{useTheme:()=>({})};if(name==='../../domain/guidance')return guidance.exports;throw Error(name);}};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/components/shared/contextual-tip.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,box);
 const tip=box.exports.ContextualTip({id:'transfer'});tip.props.children.find(n=>n.type==='Button').props.onPress();cursor=0;
 assert.equal(box.exports.ContextualTip({id:'transfer'}),null);hooks.length=0;cursor=0;
 assert.equal(box.exports.ContextualTip({id:'goals',used:true}),null);
 assert.ok(guidance.exports.loadGuidance().seenTips.includes('goals'));
});
