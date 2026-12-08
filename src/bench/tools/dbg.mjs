import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage(); await page.setViewport({ width: 640, height: 360 })
await page.goto(`http://localhost:5199/src/bench/dev.html?demo=chem&q=low`, { waitUntil: 'load' })
await page.waitForFunction('window.__ready === true', { timeout: 60000 })
await new Promise(r => setTimeout(r, 2500))
const r = await page.evaluate(() => { const { scene } = window.__three; const out = []; scene.traverse(o => { if (o.isMesh || o.isPoints) { o.geometry.computeBoundingSphere(); const s = o.geometry.boundingSphere; const sc = o.getWorldScale(new o.position.constructor()); const R = s.radius * Math.max(sc.x, sc.y, sc.z); if (R > 0.35) out.push([o.type, o.parent?.userData?.uid || o.parent?.type, R.toFixed(2), o.material.type, o.material.transparent, o.material.opacity]) } }); return out })
console.log(JSON.stringify(r)); await browser.close()
