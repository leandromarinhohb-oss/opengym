// Standalone build: list every built file in dist/sw.js so the service worker stores the
// whole app at install time (opens offline from the first launch, not only after a visit).
import fs from 'node:fs'
import path from 'node:path'
const dir = process.argv[2] || 'dist'
const files = []
const walk = d => { for (const f of fs.readdirSync(d)) {
  const p = path.join(d, f)
  if (fs.statSync(p).isDirectory()) walk(p)
  else if (!/^(sw\.js|\.nojekyll)$/.test(f) && !/\.map$/.test(f)) files.push('./' + path.relative(dir, p).split(path.sep).join('/'))
} }
walk(dir)
files.push('./')
const sw = path.join(dir, 'sw.js')
const src = fs.readFileSync(sw, 'utf8')
if (!src.includes('const PRECACHE = []')) throw new Error('PRECACHE placeholder not found in sw.js')
fs.writeFileSync(sw, src.replace('const PRECACHE = []', 'const PRECACHE = ' + JSON.stringify(files)))
fs.writeFileSync(path.join(dir, '.nojekyll'), '')
console.log(`precache: ${files.length} files listed in ${sw}`)
