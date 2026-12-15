/**
 * LAST ONE for Windows. Shows the built game from local files, so it needs no internet and no server.
 *
 * It runs on the integrated graphics chip by default, which on an Intel laptop means the whole game runs on
 * Intel hardware. Start it with --dedicated-gpu to use a separate graphics card instead.
 */
const { app, BrowserWindow, protocol, net, session, ipcMain, Menu } = require('electron');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const GAME = path.join(__dirname, 'game');
const dedicated = process.argv.includes('--dedicated-gpu');
app.commandLine.appendSwitch(dedicated ? 'force_high_performance_gpu' : 'force_low_power_gpu');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// A fixed address of its own, so saved games are still there next time.
protocol.registerSchemesAsPrivileged([{ scheme: 'game', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

if (!app.requestSingleInstanceLock()) app.quit();
let win = null;
app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

function serve(request) {
  const { pathname } = new URL(request.url);
  // There is no server here: the game then keeps accounts and saves on this computer.
  if (pathname.startsWith('/api/')) return new Response('{"detail":"offline"}', { status: 503, headers: { 'content-type': 'application/json' } });
  const file = path.normalize(path.join(GAME, decodeURIComponent(pathname === '/' ? '/index.html' : pathname)));
  if (!file.startsWith(GAME + path.sep)) return new Response('', { status: 403 });
  return net.fetch(pathToFileURL(file).toString());
}

app.whenReady().then(() => {
  protocol.handle('game', serve);
  Menu.setApplicationMenu(null);
  // Only what the game needs: the mouse, full screen. Nothing else is ever granted.
  const allowed = ['pointerLock', 'fullscreen'];
  session.defaultSession.setPermissionRequestHandler((_w, permission, done) => done(allowed.includes(permission)));
  session.defaultSession.setPermissionCheckHandler((_w, permission) => allowed.includes(permission));

  ipcMain.handle('machine', () => ({ cpu: os.cpus()[0].model.trim(), threads: os.cpus().length, memory: Math.round(os.totalmem() / 2 ** 30) }));
  ipcMain.handle('load', () => {
    const parts = app.getAppMetrics();
    return { cpu: parts.reduce((s, p) => s + p.cpu.percentCPUUsage, 0), memory: parts.reduce((s, p) => s + p.memory.workingSetSize, 0) / 1024 };
  });

  ipcMain.on('fullscreen', () => win?.setFullScreen(!win.isFullScreen()));

  win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 960, minHeight: 600, show: false, backgroundColor: '#07090a', title: 'LAST ONE: The Final Survivor', icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.once('ready-to-show', () => {
    win.maximize();
    win.show();
  });
  // The game never leaves its own page.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => !url.startsWith('game://') && e.preventDefault());
  win.on('closed', () => (win = null));
  win.loadURL('game://last-one/');
});
app.on('window-all-closed', () => app.quit());
