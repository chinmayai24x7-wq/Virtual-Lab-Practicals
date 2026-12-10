// Print guide.html to PDF with Chrome (keeps clickable internal and external links).
// Usage: node build.mjs <input.html> <output.pdf>
import puppeteer from 'puppeteer-core'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const [input, out] = process.argv.slice(2)
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--allow-file-access-from-files'] })
const page = await browser.newPage()
await page.goto(pathToFileURL(path.resolve(input)).href, { waitUntil: 'load' })
await page.pdf({ path: path.resolve(out), format: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate: '<div style="font-size:8px;width:100%;padding:0 15mm;color:#6b8299;display:flex;justify-content:space-between;font-family:Segoe UI,Arial"><span>Virtual Lab User Guide</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>' })
await browser.close()
console.log('pdf written', path.resolve(out))
