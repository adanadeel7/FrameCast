import path from "node:path";
import { pathToFileURL } from "node:url";
import { app, BrowserWindow, Menu, Tray, nativeImage } from "electron";
import ffmpegPath from "ffmpeg-static";

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let stopServer: (() => Promise<void>) | null = null;
let isQuitting = false;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

const dynamicImport = new Function("url", "return import(url);") as (
  url: string,
) => Promise<any>;

async function bootFrameCastServer() {
  const baseDir = app.isPackaged
    ? process.resourcesPath
    : path.resolve(__dirname, "../..");

  const serverPath = path.join(baseDir, "server", "dist", "server.js");
  const webClientDir = path.join(baseDir, "web-client");
  const resolvedFfmpeg = ffmpegPath
    ? ffmpegPath.replace("app.asar", "app.asar.unpacked")
    : undefined;

  const serverModule = await dynamicImport(pathToFileURL(serverPath).href);
  const handle = await serverModule.startFrameCastServer({
    port: 3000,
    webClientDir,
    ffmpegBin: resolvedFfmpeg,
  });

  stopServer = handle.stop;
  return handle;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 390,
    height: 600,
    resizable: false,
    title: "FrameCast",
    backgroundColor: "#121212",
    autoHideMenuBar: true,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());

  win.loadFile(path.resolve(__dirname, "../renderer/index.html"));

  win.on("close", (e) => {
    if (!isQuitting) {
      e.preventDefault();
      win.hide();
    }
  });

  return win;
}

function createTrayIcon() {
  const size = 16;
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const isBorder = x < 2 || x >= size - 2 || y < 2 || y >= size - 2;
      // BGRA: Crafted slate-teal (#68838D) fill with off-white (#D9DADA) border
      buf[idx + 0] = isBorder ? 0xda : 0x8d; // B
      buf[idx + 1] = isBorder ? 0xda : 0x83; // G
      buf[idx + 2] = isBorder ? 0xd9 : 0x68; // R
      buf[idx + 3] = 0xff;                   // A
    }
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}

function createTray(lanUrl: string) {
  tray = new Tray(createTrayIcon());
  tray.setToolTip(`FrameCast — ${lanUrl}`);

  const menu = Menu.buildFromTemplate([
    { label: `Running: ${lanUrl}`, enabled: false },
    { type: "separator" },
    {
      label: "Open FrameCast",
      click: () => {
        mainWindow?.show();
        mainWindow?.focus();
      },
    },
    {
      label: "Quit FrameCast",
      click: async () => {
        isQuitting = true;
        await stopServer?.();
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(menu);
  tray.on("click", () => mainWindow?.show());
}

app.whenReady().then(async () => {
  if (!gotLock) return;
  const handle = await bootFrameCastServer();
  mainWindow = createWindow();
  mainWindow.show();
  mainWindow.focus();
  createTray(`http://${handle.lanIp}:${handle.port}`);
});

app.on("window-all-closed", () => {});
