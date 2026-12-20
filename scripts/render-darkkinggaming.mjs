import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_PATH =
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 4175;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.resolve('exports');
const OUT_FILE = path.join(OUT_DIR, 'darkkinggaming-intro-1080p.mp4');

const USER_PROMPT = `Create a cinematic, high-quality 3D gaming intro video for a gaming livestream channel named DARKKINGGAMING.
Scene 1 (0-3 seconds): Start with a completely black screen. Blue electric particles slowly appear, with glowing blue energy waves and cinematic smoke. Add a powerful blue lightning effect in the background.
Scene 2 (3-6 seconds): A mysterious gaming warrior silhouette slowly emerges from the darkness. Blue neon energy surrounds the character. Add dramatic camera movement, electric sparks, and futuristic digital effects.
Scene 3 (6-10 seconds): Reveal the channel name DARKKINGGAMING with a powerful cinematic animation. Use bold, metallic 3D typography with glowing electric-blue edges. Add a dramatic blue energy explosion behind the logo.
Scene 4 (10-15 seconds): Display the text STREAM STARTING SOON with a smooth futuristic animation, subtle blue particles, lightning, and glowing effects. End with DARKKINGGAMING and STREAM STARTING SOON.`;

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Server did not respond at ${url}`);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const viteBin = path.resolve('node_modules', 'vite', 'bin', 'vite.js');
  const server = spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'],
    { cwd: process.cwd(), stdio: 'pipe' }
  );

  let browser;
  try {
    await waitForServer(BASE_URL);
    browser = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--enable-unsafe-swiftshader',
        '--use-gl=angle',
        '--use-angle=swiftshader',
      ],
    });
    const context = await browser.newContext({
      viewport: { width: 1440, height: 960 },
      acceptDownloads: true,
    });
    const page = await context.newPage();
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });

    await page.getByRole('button', { name: 'Intro Video Creator' }).click();
    await page.getByTestId('ai-intro-generator-view').waitFor({ state: 'visible' });

    await page.getByTestId('ai-prompt-textarea').fill(USER_PROMPT);
    await page.getByTestId('ai-generate-intro-btn').click();
    await page.getByTestId('ai-scene-card-0').waitFor({ state: 'visible' });

    // 1920x1080, 30 FPS, 15 Seconds, MP4 H.264
    await page.getByTestId('ai-export-resolution').selectOption('1920x1080');
    await page.getByTestId('ai-export-fps').selectOption('30');
    await page.locator('[data-testid="ai-export-panel"] select').nth(3).selectOption('15');
    await page.getByTestId('ai-export-format').selectOption('mp4');

    console.log('Rendering 1920x1080 30fps 15s MP4 for DARKKINGGAMING...');
    await page.getByTestId('ai-start-export-btn').click();
    await page.getByTestId('ai-download-result-btn').waitFor({
      state: 'visible',
      timeout: 240000,
    });

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('ai-download-result-btn').click(),
    ]);
    await download.saveAs(OUT_FILE);
    const stats = fs.statSync(OUT_FILE);
    console.log(`✓ Saved ${OUT_FILE} (${stats.size} bytes)`);
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
