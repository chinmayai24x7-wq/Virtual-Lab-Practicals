// Re-captures the guide screenshots from the built app (served from dist/ on port 8765).
import puppeteer from 'puppeteer-core'
const base = 'http://localhost:8765/'
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 720 })
const wait = ms => new Promise(r => setTimeout(r, ms))
const clickText = async (sel, text) => { const h = await page.evaluateHandle((s, t) => [...document.querySelectorAll(s)].find(b => b.textContent.trim().startsWith(t)), sel, text); if (h.asElement()) await h.asElement().click(); else console.log('no', text) }
await page.goto(base + '#/', { waitUntil: 'networkidle0' }); await wait(1500)
await page.screenshot({ path: 'img/home.png' })
await page.goto(base + '#/free/chem', { waitUntil: 'networkidle0' }); await wait(6000)
await page.screenshot({ path: 'img/freechem.png' })
await page.goto(base + '#/', { waitUntil: 'networkidle0' }); await wait(800)
await clickText('button', 'Exam practice'); await wait(800)
await page.screenshot({ path: 'img/picker.png' })
await page.goto(base + '#/C1/exam', { waitUntil: 'networkidle0' }); await wait(6000)
await page.evaluate(() => localStorage.removeItem('vlab.onboarding'))
await page.reload({ waitUntil: 'networkidle0' }); await wait(6000)
await page.screenshot({ path: 'img/onboard.png' })
await browser.close(); console.log('captured')
