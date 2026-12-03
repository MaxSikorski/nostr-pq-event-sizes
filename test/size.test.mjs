import test from 'node:test';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { measure, roots } from '../src/size.mjs';

for (const [devices, expected] of [[0,11868],[1,13675],[5,20903],[10,29938],[20,48008],[29,64271],[30,66078]]) {
  test(devices + ' devices yield ' + expected + ' UTF-8 message bytes', () => {
    const { report, message } = measure({ devices, limit:65535 });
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
    const { report } = measure({ limit });
    assert.deepEqual([report.remainingBytes,report.fits],[remaining,fits]);
  }
});
for (const root of Object.keys(roots)) {
  test('canonical padded base64 and optional fields for ' + root, () => {
    for (const expiry of [true,false]) for (const nextRoot of [true,false]) {
      const { message } = measure({ devices:2, root, nextRoot, expiry });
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
      assert.equal(tag('hot').length,expiry ? 5 : 4);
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
    const cliOutput = execFileSync(process.execPath,[cli,'--devices',String(n),'--fixture']);
    const fixture = readFileSync(new URL('../fixtures/'+n+'-devices.json',import.meta.url));
    assert.deepEqual(cliOutput,fixture);
  }
  const report = JSON.parse(execFileSync(process.execPath,[cli,'--json','--no-expiry','--no-next-root','--root','slh-dsa-128s']));
  assert.deepEqual(report,measure({root:'slh-dsa-128s',expiry:false,nextRoot:false}).report);
});
test('CLI rejects ambiguous output and malformed numbers', () => {
  for (const args of [['--devices','3.5'],['--limit',''],['--fixture','--json']]) {
    assert.equal(spawnSync(process.execPath,[cli,...args]).status,1);
  }
});
