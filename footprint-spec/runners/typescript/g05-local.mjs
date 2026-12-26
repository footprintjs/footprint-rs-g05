// Private test only. Load the one compiled ESM change from 77b58d86 in memory.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const moduleURL=new URL('./node_modules/footprintjs/dist/esm/lib/memory/StageContext.js',import.meta.url);
const hash=s=>createHash('sha256').update(s).digest('hex');
const published=readFileSync(moduleURL,'utf8');
assert.equal(hash(published),'575a4591c7cbf759badb40e422c019146d6c2a82bc105e3f3921d65643cc744f');
const local=published.replace('            this.commitRetained(phase);',`            // A refused reply never publishes its draft. Keep the failed step and what
            // it read for inspection, unlike discardStaged() between retry attempts.
            if (this.answerRefused?.()) {
                if (this.record.hasStaged)
                    this.record.release();
                this.#forgetWrites();
            }
            this.commitRetained(phase);`);
assert.equal(hash(local),'14c3711558d66da2ca6d046f1125287c506d3febe5f57ba1557f51f45c0f4942');
let loaded=false;
registerHooks({load(url,ctx,next){
  if(url!==moduleURL.href)return next(url,ctx);
  loaded=true;
  return {source:local,format:'module',shortCircuit:true};
}});
process.on('exit',()=>assert.ok(loaded,'candidate module was not loaded'));
