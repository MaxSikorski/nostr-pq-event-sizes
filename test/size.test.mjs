import test from 'node:test';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { measure, roots } from '../src/size.mjs';

for (const [devices, expected] of [[0,11868],[1,13675],[5,20903],[10,29938],[20,48008],[29,64271],[30,66078]]) {
  test(devices + ' devices yield ' + expected + ' UTF-8 message bytes', () => {
    const { report, message } = measure({ profile:'original', devices, limit:65535 });
    const [verb, event] = JSON.parse(message);
    assert.equal(verb, 'EVENT');
    assert.equal(Buffer.byteLength(message), expected);
    assert.equal(report.messageBytes, expected);
    assert.equal(report.wrapperBytes, 10);
    assert.equal(report.eventBytes, Buffer.byteLength(JSON.stringify(event)));
    assert.equal(report.tags, 7 + devices);
    assert.equal(report.fits, expected <= 65535);
  });
}
test('exactly at, above, below, zero, and unknown limits', () => {
  for (const [limit, remaining, fits] of [[66078,0,true],[66079,1,true],[66077,-1,false],[0,-66078,false],[null,null,null]]) {
    const { report } = measure({ profile:'original', limit });
    assert.deepEqual([report.remainingBytes,report.fits],[remaining,fits]);
  }
});
for (const root of Object.keys(roots)) {
  test('canonical padded base64 and optional fields for ' + root, () => {
    for (const expiry of [true,false]) for (const nextRoot of [true,false]) {
      const revised = root === 'slh-dsa-sha2-256s';
      const { message } = measure({ profile:revised ? 'revised' : 'original', devices:2, root, nextRoot, expiry });
      const tags = JSON.parse(message)[1].tags;
      const tag = name => tags.find(([key]) => key === name);
      const expected = [[tag('kem')[2],1216],[tag('root')[2],roots[root].keyBytes],
        [tag('rootsig')[2],roots[root].signatureBytes],[tag('hot')[3],1312]];
      for (const [base64, bytes] of expected) {
        const decoded = Buffer.from(base64,'base64');
        assert.equal(decoded.length,bytes);
        assert.equal(decoded.toString('base64'),base64);
      }
      assert.equal(!!tag('next_root'),nextRoot);
      assert.equal(tag('hot').length,4 + Number(expiry) + Number(revised));
      assert.equal(new Set(tags.filter(t=>t[0]==='hot').map(t=>t[1])).size,2);
    }
  });
}
test('invalid profiles are rejected', () => {
  for (const options of [{devices:1001},{devices:-1},{devices:1.5},{root:'constructor'},
    {limit:2**53},{expiry:'false'},{limit:-1},{nextRoot:0}]) assert.throws(()=>measure(options));
  assert.equal(measure({devices:1000}).report.devices,1000);
});
const cli = fileURLToPath(new URL('../cli.mjs', import.meta.url));
test('CLI and checked-in public fixtures agree byte for byte', () => {
  for (const n of [1,29,30]) {
    const cliOutput = execFileSync(process.execPath,[cli,'--profile','original','--devices',String(n),'--fixture']);
    const fixture = readFileSync(new URL('../fixtures/'+n+'-devices.json',import.meta.url));
    assert.deepEqual(cliOutput,fixture);
  }
  const report = JSON.parse(execFileSync(process.execPath,[cli,'--profile','original','--json','--no-expiry','--no-next-root','--root','slh-dsa-128s']));
  assert.deepEqual(report,measure({profile:'original',root:'slh-dsa-128s',expiry:false,nextRoot:false}).report);
});
test('CLI rejects ambiguous output and malformed numbers', () => {
  for (const args of [['--devices','3.5'],['--limit',''],['--fixture','--json']]) {
    assert.equal(spawnSync(process.execPath,[cli,...args]).status,1);
  }
});

test('revised default serializes the pinned root, root epoch and active records', () => {
  const { report, message } = measure();
  const [, event] = JSON.parse(message);
  assert.equal(report.revision,'680c15b119f42c42ced1659c029f87a2190e75b5');
  assert.equal(report.root,'slh-dsa-sha2-256s');
  assert.equal(report.messageBytes,96567);
  assert.deepEqual(event.tags.slice(0,4).map(t=>t[0]),['v','pq_id','root_epoch','seq']);
  assert.deepEqual(event.tags[2],['root_epoch','0']);
  const hot = event.tags.filter(t=>t[0]==='hot');
  assert.equal(hot.length,30);
  assert(hot.every(t=>t[4]==='active' && t[5]==='1796295600'));
  assert.equal(measure({root:'ml-dsa-87'}).report.root,'ml-dsa-87');
});

for (const [devices, retired, expected] of [[1,1,45720],[3,10,65705],[30,0,96567],[30,20,132907]]) {
  test('revised CLI and fixture agree for '+devices+' active, '+retired+' retired', () => {
    const bytes = execFileSync(process.execPath,[cli,'--devices',String(devices),'--retired',String(retired),'--fixture']);
    const fixture = readFileSync(new URL('../fixtures/revised/'+devices+'-active-'+retired+'-retired.json',import.meta.url));
    assert.deepEqual(bytes,fixture);
    assert.equal(bytes.length,expected);
    const hot = JSON.parse(bytes)[1].tags.filter(t=>t[0]==='hot');
    assert.equal(hot.filter(t=>t[4]==='active').length,devices);
    assert.equal(hot.filter(t=>t[4]==='retired' && t[5]==='1796291900').length,retired);
    assert.equal(new Set(hot.map(t=>t[1])).size,devices+retired);
  });
}
test('removing active expirations retains every retirement timestamp', () => {
  const { message, report } = measure({devices:3,retired:10,expiry:false});
  const hot = JSON.parse(message)[1].tags.filter(t=>t[0]==='hot');
  assert(hot.slice(0,3).every(t=>t.length===5));
  assert(hot.slice(3).every(t=>t[4]==='retired' && t[5]==='1796291900'));
  assert.equal(report.messageBytes,65705-3*13);
});
test('mixed-profile and count validation', () => {
  for (const options of [{profile:'bogus'},{profile:'original',retired:1},{retired:-1},{retired:1.5},
    {devices:1000,retired:1},{profile:'original',root:'slh-dsa-sha2-256s'}]) assert.throws(()=>measure(options));
  assert.equal(measure({devices:0,retired:1000}).report.totalDevices,1000);
});
