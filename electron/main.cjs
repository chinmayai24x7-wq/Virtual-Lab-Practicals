// Electron main process for Virtual Lab. Loads the built Vite app from dist/.
const { app, BrowserWindow, shell, session } = require('electron')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const APP_INDEX = path.join(__dirname, '..', 'dist', 'index.html')
const APP_URL = pathToFileURL(APP_INDEX).toString()
const APP_DIR_URL = pathToFileURL(path.dirname(APP_INDEX) + path.sep).toString()

// Only files inside dist/ count as "the app". Everything else is off-app.
function isAppUrl(url) {
  return url.startsWith(APP_DIR_URL)
}

// Keep navigation on the app's own files. Anything else is blocked, including redirects and iframes.
// Electron 45 passes the URL on the event (`event.url`); `will-frame-navigate` passes no second
// argument at all, so read the event first, then the legacy `url` argument, then fall back to ''
// (which is not an app URL, so the navigation is blocked rather than throwing).
function guardNavigation(event, legacyUrl) {
  const url = (event && event.url) || legacyUrl || ''
  if (!isAppUrl(url)) {
    event.preventDefault()
    if (/^https?:\/\//i.test(url)) shell.openExternal(url)
  }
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

  // Navigation guards (will-navigate, will-redirect, will-frame-navigate) are attached once to
  // every web contents, this window's included, by the web-contents-created handler below.

  win.webContents.on('will-attach-webview', (event) => event.preventDefault())

  win.loadURL(APP_URL)
}

// Every web contents (window, webview, future child contents) gets the same guards,
// so no navigation or new window can escape the app's own dist/index.html.
app.on('web-contents-created', (_event, contents) => {
  contents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  contents.on('will-navigate', guardNavigation)
  contents.on('will-redirect', guardNavigation)
  contents.on('will-frame-navigate', guardNavigation)
  contents.on('will-attach-webview', (event) => event.preventDefault())
})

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
    // The app uses no permissions (camera, mic, notifications, geolocation, etc.). Deny all of them.
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
    session.defaultSession.setPermissionCheckHandler(() => false)
    createWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
