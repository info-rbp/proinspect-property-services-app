import test from 'node:test';
import assert from 'node:assert/strict';
import {projectOperationalSignals,type OperationalMetric} from '../packages/operations/operational-health.ts';
import {readFileSync} from 'node:fs';

test('Stage 5 aggregate health is privacy-safe, does not include event records and distinguishes missing migrations',()=>{
 const metrics:OperationalMetric[]=[
  {code:'mail_failed',label:'Failures',count:3,enabled:true},
  {code:'projections_failed',label:'Projection',count:1,enabled:false},
  {code:'scanner_exhausted',label:'Scanner',count:null,enabled:false,unavailable:true},
  {code:'payment_open',label:'Payment',count:0,enabled:false},
  {code:'mail_pending',label:'Pending mail',count:20,enabled:true}
 ];
 const values=projectOperationalSignals(metrics);
 assert.deepEqual(values.map(x=>x.state),['attention','blocked','not_available','clear','clear']);
 assert.equal(values[0].count,3);
 assert.equal(values[2].count,null);
 assert.ok(!JSON.stringify(values).includes('payload'));
 assert.throws(()=>projectOperationalSignals([{code:'untrusted_synthetic',label:'Leak',count:1,enabled:true}]));
});
test('production observability is structured and never logs request URLs',()=>{
 const server=readFileSync('apps/platform/node/server.mjs','utf8');
 const logLine=server.split('\n').find(line=>line.includes("event: 'foundation.request'"));
 assert.ok(logLine,'request logging statement expected');
 assert.match(logLine!,/status: res\.statusCode/);
 assert.match(logLine!,/duration_ms: Date\.now\(\) - started/);
 // Query strings can carry tokens, so the access log records status and timing only.
 assert.doesNotMatch(logLine!,/req\.url|request\.url|url\.search|query/i);
});
