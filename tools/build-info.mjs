// Writes dist/installer/BUILD-INFO.txt: which commit the build came from, and whether the tree was dirty.
// Security review F7: a build from a dirty tree cannot be tied to a commit, so the note records it.
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const run = (cmd) => execSync(cmd, { encoding: 'utf8' }).trim()
const commit = run('git rev-parse HEAD')
const short = run('git rev-parse --short HEAD')
const changed = run('git status --porcelain').split('\n').filter(Boolean)
const dirty = changed.length > 0
const lines = [
  `Virtual Lab build info`,
  `built: ${new Date().toISOString()}`,
  `commit: ${commit}`,
  dirty
    ? `tree: DIRTY (${changed.length} uncommitted change(s), so this build is not reproducible from ${short})`
    : `tree: clean`,
  ...(dirty ? ['uncommitted:', ...changed.map((l) => `  ${l}`)] : []),
  '',
]
const out = path.join('dist', 'installer', 'BUILD-INFO.txt')
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, lines.join('\n'))
console.log(lines.join('\n'))

// Security review F6: electron-builder writes builder-debug.yml with absolute local paths. Remove it.
const debugYml = path.join('dist', 'installer', 'builder-debug.yml')
if (fs.existsSync(debugYml)) {
  fs.rmSync(debugYml)
  console.log(`removed ${debugYml} (absolute local paths, security review F6)`)
}
