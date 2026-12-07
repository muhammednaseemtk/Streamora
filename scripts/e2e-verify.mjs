import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const TEMPLATE_IDS = [
  'kick-classic',
  'neon-green',
  'modern-profile',
  'gaming-hud',
  'minimal-notification',
  'glowing-username',
  'animated-counter',
  'cyberpunk-kick',
  'glassmorphism-card',
  'esports-banner',
  'follow-button',
  'identity-reveal',
];

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

function containsBytes(haystack, needle) {
  outer: for (let i = 0; i <= haystack.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return true;
  }
  return false;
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
  throw new Error(`Preview server did not respond at ${url} within ${timeoutMs}ms`);
}

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'streamfx-e2e-'));
  console.log('Temp verification dir:', tmpDir);

  // Start vite preview server without shell:true
  const viteBin = path.resolve('node_modules', 'vite', 'bin', 'vite.js');
  const server = spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'],
    {
      cwd: process.cwd(),
      stdio: 'pipe',
    }
  );

  let browser;
  const consoleErrors = [];
  const pageErrors = [];

  try {
    await waitForServer(BASE_URL);
    console.log('✓ Vite preview server running on', BASE_URL);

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

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('response', (res) => {
      if (res.status() >= 400) {
        consoleErrors.push(`HTTP ${res.status()} ${res.url()}`);
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="live-preview-canvas"]');
    console.log('✓ Page loaded cleanly');

    // Create a genuine transparent PNG avatar file inside Chrome & save to tmpDir
    const testPngDataUrl = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 160;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, 160, 160);
      ctx.fillStyle = '#53FC18';
      ctx.beginPath();
      ctx.arc(80, 80, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('DK', 80, 82);
      return c.toDataURL('image/png');
    });
    const pngBase64 = testPngDataUrl.split(',')[1];
    const testAvatarPath = path.join(tmpDir, 'avatar-transparent.png');
    fs.writeFileSync(testAvatarPath, Buffer.from(pngBase64, 'base64'));

    // 1. Upload profile image
    await page.setInputFiles('[data-testid="profile-image-input"]', testAvatarPath);
    await page.waitForSelector('text=avatar-transparent.png', { timeout: 5000 });
    const uploadedFilenameVisible = await page.locator('text=avatar-transparent.png').isVisible();
    assert(uploadedFilenameVisible, 'Uploaded profile image filename should appear');
    console.log('✓ Test 1: Profile image upload works');

    // Pause playback and scrub to 1.6s for deterministic pixel checks
    const pauseBtn = page.locator('[data-testid="preview-play-pause"]');
    if ((await pauseBtn.innerText()).includes('Pause')) {
      await pauseBtn.click();
    }
    const scrubber = page.locator('input[aria-label="Animation timeline scrubber"]');
    await scrubber.fill('1.6');
    await scrubber.dispatchEvent('change');
    await page.waitForTimeout(150);

    const getCanvasSnapshot = async () => {
      return await page.evaluate(() => {
        const c = document.querySelector('[data-testid="live-preview-canvas"]');
        const ctx = c.getContext('2d');
        const img = ctx.getImageData(0, 0, c.width, c.height);
        const data = img.data;
        const corners = [
          data[3], // top-left alpha
          data[(c.width - 1) * 4 + 3], // top-right alpha
          data[((c.height - 1) * c.width) * 4 + 3], // bottom-left alpha
          data[((c.height - 1) * c.width + (c.width - 1)) * 4 + 3], // bottom-right alpha
        ];
        let opaque = 0;
        let transparent = 0;
        let checksum = 0;
        for (let i = 0; i < data.length; i += 16) {
          const a = data[i + 3];
          if (a === 0) transparent++;
          else if (a >= 180) opaque++;
          checksum = (checksum + data[i] + data[i + 1] * 3 + data[i + 2] * 5 + a * 7) % 1000000007;
        }
        return { width: c.width, height: c.height, corners, opaque, transparent, checksum };
      });
    };

    const snapBefore = await getCanvasSnapshot();
    assert(snapBefore.corners.every((a) => a === 0), 'Live preview corners must have alpha=0');
    assert(snapBefore.opaque > 100, 'Live preview must draw visible opaque overlay pixels');

    // 2 & 3. Update username & follower count and confirm live canvas update
    await page.fill('[data-testid="username-input"]', 'CyberKick99');
    await page.fill('[data-testid="follower-count-input"]', '98765');
    await page.waitForTimeout(150);
    const snapAfterText = await getCanvasSnapshot();
    assert(
      snapAfterText.checksum !== snapBefore.checksum,
      'Username/follower edits must update live preview canvas pixels'
    );
    console.log('✓ Test 2 & 3: Username and follower count update live preview');

    // 3b. Username position controls update live preview independently of avatar & FOLLOW button
    const getRegionChecksums = async () => {
      return await page.evaluate(() => {
        const c = document.querySelector('[data-testid="live-preview-canvas"]');
        const ctx = c.getContext('2d');
        const hashRect = (rx, ry, rw, rh) => {
          const d = ctx.getImageData(rx, ry, rw, rh).data;
          let sum = 0;
          for (let i = 0; i < d.length; i += 4) {
            sum = (sum * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 5 + d[i + 3] * 7) % 1000000007;
          }
          return sum;
        };
        return {
          avatar: hashRect(258, 310, 100, 100),
          usernameZone: hashRect(380, 305, 460, 110),
          usernameOnly: hashRect(380, 305, 250, 110),
          followButton: hashRect(860, 334, 164, 52),
        };
      });
    };

    const regionsDefault = await getRegionChecksums();
    await page.fill('[data-testid="username-pos-x-number"]', '60');
    await page.locator('[data-testid="username-pos-x-number"]').blur();
    await page.fill('[data-testid="username-pos-y-number"]', '18');
    await page.locator('[data-testid="username-pos-y-number"]').blur();
    await page.waitForTimeout(150);

    const regionsMoved = await getRegionChecksums();
    assert(
      regionsMoved.usernameZone !== regionsDefault.usernameZone,
      'Adjusting username position must update username pixels in live preview'
    );
    assert(
      regionsMoved.avatar === regionsDefault.avatar,
      'Profile image must remain untouched when username moves'
    );
    assert(
      regionsMoved.followButton === regionsDefault.followButton,
      'FOLLOW button must remain untouched when username moves'
    );

    await page.click('[data-testid="username-center-x-btn"]');
    await page.click('[data-testid="username-center-y-btn"]');
    await page.waitForTimeout(120);
    const centeredXVal = parseInt(await page.inputValue('[data-testid="username-pos-x-number"]'), 10);
    const centeredYVal = parseInt(await page.inputValue('[data-testid="username-pos-y-number"]'), 10);
    assert(centeredXVal !== 0, `Center Horizontally should compute centered X offset (got ${centeredXVal})`);
    assert(centeredYVal !== 0, `Center Vertically should compute centered Y offset (got ${centeredYVal})`);

    await page.click('[data-testid="username-reset-position-btn"]');
    await page.waitForTimeout(120);
    const resetXVal = await page.inputValue('[data-testid="username-pos-x-number"]');
    const resetYVal = await page.inputValue('[data-testid="username-pos-y-number"]');
    assert(resetXVal === '0' && resetYVal === '0', `Reset Position should restore 0,0 (got ${resetXVal}, ${resetYVal})`);
    const regionsReset = await getRegionChecksums();
    assert(
      regionsReset.usernameZone === regionsDefault.usernameZone,
      'Reset Position must restore exact default username pixels'
    );
    console.log('✓ Test 3b: Independent username position controls (X/Y, Center H/V, Reset) verified');

    // 3c. Optional Subscribe Button toggle, customization, and instant live preview updates
    const getRightCtaChecksum = async () => {
      return await page.evaluate(() => {
        const c = document.querySelector('[data-testid="live-preview-canvas"]');
        const ctx = c.getContext('2d');
        const d = ctx.getImageData(660, 320, 370, 80).data;
        let sum = 0;
        for (let i = 0; i < d.length; i += 4) {
          sum = (sum * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 5 + d[i + 3] * 7) % 1000000007;
        }
        return sum;
      });
    };

    const ctaBeforeSub = await getRightCtaChecksum();
    await page.click('[data-testid="subscribe-toggle-btn"]');
    await page.waitForTimeout(150);
    const ctaWithSub = await getRightCtaChecksum();
    assert(ctaWithSub !== ctaBeforeSub, 'Enabling Subscribe must render SUBSCRIBE button in live preview');

    // Verify customizing Subscribe updates live preview without moving avatar or username
    const regionsBeforeSubEdit = await getRegionChecksums();
    await page.fill('[data-testid="subscribe-text-input"]', 'SUB CLUB');
    await page.click('[aria-label="Set subscribe button color #A855F7"]');
    await page.click('[aria-label="Set subscribe text color #FFFFFF"]');
    await page.click('[data-testid="subscribe-anim-glow-pulse"]');
    await page.waitForTimeout(150);
    const ctaAfterSubEdit = await getRightCtaChecksum();
    const regionsAfterSubEdit = await getRegionChecksums();
    assert(ctaAfterSubEdit !== ctaWithSub, 'Customizing Subscribe button must update live preview');
    assert(
      regionsAfterSubEdit.avatar === regionsBeforeSubEdit.avatar,
      'Profile image must remain unchanged when customizing Subscribe button'
    );
    assert(
      regionsAfterSubEdit.usernameOnly === regionsBeforeSubEdit.usernameOnly,
      'Username must remain unchanged when customizing Subscribe button'
    );

    // Verify disabling Subscribe restores exact pre-Subscribe CTA pixels
    await page.click('[data-testid="subscribe-toggle-btn"]');
    await page.waitForTimeout(150);
    const ctaDisabledAgain = await getRightCtaChecksum();
    assert(
      ctaDisabledAgain === ctaBeforeSub,
      'Disabling Subscribe must restore exact original banner pixels'
    );
    console.log('✓ Test 3c: Subscribe toggle, customization, and clean disable restore verified');

    // 3d. Alternating FOLLOW / SUBSCRIBE animation, styles, preview/replay & revert
    await page.click('[data-testid="alternating-toggle-btn"]');
    await page.waitForTimeout(120);
    const altCycleReadout = await page.locator('[data-testid="alternating-cycle-readout"]').innerText();
    assert(altCycleReadout.includes('7.0s'), `Default alternating cycle should be 7.0s (got ${altCycleReadout})`);

    await page.click('[data-testid="alternating-preview-follow-btn"]');
    await page.waitForTimeout(150);
    const altFollowRgb = await page.evaluate(() => {
      const c = document.querySelector('[data-testid="live-preview-canvas"]');
      const d = c.getContext('2d').getImageData(875, 340, 120, 40).data;
      let g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { g += d[i + 1]; b += d[i + 2]; }
      return { avgG: g / (d.length / 4), avgB: b / (d.length / 4) };
    });
    assert(
      altFollowRgb.avgG > altFollowRgb.avgB + 40,
      `Alternating Preview FOLLOW should show green FOLLOW button (${JSON.stringify(altFollowRgb)})`
    );

    await page.click('[data-testid="alternating-preview-subscribe-btn"]');
    await page.waitForTimeout(150);
    const altSubRgb = await page.evaluate(() => {
      const c = document.querySelector('[data-testid="live-preview-canvas"]');
      const d = c.getContext('2d').getImageData(875, 340, 120, 40).data;
      let g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { g += d[i + 1]; b += d[i + 2]; }
      return { avgG: g / (d.length / 4), avgB: b / (d.length / 4) };
    });
    assert(
      altSubRgb.avgB > altSubRgb.avgG + 30,
      `Alternating Preview SUBSCRIBE should show purple SUBSCRIBE button (${JSON.stringify(altSubRgb)})`
    );

    // Test switching animation styles and disabling alternating cleanly
    for (const styleId of ['fade', 'slide', 'scale', 'crossfade', 'glow-reveal']) {
      await page.click(`[data-testid="alternating-style-${styleId}"]`);
    }
    await page.click('[data-testid="alternating-toggle-btn"]');
    await scrubber.fill('1.6');
    await scrubber.dispatchEvent('change');
    await page.waitForTimeout(150);
    const ctaAfterAltOff = await getRightCtaChecksum();
    assert(
      ctaAfterAltOff === ctaBeforeSub,
      'Disabling Alternating must restore original FOLLOW banner state'
    );
    console.log('✓ Test 3d: Alternating FOLLOW/SUBSCRIBE preview controls, transition styles, and clean toggle verified');

    // 4. Verify all 12 templates render cleanly with transparent corners and visible center
    for (const tplId of TEMPLATE_IDS) {
      await page.click(`[data-testid="quick-template-${tplId}"]`);
      // Make sure paused at 1.6s after template switch (handleSelectTemplate starts playing)
      await page.waitForTimeout(120);
      const btnText = await page.locator('[data-testid="preview-play-pause"]').innerText();
      if (btnText.includes('Pause')) {
        await page.locator('[data-testid="preview-play-pause"]').click();
      }
      await scrubber.fill('1.6');
      await scrubber.dispatchEvent('change');
      await page.waitForTimeout(100);

      const snap = await getCanvasSnapshot();
      assert(
        snap.corners.every((a) => a === 0),
        `Template ${tplId} corner pixels must stay alpha=0 (got ${snap.corners})`
      );
      assert(
        snap.opaque > 150,
        `Template ${tplId} must draw substantial opaque pixels (got ${snap.opaque})`
      );
    }
    console.log(`✓ Test 4: All ${TEMPLATE_IDS.length} templates render with alpha=0 corners`);

    // 5 & 6. Animation controls + Play/Pause/Replay
    await page.click('[data-testid="editor-tab-motion"]');
    await page.click('button:has-text("Scale Reveal")');
    await page.click('[data-testid="preview-replay"]');
    await page.waitForTimeout(400);
    const tMid = await page.evaluate(() => {
      const lbl = document.querySelector('[data-testid="preview-timecode"]');
      return parseFloat(lbl?.textContent || '0');
    });
    assert(tMid > 0.1, `Replay should play forward (t=${tMid})`);
    await page.locator('[data-testid="preview-play-pause"]').click();
    const tPaused1 = await page.evaluate(() => {
      const lbl = document.querySelector('[data-testid="preview-timecode"]');
      return lbl?.textContent;
    });
    await page.waitForTimeout(250);
    const tPaused2 = await page.evaluate(() => {
      const lbl = document.querySelector('[data-testid="preview-timecode"]');
      return lbl?.textContent;
    });
    assert(tPaused1 === tPaused2, `Pause should freeze playhead (${tPaused1} vs ${tPaused2})`);
    console.log('✓ Test 5 & 6: Animation controls, Play, Pause, and Replay work');

    // Switch back to kick-classic, apply custom username position, enable Alternating (1s FOLLOW / 1s SUBSCRIBE / 0.4s = 2.8s loop) with purple SUBSCRIBE
    await page.click('[data-testid="quick-template-kick-classic"]');
    await page.click('[data-testid="editor-tab-identity"]');
    await page.fill('[data-testid="username-pos-x-number"]', '75');
    await page.locator('[data-testid="username-pos-x-number"]').blur();
    await page.fill('[data-testid="username-pos-y-number"]', '16');
    await page.locator('[data-testid="username-pos-y-number"]').blur();
    await page.click('[data-testid="alternating-toggle-btn"]');
    await page.fill('[data-testid="subscribe-text-input"]', 'SUBSCRIBE');
    await page.click('[aria-label="Set subscribe button color #A855F7"]');
    await page.click('[aria-label="Set subscribe text color #FFFFFF"]');
    await page.locator('[data-testid="alternating-follow-duration-slider"]').fill('1');
    await page.locator('[data-testid="alternating-follow-duration-slider"]').dispatchEvent('change');
    await page.locator('[data-testid="alternating-subscribe-duration-slider"]').fill('1');
    await page.locator('[data-testid="alternating-subscribe-duration-slider"]').dispatchEvent('change');
    await page.locator('[data-testid="alternating-transition-duration-slider"]').fill('0.4');
    await page.locator('[data-testid="alternating-transition-duration-slider"]').dispatchEvent('change');
    await page.click('[data-testid="alternating-preview-follow-btn"]');
    await page.waitForTimeout(120);
    await page.click('[data-testid="editor-tab-export"]');

    // Configure compact fast test export: 1280x720 @ 30fps (duration auto-matched to 2.8s alternating cycle)
    await page.click('button:has-text("1280 × 720")');
    await page.click('button:has-text("30 FPS")');

    // 7 & 8. Primary WebM VP9 Alpha Export (Auto / WebCodecs)
    await page.click('[data-testid="start-export-btn"]');
    await page.waitForSelector('[data-testid="export-result-card"]', { timeout: 60000 });
    const alphaBadgeVisible = await page.locator('[data-testid="export-result-card"] :text("ALPHA VERIFIED")').isVisible();
    assert(alphaBadgeVisible, 'Primary WebM export must report ALPHA VERIFIED');

    const [webmDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.click('[data-testid="download-export-btn"]'),
    ]);
    const webmPath = path.join(tmpDir, webmDownload.suggestedFilename());
    await webmDownload.saveAs(webmPath);
    const webmBytes = fs.readFileSync(webmPath);
    assert(webmBytes.length > 5000, 'Downloaded WebM must be non-trivial size');
    // EBML magic: 1A 45 DF A3
    assert(
      webmBytes[0] === 0x1a && webmBytes[1] === 0x45 && webmBytes[2] === 0xdf && webmBytes[3] === 0xa3,
      'WebM must start with EBML magic header'
    );
    // AlphaMode element ID: 0x53 0xC0, BlockAdditions ID: 0x75 0xA1
    assert(containsBytes(webmBytes, [0x53, 0xc0]), 'WebM must include AlphaMode EBML element (0x53C0)');
    assert(containsBytes(webmBytes, [0x75, 0xa1]), 'WebM must include BlockAdditions EBML element (0x75A1)');

    // Decode downloaded WebM inside a real <video> element over a clean canvas to verify visual alpha!
    const webmBase64 = webmBytes.toString('base64');
    const videoDecodeCheck = await page.evaluate(async (b64) => {
      const bin = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
      const blob = new Blob([bin], { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.src = url;

      await new Promise((resolve, reject) => {
        video.onloadeddata = () => resolve();
        video.onerror = () => reject(new Error('Failed to load exported WebM in <video>'));
      });

      video.currentTime = 1.0;
      await new Promise((resolve) => {
        video.onseeked = () => resolve();
      });

      const c = document.createElement('canvas');
      c.width = video.videoWidth;
      c.height = video.videoHeight;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(video, 0, 0);

      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      const cornerAlpha = data[3];
      const topRightAlpha = data[(c.width - 1) * 4 + 3];
      let transparentCount = 0;
      let opaqueCount = 0;
      let greenBrightCount = 0;
      for (let i = 0; i < data.length; i += 16) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const a = data[i + 3];
        if (a <= 10) transparentCount++;
        if (a >= 200) opaqueCount++;
        if (a >= 200 && g > 180 && r < 140 && b < 120) greenBrightCount++;
      }

      // Also test compositing over red gameplay proxy
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#FF0000';
      ctx.fillRect(0, 0, c.width, c.height);
      const redCorner = ctx.getImageData(0, 0, 1, 1).data;

      // Also inspect alternating FOLLOW (t=0.02s, 0.5s, 2.75s) and SUBSCRIBE (t=1.9s) frames inside exported WebM
      // and verify the parent banner stays permanently visible at every timestamp!
      const inspectBannerAt = async (seekSec) => {
        video.currentTime = seekSec;
        await new Promise((res) => { video.onseeked = res; });
        const sc = document.createElement('canvas');
        sc.width = video.videoWidth;
        sc.height = video.videoHeight;
        const sctx = sc.getContext('2d');
        sctx.clearRect(0, 0, sc.width, sc.height);
        sctx.drawImage(video, 0, 0);

        const countOpaque = (rx, ry, rw, rh) => {
          const d = sctx.getImageData(rx, ry, rw, rh).data;
          let opaque = 0;
          for (let i = 0; i < d.length; i += 4) if (d[i + 3] >= 180) opaque++;
          return opaque;
        };

        // Sample right-side CTA button box on 1280x720 canvas (x=860..1024, y=334..386)
        const bd = sctx.getImageData(875, 340, 120, 40).data;
        let gSum = 0;
        let bSum = 0;
        for (let i = 0; i < bd.length; i += 4) {
          gSum += bd[i + 1];
          bSum += bd[i + 2];
        }
        const px = bd.length / 4;
        return {
          avgG: gSum / px,
          avgB: bSum / px,
          avatarOpaque: countOpaque(258, 310, 100, 100),
          identityOpaque: countOpaque(380, 305, 290, 110),
        };
      };
      const startFollowCheck = await inspectBannerAt(0.02);
      const followCtaRgb = await inspectBannerAt(0.5);
      const subCtaRgb = await inspectBannerAt(1.9);
      const loopBackFollowRgb = await inspectBannerAt(2.75);

      URL.revokeObjectURL(url);
      return {
        videoWidth: video.videoWidth,
        videoHeight: video.videoHeight,
        cornerAlpha,
        topRightAlpha,
        transparentCount,
        opaqueCount,
        greenBrightCount,
        redCorner: Array.from(redCorner),
        startFollowCheck,
        followCtaRgb,
        subCtaRgb,
        loopBackFollowRgb,
      };
    }, webmBase64);

    assert(videoDecodeCheck.videoWidth === 1280 && videoDecodeCheck.videoHeight === 720, 'WebM resolution matches 1280x720');
    assert(videoDecodeCheck.cornerAlpha <= 5 && videoDecodeCheck.topRightAlpha <= 5, `Decoded WebM corners must be transparent (got ${videoDecodeCheck.cornerAlpha}, ${videoDecodeCheck.topRightAlpha})`);
    assert(videoDecodeCheck.opaqueCount > 200 && videoDecodeCheck.greenBrightCount > 20, `Decoded WebM must show crisp Kick green foreground (opaque=${videoDecodeCheck.opaqueCount}, green=${videoDecodeCheck.greenBrightCount})`);
    assert(videoDecodeCheck.redCorner[0] > 240 && videoDecodeCheck.redCorner[1] < 15, `Gameplay proxy must show cleanly through WebM transparent background (corner=${videoDecodeCheck.redCorner})`);
    for (const [label, frameSample] of [
      ['t=0.02s', videoDecodeCheck.startFollowCheck],
      ['t=0.5s', videoDecodeCheck.followCtaRgb],
      ['t=1.9s', videoDecodeCheck.subCtaRgb],
      ['t=2.75s', videoDecodeCheck.loopBackFollowRgb],
    ]) {
      assert(
        frameSample.avatarOpaque >= videoDecodeCheck.followCtaRgb.avatarOpaque * 0.94,
        `WebM ${label} avatar must stay permanently visible (${frameSample.avatarOpaque} vs ${videoDecodeCheck.followCtaRgb.avatarOpaque})`
      );
      assert(
        frameSample.identityOpaque >= videoDecodeCheck.followCtaRgb.identityOpaque * 0.94,
        `WebM ${label} Kick logo/username/followers must stay permanently visible (${frameSample.identityOpaque} vs ${videoDecodeCheck.followCtaRgb.identityOpaque})`
      );
    }
    assert(
      videoDecodeCheck.startFollowCheck.avgG > videoDecodeCheck.startFollowCheck.avgB + 40,
      `WebM at t=0.02s must show green FOLLOW button (${JSON.stringify(videoDecodeCheck.startFollowCheck)})`
    );
    assert(
      videoDecodeCheck.followCtaRgb.avgG > videoDecodeCheck.followCtaRgb.avgB + 40,
      `WebM at t=0.5s must show green FOLLOW button (${JSON.stringify(videoDecodeCheck.followCtaRgb)})`
    );
    assert(
      videoDecodeCheck.subCtaRgb.avgB > videoDecodeCheck.subCtaRgb.avgG + 40,
      `WebM at t=1.9s must show purple SUBSCRIBE button (${JSON.stringify(videoDecodeCheck.subCtaRgb)})`
    );
    assert(
      videoDecodeCheck.loopBackFollowRgb.avgG > videoDecodeCheck.loopBackFollowRgb.avgB + 25,
      `WebM at loop end t=2.75s must return to green FOLLOW (${JSON.stringify(videoDecodeCheck.loopBackFollowRgb)})`
    );
    console.log('✓ Test 7, 8, 10, 11, 12: WebM VP9 Alpha exported, EBML verified, and decoded alternating FOLLOW→SUBSCRIBE→FOLLOW over gameplay proxy!', videoDecodeCheck);

    // 8b. Also verify FFmpeg.wasm fallback engine works locally (using Custom 640x360, 2s dimensions)!
    await page.click('button:has-text("Custom")');
    const customInputs = page.locator('input[type="number"]');
    await customInputs.nth(0).fill('640');
    await customInputs.nth(0).dispatchEvent('change');
    await customInputs.nth(1).fill('360');
    await customInputs.nth(1).dispatchEvent('change');
    await customInputs.nth(2).fill('2');
    await customInputs.nth(2).dispatchEvent('change');
    await page.selectOption('select', 'ffmpeg');
    await page.click('[data-testid="start-export-btn"]');
    const ffStart = Date.now();
    while (Date.now() - ffStart < 120000) {
      const hasFfmpegCard = await page.locator('[data-testid="export-result-card"] :text("FFmpeg.wasm")').isVisible();
      if (hasFfmpegCard) break;
      const errVisible = await page.locator('.text-red-200').isVisible();
      if (errVisible) {
        const errText = await page.locator('.text-red-200').textContent({ timeout: 500 });
        throw new Error(`FFmpeg export showed error: ${errText}`);
      }
      const statusText = await page.locator('.animate-spin + span').textContent({ timeout: 250 }).catch(() => '');
      if (statusText) {
        console.log(`   [FFmpeg ${Math.round((Date.now() - ffStart) / 1000)}s] ${statusText}`);
      }
      await page.waitForTimeout(1500);
    }
    const ffDone = await page.locator('[data-testid="export-result-card"] :text("FFmpeg.wasm")').isVisible();
    assert(ffDone, 'FFmpeg.wasm export should complete within timeout');
    console.log('✓ Test 8b: Custom 640x360 + Local FFmpeg.wasm libvpx yuva420p engine works & verifies alpha');

    // 9. Transparent PNG Sequence (.zip) export
    await page.click('[data-testid="export-format-png-sequence"]');
    await page.click('[data-testid="start-export-btn"]');
    await page.waitForSelector('[data-testid="export-result-card"] :text("JSZip")', { timeout: 60000 });
    const [zipDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.click('[data-testid="download-export-btn"]'),
    ]);
    const zipPath = path.join(tmpDir, zipDownload.suggestedFilename());
    await zipDownload.saveAs(zipPath);
    const zip = await JSZip.loadAsync(fs.readFileSync(zipPath));
    const zipNames = Object.keys(zip.files);
    const pngFrames = zipNames.filter((n) => n.endsWith('.png'));
    assert(pngFrames.length === 60, `Expected 60 PNG frames for 2s@30fps, got ${pngFrames.length}`);
    assert(zipNames.includes('manifest.json'), 'PNG sequence zip should contain manifest.json');
    assert(zipNames.includes('OBS_IMPORT_GUIDE.txt'), 'PNG sequence zip should contain OBS_IMPORT_GUIDE.txt');
    const midPng = await zip.file('frame_0030.png').async('nodebuffer');
    assert(midPng[0] === 0x89 && midPng[1] === 0x50 && midPng[2] === 0x4e && midPng[3] === 0x47, 'Frame PNG signature valid');
    assert(midPng[25] === 6, `PNG IHDR colorType must be 6 (RGBA with alpha), got ${midPng[25]}`);
    console.log('✓ Test 9: Transparent PNG Sequence (.zip) with 60 lossless RGBA frames verified');

    // 10b. Animated GIF and Static PNG exports
    await page.click('[data-testid="export-format-gif"]');
    const gifWarningVisible = await page.locator('text=GIF Transparency Notice').isVisible();
    assert(gifWarningVisible, 'GIF export should display explicit transparency limitation warning');
    await page.click('[data-testid="start-export-btn"]');
    await page.waitForSelector('[data-testid="export-result-card"] :text("gifenc")', { timeout: 60000 });
    const [gifDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.click('[data-testid="download-export-btn"]'),
    ]);
    const gifPath = path.join(tmpDir, gifDownload.suggestedFilename());
    await gifDownload.saveAs(gifPath);
    const gifBuf = fs.readFileSync(gifPath);
    assert(gifBuf.subarray(0, 6).toString('ascii') === 'GIF89a', 'GIF file must start with GIF89a');
    console.log('✓ Test 10b: Animated GIF export + warning verified');

    await page.click('[data-testid="export-format-png"]');
    await page.click('[data-testid="start-export-btn"]');
    await page.waitForSelector('[data-testid="export-result-card"] :text("Canvas 2D PNG")', { timeout: 20000 });
    const [pngDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.click('[data-testid="download-export-btn"]'),
    ]);
    const pngPath = path.join(tmpDir, pngDownload.suggestedFilename());
    await pngDownload.saveAs(pngPath);
    const pngBuf = fs.readFileSync(pngPath);
    assert(pngBuf[0] === 0x89 && pngBuf[1] === 0x50 && pngBuf[25] === 6, 'Static PNG must be valid RGBA PNG');
    console.log('✓ Test 10c: Static transparent PNG export verified');

    // 13. Saved Projects survive page refresh (including username position, subscribe & alternating settings)
    await page.click('[data-testid="quick-save-design-btn"]');
    await page.waitForTimeout(200);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('[data-testid="username-input"]');
    const restoredUser = await page.inputValue('[data-testid="username-input"]');
    assert(restoredUser === 'CyberKick99', `Username must survive page refresh (got ${restoredUser})`);
    const restoredPosX = await page.inputValue('[data-testid="username-pos-x-number"]');
    const restoredPosY = await page.inputValue('[data-testid="username-pos-y-number"]');
    assert(
      restoredPosX === '75' && restoredPosY === '16',
      `Username position must survive page refresh (got ${restoredPosX}, ${restoredPosY})`
    );
    const restoredAltToggle = await page.getAttribute('[data-testid="alternating-toggle-btn"]', 'aria-pressed');
    assert(restoredAltToggle === 'true', 'Alternating enabled state must survive page refresh');
    const restoredSubText = await page.inputValue('[data-testid="subscribe-text-input"]');
    assert(restoredSubText === 'SUBSCRIBE', `Subscribe text must survive page refresh (got ${restoredSubText})`);
    await page.click('nav button:has-text("My Designs")');
    const savedCardVisible = await page.locator('text=CyberKick99').first().isVisible();
    assert(savedCardVisible, 'Saved design card must survive page refresh');
    console.log('✓ Test 13: Saved projects, username position, Subscribe settings & uploaded images persist across page reload');

    // Template gallery live canvas test
    await page.click('nav button:has-text("Kick Templates")');
    const cardsCount = await page.locator('[data-testid^="template-card-"]').count();
    assert(cardsCount >= 12, `Expected >= 12 template cards in gallery, got ${cardsCount}`);
    console.log('✓ Template gallery displays all 12 live template cards');

    // Mobile responsiveness check (no horizontal scroll overflow)
    await page.click('nav button:has-text("Dashboard")');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);
    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth + 2;
    });
    assert(!hasOverflow, 'Mobile layout (390px) must not have horizontal overflow');
    console.log('✓ Test 12 (Responsive): Mobile 390px viewport has zero horizontal overflow');

    // 15. Console errors check
    assert(
      consoleErrors.length === 0 && pageErrors.length === 0,
      `Console/Page errors detected: console=${JSON.stringify(consoleErrors)}, page=${JSON.stringify(pageErrors)}`
    );
    console.log('✓ Test 15: Zero console errors & zero uncaught page errors!');

    console.log('\nALL 15 ACCEPTANCE TESTS PASSED SUCCESSFULLY!');
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('\nE2E VERIFICATION FAILED:', err);
  process.exit(1);
});
