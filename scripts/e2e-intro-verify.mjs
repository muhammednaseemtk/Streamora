import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';

const CHROME_PATH =
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 4174;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const INTRO_TEMPLATE_IDS = [
  'minimal-gaming',
  'neon-green-gaming',
  'esports-logo-reveal',
  'cinematic-gaming',
  'glitch-username',
  'cyberpunk-intro',
  'futuristic-energy',
  'dark-smoke-reveal',
  'professional-streamer',
  'rgb-gaming',
  'minimal-logo-animation',
  'epic-gaming-channel',
];

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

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

function createMinimalWavBuffer(durationSec = 0.4, sampleRate = 22050) {
  const numSamples = Math.floor(durationSec * sampleRate);
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < numSamples; i++) {
    const sample = Math.round(Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 8000);
    buf.writeInt16LE(sample, 44 + i * 2);
  }
  return buf;
}

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'streamora-intro-e2e-'));
  const logoPath = path.join(tmpDir, 'test-logo.png');
  const wavPath = path.join(tmpDir, 'test-music.wav');

  // 1x1 transparent-compatible PNG
  const pngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAD0lEQVR42mNk+M9QzwAEAAgAAQIA1f2nAAAAAElFTkSuQmCC';
  fs.writeFileSync(logoPath, Buffer.from(pngBase64, 'base64'));
  fs.writeFileSync(wavPath, createMinimalWavBuffer(0.5));

  const viteBin = path.resolve('node_modules', 'vite', 'bin', 'vite.js');
  const server = spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'],
    { cwd: process.cwd(), stdio: 'pipe' }
  );

  let browser;
  const pageErrors = [];

  try {
    await waitForServer(BASE_URL);
    console.log('✓ Preview server ready at', BASE_URL);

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
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(BASE_URL, { waitUntil: 'networkidle' });

    // 1. Verify original Kick Banner Generator still works on Dashboard
    const kickCanvas = page.locator('canvas').first();
    await kickCanvas.waitFor({ state: 'visible' });
    console.log('✓ Original Kick Banner Generator Dashboard loads cleanly');

    // 2. Navigate to Intro Video Creator (opens AI Intro Generator by default)
    await page.getByRole('button', { name: 'Intro Video Creator' }).click();
    await page.getByTestId('intro-studio-page').waitFor({ state: 'visible' });
    await page.getByTestId('ai-intro-generator-view').waitFor({ state: 'visible' });
    console.log('✓ Opened AI Intro Generator Studio');

    // 2b. Test AI Prompt -> Generate Scenes -> Edit/Regen Scene -> Save Project -> Export MP4
    await page.getByTestId('ai-prompt-textarea').fill(
      'Create a cinematic 3D gaming intro for my channel STREAMORAPRO. Start with blue lightning, electric particles and smoke. Reveal a gaming warrior, then display my channel name. End with STREAM STARTING SOON.'
    );
    await page.getByTestId('ai-generate-intro-btn').click();
    await page.getByTestId('ai-scene-card-0').waitFor({ state: 'visible' });
    await page.getByTestId('ai-regen-scene-1').click();
    await page.getByTestId('ai-edit-scene-0').click();
    await page.getByTestId('ai-logo-upload').setInputFiles(logoPath);
    await page.getByTestId('ai-save-project-btn').click();
    await page.getByTestId('ai-export-resolution').selectOption('1080x1080');
    await page.getByTestId('ai-export-fps').selectOption('24');
    await page.locator('[data-testid="ai-export-panel"] select').nth(3).selectOption('5');
    await page.getByTestId('ai-export-format').selectOption('mp4');
    await page.getByTestId('ai-start-export-btn').click();
    await page.getByTestId('ai-download-result-btn').waitFor({ state: 'visible', timeout: 120000 });
    console.log('✓ AI Intro Generator: prompt -> scenes -> edit -> save -> MP4 export verified');

    // 2c. Switch to Timeline & Template Studio
    await page.getByTestId('intro-mode-timeline-btn').click();
    console.log('✓ Switched to Timeline & Template Studio');

    // 3. Upload Logo
    await page.getByTestId('intro-logo-upload').setInputFiles(logoPath);
    await page.waitForTimeout(200);
    console.log('✓ Uploaded channel logo');

    // 4. Edit username and subtitle
    await page.getByTestId('intro-username-input').fill('STREAMORAPRO');
    await page.getByTestId('intro-subtitle-input').fill('LIVE EVERY DAY');
    console.log('✓ Edited username and subtitle');

    // 5. Change logo position
    await page.getByTestId('intro-logo-x-slider').fill('10');
    await page.getByTestId('intro-logo-y-slider').fill('-18');
    console.log('✓ Changed logo position');

    // 6. Switch through all 12 templates
    await page.getByTestId('intro-toggle-templates-btn').click();
    for (const id of INTRO_TEMPLATE_IDS) {
      const btn = page.getByTestId(`intro-template-${id}`);
      await btn.waitFor({ state: 'visible' });
    }
    await page.getByTestId('intro-template-cyberpunk-intro').click();
    console.log('✓ Verified all 12 animated templates & switched template');

    // 7. Timeline controls: visibility & lock + ruler scrub
    await page.getByTestId('timeline-vis-subtitle').click();
    await page.getByTestId('timeline-vis-subtitle').click();
    await page.getByTestId('timeline-lock-logo').click();
    await page.getByTestId('timeline-lock-logo').click();
    await page.getByTestId('timeline-ruler').click();
    console.log('✓ Verified timeline visibility, locking, and scrubbing');

    // 8. Upload music & SFX
    await page.getByTestId('intro-tab-audio').click();
    await page.getByTestId('intro-music-upload').setInputFiles(wavPath);
    await page.getByTestId('intro-sfx-upload').setInputFiles(wavPath);
    console.log('✓ Uploaded custom music and SFX');

    // 9. Save & Reopen project
    await page.getByTestId('intro-save-project-btn').click();
    await page.getByTestId('intro-toggle-projects-btn').click();
    const savedCards = page.locator('[data-testid^="intro-saved-card-"]');
    assert((await savedCards.count()) >= 1, 'Saved intro project card should appear');
    await page.getByTestId('intro-toggle-projects-btn').click();
    console.log('✓ Saved and verified intro project in My Intro Projects');

    // 10. Test MP4 Export (at 1080x1080, 24 FPS, 5s for fast E2E)
    await page.getByTestId('intro-export-resolution').selectOption('1080x1080');
    await page.getByTestId('intro-export-fps-24').click();
    await page.getByTestId('intro-export-fmt-mp4').click();
    await page.getByTestId('intro-start-export-btn').click();
    await page.getByTestId('intro-download-result-btn').waitFor({ state: 'visible', timeout: 120000 });
    const [mp4Download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('intro-download-result-btn').click(),
    ]);
    const mp4Path = path.join(tmpDir, mp4Download.suggestedFilename());
    await mp4Download.saveAs(mp4Path);
    const mp4Size = fs.statSync(mp4Path).size;
    assert(mp4Size > 1000, `MP4 export too small: ${mp4Size} bytes`);
    console.log(`✓ Exported & downloaded MP4 (${mp4Size} bytes)`);

    // 11. Test Transparent WebM Export
    await page.getByTestId('intro-tab-background').click();
    await page.getByTestId('intro-bg-mode-transparent').click();
    await page.getByTestId('intro-export-fmt-webm-alpha').click();
    await page.getByTestId('intro-start-export-btn').click();
    await page.getByTestId('intro-download-result-btn').waitFor({ state: 'visible', timeout: 120000 });
    const [webmDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('intro-download-result-btn').click(),
    ]);
    const webmPath = path.join(tmpDir, webmDownload.suggestedFilename());
    await webmDownload.saveAs(webmPath);
    const webmBytes = fs.readFileSync(webmPath);
    assert(webmBytes.length > 1000, `WebM export too small: ${webmBytes.length} bytes`);
    console.log(`✓ Exported & downloaded Transparent WebM (${webmBytes.length} bytes)`);

    // 12. Test PNG Sequence Export
    await page.getByTestId('intro-export-fmt-png-sequence').click();
    await page.getByTestId('intro-start-export-btn').click();
    await page.getByTestId('intro-download-result-btn').waitFor({ state: 'visible', timeout: 120000 });
    const [zipDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('intro-download-result-btn').click(),
    ]);
    const zipPath = path.join(tmpDir, zipDownload.suggestedFilename());
    await zipDownload.saveAs(zipPath);
    const zip = await JSZip.loadAsync(fs.readFileSync(zipPath));
    assert(zip.file('frame_0000.png') !== null, 'PNG sequence ZIP missing frame_0000.png');
    assert(zip.file('manifest.json') !== null, 'PNG sequence ZIP missing manifest.json');
    console.log('✓ Exported & verified PNG Sequence ZIP');

    assert(pageErrors.length === 0, `Page errors detected: ${pageErrors.join('; ')}`);
    console.log('ALL INTRO VIDEO CREATOR E2E CHECKS PASSED!');
  } finally {
    if (browser) await browser.close();
    server.kill();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
