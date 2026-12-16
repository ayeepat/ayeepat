import {readFile} from 'node:fs/promises';
import {parseRelease, verifyFolder,checkBytes} from '../../a/logic.mjs';
const release=parseRelease(JSON.parse(await readFile('a/release.json')));
await checkBytes(await readFile('TestPad.zip'),release.zip);
const files=await verifyFolder(await readFile('a/files-'+release.version+'.json'),release);
for(const dir of process.argv.slice(2)) {
  for (const [name,bytes] of files) {
    if (!(await readFile(dir+'/'+name)).equals(bytes)) throw Error(name);
  }
}
