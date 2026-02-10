import { existsSync } from 'fs';

const CHROME_PATHS = [
  // Linux
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/snap/bin/chromium',
  // macOS
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  // Windows (WSL paths)
  '/mnt/c/Program Files/Google/Chrome/Application/chrome.exe',
  '/mnt/c/Program Files (x86)/Google/Chrome/Application/chrome.exe',
];

export function findChrome(): string {
  // Check CHROME_PATH env var first
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }

  for (const p of CHROME_PATHS) {
    if (existsSync(p)) {
      return p;
    }
  }

  throw new Error(
    'Chrome/Chromium non trovato. Installa Google Chrome o imposta la variabile CHROME_PATH.'
  );
}
