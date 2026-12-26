 // B reads, signals A to commit, and yields an event-loop turn. Assert commit order in both cases.
import {flowChart,FlowChartExecutor,refuseAnswer} from 'footprintjs';
import assert from 'node:assert/strict';
console.info=console.error=()=>{};
for (const twice of [false,true]) for (const draft of [false,true]) {
 const err=Error('invalid');
 const read=Promise.withResolvers();
 const f=flowChart('Seed',s=>{s.n=1},'seed')
 .addPausableFunction('Ask',{execute:()=> 'review',resume:()=>{}},'ask')
 .addListOfFunction([
  {id:'a',name:'A',fn:async s=>{await read.promise; s.x=1;}},
  {id:'b',name:'B',fn:async s=>{
    const n=s.$getValue('n');
    read.resolve();
    await new Promise(resolve=>setImmediate(resolve));
    if (twice) assert.equal(s.$getValue('absent'),undefined);
    if (draft) s.$setValue('y',n);
    refuseAnswer(s,err);
  }}
 ],{failFast:false}).build();
 const e=new FlowChartExecutor(f,{commitValues:'delta',writeProvenance:'reads-prefix'});
 await e.run({});
 const wait=e.getCheckpoint(), bytes=JSON.stringify(wait);
 await assert.rejects(e.resume(wait,'reply'),x=>x===err);
 assert.equal(JSON.stringify(wait),bytes);
 const snap=e.getSnapshot();
 const a=snap.commitLog.find(c=>c.stageId==='a');
 const b=snap.commitLog.find(c=>c.stageId==='b');
 assert.ok(a.idx<b.idx);
 console.log(JSON.stringify({twice,draft,other:a.idx,refuser:b.idx,beganAt:b.beganAt??null,sawUntil:b.sawUntil??null,state:snap.sharedState,trace:b.trace,unchanged:true}));
}
