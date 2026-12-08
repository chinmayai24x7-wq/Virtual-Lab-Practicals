import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const dir = path.resolve('dist/assets')
if (!fs.existsSync(dir)) {
  console.error('dist/assets not found. Run npm run build first.')
  process.exit(1)
}
const js = fs.readdirSync(dir).filter(f => f.endsWith('.js')).map(f => path.join(dir, f))
const initial = js.map(f => zlib.gzipSync(fs.readFileSync(f)).length).reduce((a, b) => a + b, 0)
const kib = initial / 1024
console.log(`Initial JS gzip: ${kib.toFixed(1)} KB`)
if (kib > 900) {
  console.error('Initial JS exceeds 900 KB gzip')
  process.exit(1)
}
