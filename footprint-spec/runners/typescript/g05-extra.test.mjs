// Additional private G05 job. The original suite still uses the unmodified npm package.
import './failure-history/controls.test.mjs';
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
  writer:'8e1225c52e56d9a674ae25055d12ee4d8133bda7',spec:'0c03ead8c1946924cde285d5989a37d9b5ca7cac',
  jsModule:'a10ee67af861d1ef788d2b6ca10ceee43612abd7fefdd1b218a99ab913b76284',
  rows:[],builds:{},diagnostics:{},status:'incomplete'};
function save(){writeFileSync(output,JSON.stringify(report,null,2)+'\n');}
test('G05 portable contract and separate concurrent read observation',async()=>{
  const extra=resolve(rust,'target','g05-probes');
  mkdirSync(extra,{recursive:true});
  const raw=readFileSync(file('failure-history/cases.json'),'utf8');
  const cases=parse(raw);
  assert.equal(sha(raw),'47516127e88828e20b59fed010548860322dca9db879800e61831dd1b1ab8960');
  const data=load(root,cases.base);
  report.manifest=data.digest;
  report.cases=sha(raw);
  const node=process.execPath;
  const local=['--import',new URL('./g05-local.mjs',import.meta.url).href];
  for (const [version,opts] of [['published',[]],['local',local]]) {
    const script=`import {javascriptIdentity} from '${new URL('./failure-history/identity.mjs',import.meta.url).href}';
      console.log(JSON.stringify(await javascriptIdentity()));`;
    report.builds[version]=JSON.parse(execFileSync(node,[...opts,'--input-type=module','-e',script],{encoding:'utf8'}));
    const raw=execFileSync(node,[...opts,file('read-window.mjs')],{encoding:'utf8',timeout:20000});
    report.diagnostics[version]=raw.trim().split(/\r?\n/).map(x=>JSON.parse(x));
    save();
  }
  assert.notEqual(report.builds.published.sha256,report.builds.local.sha256);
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
  const js=file('failure-history/javascript.mjs');
  const targets={
    published:{command:[node,js],restored:'since-restore'},
    local:{command:[node,...local,js],restored:'since-restore'},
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
  assert.equal(report.rows.length,39);
  assert.deepEqual(report.rows.filter(r=>r.status!=='pass').map(r=>[r.engine,r.id]),[['published','refusal']]);
  assert.match(report.rows.find(r=>r.status==='fail').reason,/refused draft in immediate snapshot/);
  // A missing read-window stamp is a separate review finding, outside the 13 shared cases.
  const [plain,draft]=report.diagnostics.local;
  report.readWindow=(plain.beganAt===plain.other && draft.beganAt===draft.other)?'preserved':'difference';
  assert.equal(report.readWindow,'preserved');
  for(const entry of report.diagnostics.local){
    assert.equal(entry.beganAt,entry.other);
    assert.equal(entry.sawUntil,entry.twice?entry.refuser:null);
    assert.deepEqual(entry.state,{n:1,runs:{a:{x:1}}});
  }
  report.status='compared';
  save();
});
