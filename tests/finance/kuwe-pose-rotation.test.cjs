const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ts=require('typescript');
const settle=()=>new Promise(setImmediate);
function harness(enabled=true,savedPose='friendly'){
 let effect,resolve,app,motion,pose,removed=0,id=0;
 const timers=new Map();
 const sandbox={exports:{},setInterval:(fn,delay)=>{assert.equal(delay,16000);timers.set(++id,fn);return id;},clearInterval:key=>timers.delete(key),require(name){
  if(name==='react')return{useCallback:fn=>fn,useState:initial=>{pose=initial;return[pose,update=>pose=typeof update==='function'?update(pose):update];}};
  if(name==='expo-router')return{useFocusEffect:fn=>effect=fn};
  if(name==='react-native')return{
   AppState:{currentState:'active',addEventListener:(_,fn)=>{app=fn;return{remove(){removed++;}};}},
   AccessibilityInfo:{isReduceMotionEnabled:()=>new Promise(done=>resolve=done),addEventListener:(_,fn)=>{motion=fn;return{remove(){removed++;}};}}
  };
  throw Error(name);
 }};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/components/shared/use-home-kuwe-pose.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,sandbox);
 sandbox.exports.useHomeKuwePose(enabled,savedPose);const cleanup=effect();
 return{resolve:value=>resolve(value),background:()=>app('background'),foreground:()=>app('active'),motion:value=>motion(value),tick:()=>[...timers.values()].forEach(fn=>fn()),cleanup,get pose(){return pose;},get timers(){return timers.size;},get removed(){return removed;}};
}

test('Home changes pose every 16 seconds only in the foreground and cleans up on blur',async()=>{
 const h=harness();assert.equal(h.timers,0);h.resolve(false);await settle();assert.equal(h.timers,1);
 const first=h.pose;h.tick();assert.notEqual(h.pose,first);
 h.background();assert.equal(h.timers,0);h.foreground();assert.equal(h.timers,1);
 h.foreground();assert.equal(h.timers,1);
 h.cleanup();assert.equal(h.timers,0);assert.equal(h.removed,2);
});

test('Home respects reduced motion and ignores a late query after leaving the page',async()=>{
 const h=harness();h.resolve(true);await settle();assert.equal(h.timers,0);
 h.motion(false);assert.equal(h.timers,1);h.motion(true);assert.equal(h.timers,0);h.cleanup();
 const late=harness();late.cleanup();late.resolve(false);await settle();assert.equal(late.timers,0);
 const changed=harness();changed.motion(true);changed.resolve(false);await settle();assert.equal(changed.timers,0);changed.cleanup();
});

test('Home does not start pose work when hidden, showing a photo, or customizing',()=>{
 const h=harness(false);assert.equal(h.timers,0);assert.equal(h.cleanup,undefined);assert.equal(h.removed,0);
});


test('Home starts with the saved pose, then rotates without repeating it',async()=>{
 const h=harness(true,'holding-coin');assert.equal(h.pose,'holding-coin');
 h.resolve(false);await settle();h.tick();assert.notEqual(h.pose,'holding-coin');h.cleanup();
});
