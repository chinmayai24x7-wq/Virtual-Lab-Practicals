// Dev helper: node tools/shot.mjs <url> <out.png> <width> <height> [steps.json]
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
const [url, out, w = '1280', h = '720', stepsFile] = process.argv.slice(2)
const steps = stepsFile ? JSON.parse(fs.readFileSync(stepsFile, 'utf8')) : []
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage(); await page.setViewport({ width: +w, height: +h })
page.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log('[console]', m.text().slice(0, 300)) }); page.on('pageerror', e => console.log('[pageerror]', e.message.slice(0, 300)))
await page.goto(url, { waitUntil: 'networkidle0' }); await new Promise(r => setTimeout(r, 1500))
for (const s of steps) {
  if (s.click) { const el = await page.evaluateHandle(t => [...document.querySelectorAll('button')].find(b => b.textContent.trim().startsWith(t) && !b.disabled), s.click); if (el.asElement()) await el.asElement().evaluate(b => b.click()); else console.log('[no button]', s.click) }
  if (s.hold) { const el = await page.evaluateHandle(t => [...document.querySelectorAll('button')].find(b => b.textContent.trim().startsWith(t)), s.hold); const box = await el.asElement().boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await new Promise(r => setTimeout(r, s.ms ?? 800)); await page.mouse.up() }
  if (s.type) { await page.type(s.sel, s.type) }
  if (s.shot) await page.screenshot({ path: out.replace('.png', `_${s.shot}.png`) })
  await new Promise(r => setTimeout(r, s.wait ?? 700))
}
await page.screenshot({ path: out }); await browser.close(); console.log('saved', out)
