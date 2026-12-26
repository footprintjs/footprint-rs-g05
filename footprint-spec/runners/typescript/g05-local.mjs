// Private G05 comparison. Recreate the two compiled changes in memory.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.env.FOOTPRINT_SPEC ? pathToFileURL(join(process.env.FOOTPRINT_SPEC,'runners/typescript/node_modules/footprintjs/dist/esm/')) : new URL('./node_modules/footprintjs/dist/esm/',import.meta.url);
const hash=s=>createHash('sha256').update(s).digest('hex');
const changes={
 "lib/memory/StageContext.js": [
  "575a4591c7cbf759badb40e422c019146d6c2a82bc105e3f3921d65643cc744f",
  "a10ee67af861d1ef788d2b6ca10ceee43612abd7fefdd1b218a99ab913b76284",
  [
   [
    1291,
    0,
    "        if (this.replyKeys)\n            this.replyKeys = undefined;\n"
   ],
   [
    1277,
    10,
    "        restoreStagedKeys(this.record, keys);\n"
   ],
   [
    1268,
    8,
    "    /** Undo a rejected draft but retain all reads and their positions. A retry uses discardStaged instead. */\n"
   ],
   [
    1140,
    0,
    "            if (this.replyKeys)\n                this.replyKeys = undefined;\n"
   ],
   [
    1133,
    0,
    "            // Releasing the record before commit would also erase when this step read.\n            if (this.answerRefused?.())\n                this.takeBackWrites(this.replyKeys ?? []);\n"
   ],
   [
    445,
    0,
    "        if (this.answerRefused)\n            (this.replyKeys ??= new Set()).add(path[0] ?? key);\n"
   ],
   [
    21,
    1,
    "import { refuseMountRetarget, restoreStagedKeys, RUN_NAMESPACE, runAddress } from './runAddress.js';\n"
   ]
  ]
 ],
 "lib/memory/runAddress.js": [
  "8ee775193f0136f487c8cd5f16502445c2b131f1e43bb7662a676dad822320ca",
  "4537d24992d18802b7d9c29c16b7d6d7f7f02131bf5079c3368d470b12b6f637",
  [
   [
    38,
    0,
    "/**\n * A write may land under a run id or at the root. Restore only the addresses\n * this frame staged, including nested edits. Returning a key to its first-touch\n * value produces no change to apply, even if another frame has since committed.\n */\nexport function restoreStagedKeys(record, keys) {\n    for (const key of keys) {\n        const here = record.at([], key);\n        for (const at of here.length > 1 ? [here, [key]] : [here]) {\n            if (!record.wasStaged(at))\n                continue;\n            const before = record.baseAt(at.slice(0, -1));\n            const had = before !== undefined && Object.hasOwn(before, key);\n            // This is an internal rollback. Hide it from unchangedSets so it cannot\n            // become evidence of a user assignment. There is no replay row to mask.\n            record.write(at, had ? before[key] : undefined, had ? 'set' : 'delete', { whole: true });\n        }\n    }\n}\n"
   ],
   [
    13,
    1,
    " * spelled the namespace itself. This file has no runtime imports; `test/architecture/write-address.test.ts`\n"
   ]
  ]
 ]
};
const modules=new Map(),loaded=new Set();
for(const [name,[original,result,edits]] of Object.entries(changes)){
 const url=new URL(name,root),src=readFileSync(url,'utf8');
 assert.equal(hash(src),original);
 const lines=src.match(/[^\n]*\n|[^\n]+$/g);
 for(const edit of edits)lines.splice(...edit);
 const text=lines.join('');
 assert.equal(hash(text),result);
 modules.set(url.href,text);
}
registerHooks({load(url,ctx,next){
 if(!modules.has(url))return next(url,ctx);
 loaded.add(url);
 return {source:modules.get(url),format:'module',shortCircuit:true};
}});
process.on('exit',()=>{if(loaded.size)assert.equal(loaded.size,modules.size);});
