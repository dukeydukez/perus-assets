/**
 * Perus Monopoly Ad Video Generator
 * Manual spring physics per frame for real elastic bounce.
 * No sound.
 *
 * Usage: node generate-monopoly-video.js
 * Requires: puppeteer, ffmpeg
 */

const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const BASE = __dirname;
const FRAMES_DIR = path.join(BASE, 'video-frames');
const VIDEO_OUT = path.join(BASE, 'videos');
const FPS = 30;

/**
 * Damped spring function.
 * Returns value from 0 → 1 with overshoot (bouncy elastic).
 * @param {number} t - progress 0..1
 * @param {number} damping - lower = more bouncy (0.4-0.7 is good)
 * @param {number} frequency - higher = faster oscillation (8-15 is good)
 */
function spring(t, damping = 0.5, frequency = 12) {
  if (t >= 1) return 1;
  if (t <= 0) return 0;
  return 1 - Math.exp(-damping * frequency * t) *
    Math.cos(frequency * Math.sqrt(1 - damping * damping) * t);
}

function buildHTML() {
  const headlineWords = [
    'Monopoly', 'taught us', 'to buy', 'property', 'at a', 'young age.'
  ];
  const wordSpans = headlineWords.map((w, i) =>
    `<span class="hw" id="hw-${i}" style="opacity:0;transform:scale(0) translateY(40px)">${w} </span>`
  ).join('');

  return `<!DOCTYPE html><html><head><meta charset="UTF-8">
<link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1350px;overflow:hidden;font-family:'Inter',sans-serif;background:#0F172A;position:relative}
.bg{position:absolute;inset:0;background:radial-gradient(ellipse 50% 50% at 50% 80%, rgba(212,0,106,0.08) 0%, transparent 70%)}
.grain{position:absolute;inset:0;opacity:0.02;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E");background-size:128px 128px;pointer-events:none;z-index:1}
.al{position:absolute;top:0;left:0;right:0;height:4px;background:linear-gradient(90deg,#D4006A,#3B82F6,transparent 80%);z-index:10}
.c{position:relative;z-index:5;width:100%;height:100%;display:flex;flex-direction:column;padding:64px 80px 56px}
.tb{display:flex;align-items:center;justify-content:space-between;margin-bottom:20px}
.bn{font-weight:600;font-size:20px;color:#F8F7FF;letter-spacing:0.04em}
.tag{font-size:11px;font-weight:600;letter-spacing:0.18em;text-transform:uppercase;color:#D4006A;padding:8px 16px;border:1px solid rgba(212,0,106,0.3);border-radius:100px}
.dv{width:100%;height:1px;background:linear-gradient(90deg,rgba(148,163,184,0.08),transparent);margin-bottom:48px}
.mn{flex:1;display:flex;flex-direction:column;justify-content:center}
.bb{padding-top:40px;border-top:1px solid rgba(148,163,184,0.08);display:flex;align-items:center;justify-content:space-between;opacity:0}
.tl{font-size:12px;font-weight:500;letter-spacing:0.12em;text-transform:uppercase;color:rgba(148,163,184,0.7)}
.sc{font-size:13px;font-weight:500;color:#F8F7FF}
.hw{display:inline}
</style></head><body>
<div class="bg"></div><div class="grain"></div><div class="al"></div>
<div class="c">
  <div class="tb"><span class="bn">PERUS.CA</span><div class="tag">Facts</div></div>
  <div class="dv"></div>
  <div class="mn">
    <div style="flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center">
      <h1 style="font-family:'DM Serif Display',serif;font-size:56px;line-height:1.1;color:#F8F7FF;margin-bottom:32px;max-width:700px">${wordSpans}</h1>
      <p id="subtext" style="font-size:22px;font-weight:300;color:#94A3B8;max-width:520px;line-height:1.7;margin-bottom:28px;opacity:0;transform:scale(0.3) translateY(30px)">We just forgot to keep playing in real life.</p>
      <p id="punchline" style="font-size:18px;font-weight:500;color:#D4006A;opacity:0;transform:scale(0.2) translateY(24px)">Perus: Monopoly, but your money is real and nobody flips the board.</p>
    </div>
  </div>
  <div class="bb" id="footer"><span class="tl">Invest with your peers.</span><span class="sc">@perus.now</span></div>
</div>
</body></html>`;
}

async function captureFrame(page, frameNum) {
  const p = path.join(FRAMES_DIR, `frame_${String(frameNum).padStart(5, '0')}.png`);
  await page.screenshot({ path: p, type: 'png' });
}

async function captureFrames(page, count, fc) {
  for (let i = 0; i < count; i++) {
    await captureFrame(page, fc.val);
    fc.val++;
  }
}

/**
 * Animate an element with spring physics over N frames.
 * Drives scale and translateY per frame for real bounce.
 */
async function animateSpring(page, selector, durationFrames, fc, opts = {}) {
  const {
    fromScale = 0,
    toScale = 1,
    fromY = 40,
    toY = 0,
    damping = 0.45,
    frequency = 11,
  } = opts;

  for (let f = 0; f <= durationFrames; f++) {
    const t = f / durationFrames;
    const s = spring(t, damping, frequency);

    const scale = fromScale + (toScale - fromScale) * s;
    const y = fromY + (toY - fromY) * s;
    const opacity = Math.min(1, s * 2); // fade in faster than bounce

    await page.evaluate((sel, sc, yy, op) => {
      const el = document.querySelector(sel);
      el.style.transform = `scale(${sc}) translateY(${yy}px)`;
      el.style.opacity = op;
    }, selector, scale, y, opacity);

    await captureFrame(page, fc.val);
    fc.val++;
  }
}

function msToFrames(ms) { return Math.max(1, Math.round((ms / 1000) * FPS)); }

(async () => {
  if (fs.existsSync(FRAMES_DIR)) fs.rmSync(FRAMES_DIR, { recursive: true });
  fs.mkdirSync(FRAMES_DIR, { recursive: true });
  fs.mkdirSync(VIDEO_OUT, { recursive: true });

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1350 });
  await page.setContent(buildHTML(), { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  await new Promise(r => setTimeout(r, 2000));

  const fc = { val: 0 };
  const words = ['Monopoly', 'taught us', 'to buy', 'property', 'at a', 'young age.'];

  // 1. Initial hold
  console.log('Initial hold...');
  await captureFrames(page, msToFrames(1200), fc);

  // 2. Each word bounces in with spring physics
  for (let i = 0; i < 6; i++) {
    console.log(`  Bounce: "${words[i]}"`);
    await animateSpring(page, `#hw-${i}`, msToFrames(700), fc, {
      fromScale: 0,
      toScale: 1,
      fromY: 40,
      toY: 0,
      damping: 0.4,   // bouncy
      frequency: 12,
    });

    // Short gap between words
    await captureFrames(page, msToFrames(100), fc);
  }

  // 3. Hold on headline
  console.log('  Headline hold...');
  await captureFrames(page, msToFrames(1000), fc);

  // 4. Subtext bounces in
  console.log('  Subtext bounce...');
  await animateSpring(page, '#subtext', msToFrames(800), fc, {
    fromScale: 0.3,
    toScale: 1,
    fromY: 30,
    toY: 0,
    damping: 0.45,
    frequency: 10,
  });
  await captureFrames(page, msToFrames(1200), fc);

  // 5. Punchline bounces in (extra bouncy)
  console.log('  Punchline bounce...');
  await animateSpring(page, '#punchline', msToFrames(900), fc, {
    fromScale: 0.2,
    toScale: 1,
    fromY: 24,
    toY: 0,
    damping: 0.35,   // more oscillation
    frequency: 13,
  });
  await captureFrames(page, msToFrames(1500), fc);

  // 6. Footer fades up
  console.log('  Footer...');
  await animateSpring(page, '#footer', msToFrames(500), fc, {
    fromScale: 0.95,
    toScale: 1,
    fromY: 10,
    toY: 0,
    damping: 0.6,
    frequency: 8,
  });

  // 7. Final hold
  console.log('  Final hold...');
  await captureFrames(page, msToFrames(2500), fc);

  await browser.close();

  const totalFrames = fc.val;
  const duration = (totalFrames / FPS).toFixed(1);
  console.log(`\nCaptured ${totalFrames} frames (${duration}s at ${FPS}fps)`);

  console.log('\nAssembling video...');
  const outputFile = path.join(VIDEO_OUT, 'funny2-monopoly.mp4');

  try {
    execSync([
      'ffmpeg -y',
      `-framerate ${FPS}`,
      `-i "${path.join(FRAMES_DIR, 'frame_%05d.png')}"`,
      '-c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p',
      '-vf "pad=ceil(iw/2)*2:ceil(ih/2)*2"',
      `"${outputFile}"`,
    ].join(' '), { stdio: 'inherit' });

    console.log(`\n✓ Video saved: ${outputFile}`);
    console.log(`  Duration: ${duration}s`);
    console.log(`  Resolution: 1080x1350`);

    fs.rmSync(FRAMES_DIR, { recursive: true });
    console.log('  Temp files cleaned up.');
  } catch (err) {
    console.error('ffmpeg failed:', err.message);
  }
})();
