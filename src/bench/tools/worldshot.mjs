// node src/bench/tools/worldshot.mjs <demo> <q> <w> <h> <out.png> [js-to-run-in-page]
import puppeteer from 'puppeteer-core'
const [demo = 'chem', q = 'low', w = '1280', h = '720', out = 'shot.png', js = ''] = process.argv.slice(2)
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 600000, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage(); await page.setViewport({ width: +w, height: +h })
page.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log('[console]', m.text().slice(0, 400)) }); page.on('pageerror', e => console.log('[pageerror]', e.message.slice(0, 400)))
await page.goto(`http://localhost:5199/src/bench/dev.html?demo=${demo}&q=${q}&fps`, { waitUntil: 'load' })
await page.waitForFunction('window.__ready === true', { timeout: 60000 }).catch(() => console.log('not ready'))
if (js) await page.evaluate(js)
await new Promise(r => setTimeout(r, +(process.env.WAIT ?? 4500)))
const fps = await page.evaluate('window.__vlabFps'); console.log('fps', fps, JSON.stringify(await page.evaluate('window.__vlabInfo')))
await page.screenshot({ path: out }); await browser.close(); console.log('saved', out)
