// An optional local handoff archive. Only project sources and bundled media
// are included. The normal production build has no source download.
import { zipSync } from 'fflate'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
const files = {}
async function add(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) await add(path)
    if (entry.isFile()) files[path.replaceAll('\\', '/')] = await readFile(path)
  }
}
for (const name of [
  'index.html',
  'package.json',
  'package-lock.json',
  'README.md',
  'vite.config.js',
  'sw-build.mjs',
  'release.mjs',
  'portable.mjs',
  '.gitignore',
]) {
  files[name] = await readFile(name)
}
for (const dir of ['design', 'public', 'src']) await add(dir)
await writeFile('dist/TideMusic.zip', zipSync({ TideMusic: files }, { level: 2 }))
