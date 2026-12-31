// Additional Rust checks for this test snapshot. The base matrix tests the installed JS pin separately.
import './failure-history/controls.test.mjs';
import './failure-history/layout.test.mjs';
import './failure-history/identity.test.mjs';
import './failure-history/integrity.test.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,join} from 'node:path';
import {drive} from './failure-history/drive.mjs';
import {checkRefusals} from './failure-history/judge.mjs';
import {rustTools,dependencyArgs} from './native.mjs';
import {readWithRust} from './adapters.mjs';
import {readWithFoottrace} from './judge.mjs';
import {scopes} from './scopes.mjs';
import {load,parse,sha} from './bundle.mjs';

const file=name=>fileURLToPath(new URL(name,import.meta.url));
const root=resolve(file('../../'));
const rust=resolve(root,'../footprint-rs');
const output=resolve(process.env.G05_EVIDENCE,'phase-x.json');
const report={snapshot:process.env.GITHUB_SHA,rust:process.env.G05_RUST,host:process.env.G05_HOST,
  writer:'0d33af756f36e82509648a41af0bdf39addca437',spec:'6a7ef88a5f896fe0bdb3e8bebb50b8199468d817',
  rows:[],status:'incomplete'};
function save(){writeFileSync(output,JSON.stringify(report,null,2)+'\n');}
test('Rust fork, cancellation, resume and refusal with two readers',async()=>{
  const extra=resolve(rust,'target','g05-probes');
  mkdirSync(extra,{recursive:true});
  const raw=readFileSync(file('failure-history/cases.json'),'utf8');
  const cases=parse(raw);
  assert.equal(sha(raw),'d451d7ed674d24f495f0a5755a714764eff565a5b88914dad85ce87c856505d5');
  const data=load(root,cases.base);
  report.manifest=data.digest;
  report.cases=sha(raw);
  const native=rustTools(rust,extra);
  const probe=join(extra,process.platform==='win32'?'xprobe.exe':'xprobe');
  const artifacts=execFileSync('cargo',['build','--locked','--offline','--example','chart','--example','scenario','--message-format=json'],{cwd:rust,encoding:'utf8'}).trim().split('\n').map(s=>JSON.parse(s));
  const extern=name=>{
    const libs=artifacts.filter(a=>a.target?.name===name).flatMap(a=>a.filenames??[]).filter(f=>f.endsWith('.rlib'));
    assert.equal(libs.length,1);
    return ['--extern',name+'='+libs[0]];
  };
  execFileSync('rustc',['--edition=2024','-Dwarnings',file('failure-history/probe.rs'),...dependencyArgs(artifacts),...extern('footprint_rs'),...extern('serde_json'),'-o',probe],{cwd:rust,stdio:'inherit'});
  report.probe={source:sha(readFileSync(file('failure-history/probe.rs'))),executable:sha(readFileSync(probe))};
  const targets={
    rust:{command:[probe],restored:'full'}
  };
  function replay(run){
    const positions=readWithFoottrace(run);
    assert.deepEqual(readWithRust(native.bridge,run),positions,'reader disagreement');
    for(const [scope,points] of Object.entries(positions)){
      const original=scopes(run)[scope];
      assert.equal(points.length,original.record.commitLog.length+1);
      assert.deepEqual(points.at(-1),original.state);
    }
    return positions;
  }
  for(const fixture of cases.cases) for(const [name,target] of Object.entries(targets)){
    const row={engine:name,id:fixture.id};
    try{
      const r=await drive(fixture,data.manifest.settings,target,replay);
      row.policy=r.policy;
      row.coverage=r.records.at(-1).coverage;
      row.positions=[...r.records,...r.refusals].flatMap(v=>Object.values(v.points??{})).reduce((n,p)=>n+p.length,0);
      row.final=r.records.at(-1).visible.state;
      if(r.refusals.length) row.refusal=r.refusals[0];
      checkRefusals(r,fixture);
      row.status='pass';
    }catch(e){
      row.status='fail';
      row.reason=e.message.slice(0,800);
    }
    report.rows.push(row);
    save();
  }
  assert.equal(report.rows.length,13);
  assert.deepEqual(report.rows.filter(r=>r.status!=='pass'),[]);
  report.status='passed';
  save();
});

test('array merge across JS and Rust with both readers',()=>{
  const out=resolve(rust,'target','g05-probes','array-merge');
  mkdirSync(resolve(out,'..'),{recursive:true});
  execFileSync(process.execPath,[file('array-merge/run.mjs'),rust,out],{stdio:'inherit'});
  const results=JSON.parse(readFileSync(join(out,'report.json'),'utf8'));
  assert.equal(results.passed,true);
  assert.equal(results.revision,process.env.GITHUB_SHA);
  assert.equal(results.engines.rust,process.env.GITHUB_SHA);
  assert.equal(results.engines.javascript.version,'17.0.1');
  assert.equal(results.engines.foottrace,'4.6.3');
  assert.equal(results.results.length,88);
  assert.ok(results.results.every(r=>r.status==='pass'));
  writeFileSync(resolve(process.env.G05_EVIDENCE,'array-merge.json'),JSON.stringify(results,null,2)+'\n');
});
