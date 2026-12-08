// Electron main process for Virtual Lab. Loads the built Vite app from dist/.
const { app, BrowserWindow, shell } = require('electron')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const APP_INDEX = path.join(__dirname, '..', 'dist', 'index.html')
const APP_URL = pathToFileURL(APP_INDEX).toString()
const APP_DIR_URL = pathToFileURL(path.dirname(APP_INDEX) + path.sep).toString()

// Only files inside dist/ count as "the app". Everything else is off-app.
function isAppUrl(url) {
  return url.startsWith(APP_DIR_URL)
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'Virtual Lab',
    autoHideMenuBar: true,
    backgroundColor: '#E3E8E2',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      experimentalFeatures: false,
    },
  })

  // Block every attempt to open a new window; send external links to the OS browser only if http(s).
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })

  // Keep the window on the app's own file. Anything else is blocked.
  win.webContents.on('will-navigate', (event, url) => {
    if (!isAppUrl(url)) {
      event.preventDefault()
      if (/^https?:\/\//i.test(url)) shell.openExternal(url)
    }
  })

  win.webContents.on('will-attach-webview', (event) => event.preventDefault())

  win.loadURL(APP_URL)
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows()
    if (win) {
      if (win.isMinimized()) win.restore()
      win.focus()
    }
  })

  app.whenReady().then(() => {
    createWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
