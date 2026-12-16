import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {detect,desktop,methods,parseRelease,checkBytes,manager} from '../../a/logic.mjs';
import {version,helpers} from '../../a/setup.mjs';

const release=parseRelease(JSON.parse(await readFile('a/release.json')));
test('every published helper and plain ZIP matches the pinned bytes',async()=>{
  assert.equal(release.version,version);
  for (const asset of [...Object.values(helpers),{name:'TestPad.zip',...release.zip}]) {
    const bytes=await readFile('a/setup-'+version+'/'+asset.name);
    await checkBytes(bytes,asset);
    bytes[0]^=1;
    await assert.rejects(checkBytes(bytes,asset));
  }
});
test('Windows and Linux routing works with reduced browser strings and client hints',()=>{
  for(const [ua,platform,system] of [
    ['Windows NT 10.0; Win64; x64',undefined,'Windows'],
    ['Windows NT 10.0; ARM64',undefined,'Windows'],
    ['X11; Linux x86_64',undefined,'Linux'],
    ['X11; Linux aarch64',undefined,'Linux'],
    ['', 'Windows','Windows'],['','Linux','Linux'],['','macOS','macOS']
  ]) {
    const env=detect(ua+' Chrome/146.0.0.0',{platform});
    assert.equal(desktop(env).system,system);
    assert.ok(helpers[system]);
    assert.deepEqual(methods(env,release,true),['zip','folder']);
    assert.equal(manager(env.browser),'chrome://extensions');
  }
  for (const os of ['red7','red8','alt','astra','ubuntu','debian','fedora']) {
    assert.equal(desktop({os}).system,'Linux');
  }
});
test('unsupported devices do not get downloads',()=>{
  for(const ua of ['Linux Android Chrome/147','Windows NT 6.1 Chrome/120','Linux Chrome/115','CrOS Chrome/146','Linux Firefox/143']) {
    assert.deepEqual(methods(detect(ua),release,true),[]);
  }
});
